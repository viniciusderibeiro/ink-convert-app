//! Rotas HTTP. Toda leitura, validação e conversão acontece no crate
//! `inkconvert-core`; a interface envia arquivos e opções e recebe os resultados.

use axum::body::Body;
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, post};
use axum::{Json, Router, middleware};
use futures_util::StreamExt;
use inkconvert_core::device_profile::ProfileFile;
use inkconvert_core::{CoreError, Format};
use percent_encoding::{AsciiSet, NON_ALPHANUMERIC, utf8_percent_encode};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tokio::io::AsyncWriteExt;
use tokio_util::io::ReaderStream;
use uuid::Uuid;

use crate::api_error::{ApiError, ApiResult};
use crate::file_store::{Kind, upload_name};
use crate::json_store::{
    HISTORY_FILE, HistoryEntry, HistoryFile, PRESETS_FILE, Preset, PresetFile, Settings,
};
use crate::state::{Shared, blocking};
use crate::{conversion, origin_guard, zip_archive};

pub fn router(state: Shared, allowed_hosts: Arc<[String]>) -> Router {
    Router::new()
        .route("/api/info", get(info))
        .route("/api/settings", get(get_settings).put(save_settings))
        .route("/api/profiles", get(list_profiles))
        .route("/api/presets", get(list_presets).post(save_preset))
        .route("/api/presets/{id}", delete(delete_preset))
        .route("/api/history", get(list_history).delete(clear_history))
        .route("/api/files", post(upload))
        .route("/api/files/{id}", delete(delete_file))
        .route("/api/files/{id}/inspect", post(conversion::inspect))
        .route("/api/warnings", post(conversion::warnings))
        .route("/api/preview", post(conversion::preview))
        .route("/api/jobs", post(conversion::convert))
        .route("/api/jobs/{id}", delete(cancel_job))
        .route("/api/outputs/{id}/{name}", get(download_output))
        .route("/api/archives", post(create_archive))
        .route("/api/archives/{id}/{name}", get(download_archive))
        .fallback(|| async { ApiError::new("not_found", "rota inexistente") })
        .with_state(state)
        .layer(middleware::from_fn_with_state(
            allowed_hosts,
            origin_guard::local_only,
        ))
        // Depois da verificação de `Host`: o contêiner se consulta por um nome que pode não estar na lista.
        .route("/api/health", get(|| async { StatusCode::NO_CONTENT }))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: &'static str,
    pdfium: bool,
    ocr: bool,
    retention_hours: u64,
    formats: Vec<Format>,
}

async fn info(State(state): State<Shared>) -> ApiResult<Json<AppInfo>> {
    blocking(move || {
        Ok(Json(AppInfo {
            version: env!("CARGO_PKG_VERSION"),
            pdfium: inkconvert_core::pdf::is_available(),
            ocr: inkconvert_core::ocr::Tesseract::locate().is_ok(),
            retention_hours: state.files.retention().as_secs() / 3600,
            formats: Format::ALL.to_vec(),
        }))
    })
    .await
}

async fn get_settings(State(state): State<Shared>) -> Json<Settings> {
    Json(state.settings())
}

async fn save_settings(
    State(state): State<Shared>,
    Json(settings): Json<Settings>,
) -> ApiResult<Json<Settings>> {
    blocking(move || Ok(Json(state.save_settings(settings)?))).await
}

async fn list_profiles(State(state): State<Shared>) -> Json<ProfileFile> {
    Json(state.store.load_profiles())
}

async fn list_presets(State(state): State<Shared>) -> Json<Vec<Preset>> {
    Json(state.store.load::<PresetFile>(PRESETS_FILE).presets)
}

async fn save_preset(
    State(state): State<Shared>,
    Json(mut preset): Json<Preset>,
) -> ApiResult<Json<Vec<Preset>>> {
    preset.name = preset.name.trim().to_string();
    if preset.name.is_empty() || preset.name.chars().count() > 80 {
        return Err(CoreError::InvalidConfig("nome do preset vazio ou longo demais".into()).into());
    }
    if preset.id.trim().is_empty() {
        preset.id = Uuid::new_v4().to_string();
    }
    let file = state.store.update(PRESETS_FILE, |file: &mut PresetFile| {
        match file.presets.iter_mut().find(|p| p.id == preset.id) {
            Some(existing) => *existing = preset,
            None => file.presets.push(preset),
        }
    })?;
    Ok(Json(file.presets))
}

async fn delete_preset(
    State(state): State<Shared>,
    Path(id): Path<String>,
) -> ApiResult<Json<Vec<Preset>>> {
    let file = state.store.update(PRESETS_FILE, |file: &mut PresetFile| {
        file.presets.retain(|p| p.id != id);
    })?;
    Ok(Json(file.presets))
}

/// Registro do histórico e se os arquivos ainda podem ser baixados.
#[derive(Debug, Serialize)]
struct HistoryItem {
    #[serde(flatten)]
    entry: HistoryEntry,
    available: bool,
}

async fn list_history(State(state): State<Shared>) -> ApiResult<Json<Vec<HistoryItem>>> {
    blocking(move || {
        let file: HistoryFile = state.store.load(HISTORY_FILE);
        let items = file.entries.into_iter().map(|entry| HistoryItem {
            available: state.files.exists(Kind::Output, entry.id),
            entry,
        });
        Ok(Json(items.collect()))
    })
    .await
}

/// Apaga os registros e os arquivos convertidos que eles representam.
async fn clear_history(State(state): State<Shared>) -> ApiResult<StatusCode> {
    blocking(move || {
        let mut ids = Vec::new();
        state.store.update(HISTORY_FILE, |file: &mut HistoryFile| {
            ids = file.entries.drain(..).map(|e| e.id).collect();
        })?;
        state.files.delete_outputs(ids);
        Ok(StatusCode::NO_CONTENT)
    })
    .await
}

#[derive(Debug, Deserialize)]
struct UploadQuery {
    name: String,
}

#[derive(Debug, Serialize)]
struct Uploaded {
    id: Uuid,
    name: String,
    size: u64,
}

/// Recebe um arquivo no corpo do pedido, gravando à medida que chega. Se o envio for interrompido, a
/// pasta é apagada.
async fn upload(
    State(state): State<Shared>,
    Query(query): Query<UploadQuery>,
    headers: HeaderMap,
    body: Body,
) -> ApiResult<Json<Uploaded>> {
    let name = upload_name(&query.name)?;
    let limits = state.settings().limits;
    let announced = headers
        .get(header::CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok()?.parse::<u64>().ok());
    limits.check_file_size(announced.unwrap_or(0))?;

    let id = Uuid::new_v4();
    let dir = state.files.create(Kind::Upload, id)?;
    let partial = dir.path().join(".envio");
    let mut file = tokio::fs::File::create(&partial).await?;
    let mut size = 0u64;
    let mut chunks = body.into_data_stream();
    while let Some(chunk) = chunks.next().await {
        let chunk = chunk.map_err(|e| ApiError::new("io", format!("envio interrompido: {e}")))?;
        size += chunk.len() as u64;
        limits.check_file_size(size)?;
        file.write_all(&chunk).await?;
    }
    file.flush().await?;
    drop(file);
    tokio::fs::rename(&partial, dir.path().join(&name)).await?;
    dir.keep();
    Ok(Json(Uploaded { id, name, size }))
}

async fn delete_file(State(state): State<Shared>, Path(id): Path<Uuid>) -> ApiResult<StatusCode> {
    blocking(move || {
        state.files.delete(Kind::Upload, id);
        Ok(StatusCode::NO_CONTENT)
    })
    .await
}

async fn cancel_job(State(state): State<Shared>, Path(id): Path<Uuid>) -> StatusCode {
    if state.jobs.cancel(id) {
        StatusCode::NO_CONTENT
    } else {
        StatusCode::NOT_FOUND
    }
}

async fn download_output(
    State(state): State<Shared>,
    Path((id, name)): Path<(Uuid, String)>,
) -> ApiResult<Response> {
    download(state, Kind::Output, id, name).await
}

async fn download_archive(
    State(state): State<Shared>,
    Path((id, name)): Path<(Uuid, String)>,
) -> ApiResult<Response> {
    download(state, Kind::Archive, id, name).await
}

/// Caracteres que podem aparecer sem codificação em `filename*` (RFC 5987).
const FILENAME: &AsciiSet = &NON_ALPHANUMERIC.remove(b'-').remove(b'.').remove(b'_');

/// Sempre como anexo e sem tipo específico: o navegador nunca exibe o conteúdo na origem do app.
async fn download(state: Shared, kind: Kind, id: Uuid, name: String) -> ApiResult<Response> {
    let disposition = format!(
        "attachment; filename*=UTF-8''{}",
        utf8_percent_encode(&name, FILENAME)
    );
    let path = blocking(move || state.files.find(kind, id, &name)).await?;
    let file = tokio::fs::File::open(path).await?;
    let length = file.metadata().await?.len();
    let mut response =
        Body::from_stream(ReaderStream::with_capacity(file, 64 * 1024)).into_response();
    let headers = response.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/octet-stream"),
    );
    headers.insert(header::CONTENT_LENGTH, length.into());
    if let Ok(value) = HeaderValue::from_str(&disposition) {
        headers.insert(header::CONTENT_DISPOSITION, value);
    }
    Ok(response)
}

#[derive(Debug, Deserialize)]
struct ArchiveRequest {
    jobs: Vec<Uuid>,
}

#[derive(Debug, Serialize)]
struct Archive {
    id: Uuid,
    name: String,
}

async fn create_archive(
    State(state): State<Shared>,
    Json(body): Json<ArchiveRequest>,
) -> ApiResult<Json<Archive>> {
    blocking(move || {
        let jobs = body
            .jobs
            .iter()
            .map(|id| state.files.list(Kind::Output, *id))
            .collect::<ApiResult<Vec<_>>>()?;
        if jobs.is_empty() {
            return Err(ApiError::gone());
        }
        let id = Uuid::new_v4();
        let name = zip_archive::archive_name(&jobs);
        let dir = state.files.create(Kind::Archive, id)?;
        zip_archive::write(&dir.path().join(&name), &jobs.concat())?;
        dir.keep();
        Ok(Json(Archive { id, name }))
    })
    .await
}

#[cfg(test)]
#[path = "routes_test.rs"]
mod tests;

//! Inspeção, pré-visualização e conversão. O progresso vai em NDJSON: uma linha JSON por evento,
//! terminando em `done` ou `error`.

use axum::Json;
use axum::body::Body;
use axum::extract::{Path, State};
use axum::http::header;
use axum::response::{IntoResponse, Response};
use base64::Engine;
use futures_util::StreamExt;
use inkconvert_core::device_profile::DeviceProfile;
use inkconvert_core::document::{Content, PagedSource};
use inkconvert_core::output_files::ConflictPolicy;
use inkconvert_core::pipeline::{
    self, ConvertReport, ConvertRequest, ExtractedText, ScreenPlan, Warning,
};
use inkconvert_core::progress::{CancelToken, Progress};
use inkconvert_core::{ConvertOptions, CoreError, Format, Limits};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;
use uuid::Uuid;

use crate::api_error::{ApiError, ApiResult};
use crate::file_store::Kind;
use crate::json_store::{FileRef, HistoryEntry, HistoryStatus};
use crate::state::{Shared, blocking};

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[derive(Debug, Deserialize)]
pub struct InspectRequest {
    #[serde(default)]
    password: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileInfo {
    format: Format,
    size: u64,
    pages: Option<usize>,
    title: Option<String>,
    needs_password: bool,
    has_text: Option<bool>,
}

pub async fn inspect(
    State(state): State<Shared>,
    Path(id): Path<Uuid>,
    Json(body): Json<InspectRequest>,
) -> ApiResult<Json<FileInfo>> {
    let limits = state.settings().limits;
    blocking(move || {
        let path = state.files.upload(id)?;
        let info = pipeline::inspect(&path, body.password.as_deref(), &limits)?;
        Ok(Json(FileInfo {
            format: info.format,
            size: info.size,
            pages: info.pages,
            title: info.title,
            needs_password: info.needs_password,
            has_text: info.has_text,
        }))
    })
    .await
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WarningsRequest {
    source: Format,
    has_text: Option<bool>,
    options: ConvertOptions,
}

pub async fn warnings(Json(body): Json<WarningsRequest>) -> Json<Vec<Warning>> {
    Json(pipeline::plan_warnings(
        body.source,
        body.has_text,
        &body.options,
    ))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewResult {
    page: usize,
    page_count: usize,
    /// PNG em base64 da página original renderizada.
    original: String,
    /// PNG em base64 da simulação e-ink (mesmo código da conversão).
    simulated: String,
    width: u32,
    height: u32,
}

fn png_base64(img: &image::GrayImage) -> ApiResult<String> {
    let mut buf = std::io::Cursor::new(Vec::new());
    img.write_to(&mut buf, image::ImageFormat::Png)
        .map_err(|e| ApiError::internal(e.to_string()))?;
    Ok(base64::engine::general_purpose::STANDARD.encode(buf.into_inner()))
}

#[derive(Debug, Deserialize)]
pub struct PreviewRequest {
    inputs: Vec<Uuid>,
    page: usize,
    profile: DeviceProfile,
    options: ConvertOptions,
    #[serde(default)]
    password: Option<String>,
}

type Slot<T> = Mutex<Option<(String, T)>>;

/// O que a última pré-visualização de EPUB, TXT ou PDF refluído deixou pronto.
#[derive(Default)]
pub struct PreviewCache {
    /// Texto já diagramado: diagramar o livro inteiro a cada página seria lento. A trava dura a
    /// geração toda; só uma prévia é gerada por vez.
    laid_out: Slot<Box<dyn PagedSource>>,
    /// Livro já extraído: mudar fonte ou tamanho só refaz a diagramação, e a conversão não relê o
    /// arquivo. Ler de novo um PDF digitalizado levaria dezenas de segundos. A trava é breve, para
    /// a conversão não esperar uma prévia.
    document: Slot<ExtractedText>,
}

impl PreviewCache {
    fn document(&self, key: Option<&String>) -> Option<ExtractedText> {
        let slot = self.document.lock().unwrap_or_else(PoisonError::into_inner);
        slot.as_ref()
            .filter(|(k, _)| Some(k) == key)
            .map(|(_, text)| text.clone())
    }

    fn set_document(&self, value: Option<(String, ExtractedText)>) {
        *self.document.lock().unwrap_or_else(PoisonError::into_inner) = value;
    }
}

/// Identifica o documento extraído, que não depende das opções de texto. Os limites entram porque
/// um arquivo aceito antes pode não ser mais.
fn document_key(inputs: &[Uuid], options: &ConvertOptions, limits: &Limits) -> Option<String> {
    let paged = options.target.is_paged();
    serde_json::to_string(&(inputs, options.pdf_layout, paged, limits)).ok()
}

/// Identifica a diagramação: arquivos (um envio nunca muda), aparelho, opções de texto e modo do
/// PDF. O destino entra porque decide se um PDF é refluído.
fn layout_key(request: &PreviewRequest) -> Option<String> {
    let o = &request.options;
    serde_json::to_string(&(
        &request.inputs,
        &request.profile,
        &o.text,
        o.pdf_layout,
        o.target.is_paged(),
    ))
    .ok()
}

fn render_preview(
    request: &PreviewRequest,
    paths: &[PathBuf],
    limits: &Limits,
    cache: &PreviewCache,
    cancel: &CancelToken,
) -> ApiResult<PreviewResult> {
    request.profile.validate()?;
    let key = layout_key(request);
    // Um arquivo problemático que derrube uma geração não pode inutilizar as seguintes.
    let mut laid_out = cache
        .laid_out
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    // Abandonada enquanto esperava a vez: não descarta o que está pronto.
    cancel.check()?;
    let cached = laid_out
        .take()
        .filter(|(k, _)| Some(k) == key.as_ref())
        .map(|(_, source)| source);
    let (mut source, keep) = match cached {
        Some(source) => (source, true),
        None => {
            let cancel = cancel.with_timeout(limits.timeout());
            let source_key = document_key(&request.inputs, &request.options, limits);
            let content = match cache.document(source_key.as_ref()) {
                Some(text) => Content::Flow(text.document),
                None => {
                    // Libera o livro anterior antes de ler outro.
                    cache.set_document(None);
                    let doc = pipeline::open_document(paths, request.password.as_deref(), limits)?;
                    let content =
                        pipeline::prepare_content(doc.content, &request.options, &cancel)?;
                    if let (Content::Flow(document), Some(key)) = (&content, source_key) {
                        let text = ExtractedText {
                            format: doc.format,
                            document: document.clone(),
                            warnings: doc.warnings,
                        };
                        cache.set_document(Some((key, text)));
                    }
                    content
                }
            };
            let keep = matches!(content, Content::Flow(_));
            let source =
                pipeline::into_pages(content, &request.profile, &request.options, &cancel)?;
            (source, keep)
        }
    };
    let plan = ScreenPlan::new(source.as_mut(), &request.profile, &request.options)?;
    let page_count = plan.screen_count();
    let page = request.page.min(page_count.saturating_sub(1));
    let (original, simulated) = plan.preview(source.as_mut(), page)?;
    if let (true, Some(key)) = (keep, key) {
        *laid_out = Some((key, source));
    }
    Ok(PreviewResult {
        page,
        page_count,
        original: png_base64(&original)?,
        simulated: png_base64(&simulated)?,
        width: simulated.width(),
        height: simulated.height(),
    })
}

pub async fn preview(
    State(state): State<Shared>,
    Json(request): Json<PreviewRequest>,
) -> ApiResult<Json<PreviewResult>> {
    let limits = state.settings().limits;
    // Ao trocar de arquivo, a interface fecha a conexão e este tratador é descartado: a leitura do
    // documento anterior para e libera a vez.
    let guard = CancelOnDrop(CancelToken::new());
    let cancel = guard.0.clone();
    blocking(move || {
        let paths = resolve(&state, &request.inputs)?;
        render_preview(&request, &paths, &limits, &state.preview, &cancel).map(Json)
    })
    .await
}

fn resolve(state: &Shared, inputs: &[Uuid]) -> ApiResult<Vec<PathBuf>> {
    if inputs.is_empty() {
        return Err(CoreError::InvalidConfig("nenhum arquivo informado".into()).into());
    }
    inputs.iter().map(|id| state.files.upload(*id)).collect()
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    source_format: Format,
    target: Format,
    sources: Vec<FileRef>,
    outputs: Vec<FileRef>,
    pages: usize,
    warnings: Vec<Warning>,
    elapsed_ms: u64,
}

impl From<&ConvertReport> for Report {
    fn from(r: &ConvertReport) -> Self {
        Self {
            source_format: r.source_format,
            target: r.target,
            sources: r.sources.iter().map(FileRef::from).collect(),
            outputs: r.outputs.iter().map(FileRef::from).collect(),
            pages: r.pages,
            warnings: r.warnings.clone(),
            elapsed_ms: r.elapsed_ms,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase", tag = "event", content = "data")]
enum JobEvent {
    Progress(Progress),
    Done(Report),
    Error(ApiError),
}

impl JobEvent {
    fn line(&self) -> String {
        let mut json = serde_json::to_string(self).unwrap_or_else(|_| {
            r#"{"event":"error","data":{"code":"internal","message":"resposta inválida"}}"#.into()
        });
        json.push('\n');
        json
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConvertBody {
    /// Gerado pela interface, para poder cancelar antes da primeira resposta.
    job_id: Uuid,
    inputs: Vec<Uuid>,
    profile: DeviceProfile,
    options: ConvertOptions,
    #[serde(default)]
    password: Option<String>,
}

/// Cancela a conversão ou a prévia se o navegador fechar a conexão antes do fim.
struct CancelOnDrop(CancelToken);

impl Drop for CancelOnDrop {
    fn drop(&mut self) {
        self.0.cancel();
    }
}

pub async fn convert(
    State(state): State<Shared>,
    Json(body): Json<ConvertBody>,
) -> ApiResult<Response> {
    let job_id = body.job_id;
    let inputs = resolve(&state, &body.inputs)?;
    let output = state.files.create(Kind::Output, job_id)?;
    let request = ConvertRequest {
        inputs,
        output_dir: Some(output.path().to_path_buf()),
        output_stem: None,
        profile: body.profile,
        options: body.options,
        conflict: ConflictPolicy::Rename,
        limits: state.settings().limits,
        password: body.password,
    };
    let text_key = document_key(&body.inputs, &request.options, &request.limits);
    let token = state.jobs.start(job_id);
    let guard = CancelOnDrop(token.clone());
    let (tx, rx) = mpsc::channel::<JobEvent>(32);

    tokio::spawn(async move {
        // Cada conversão já usa vários núcleos; pedidos de outras abas esperam a vez.
        let permit = state.slot.acquire().await;
        let mut entry = pending_entry(job_id, &request);
        let progress = tx.clone();
        let extracted = state.preview.document(text_key.as_ref());
        let result = blocking(move || {
            // Um evento de progresso perdido não faz falta: o próximo traz o estado atual.
            let sink = move |p: Progress| {
                let _ = progress.try_send(JobEvent::Progress(p));
            };
            Ok(pipeline::convert_extracted(
                &request, extracted, &sink, &token,
            )?)
        })
        .await;
        drop(permit);
        state.jobs.finish(job_id);

        let event = match result {
            Ok(report) => {
                output.keep();
                let report = Report::from(&report);
                entry.status = HistoryStatus::Success;
                entry.sources.clone_from(&report.sources);
                entry.outputs.clone_from(&report.outputs);
                entry.pages = report.pages;
                entry.warnings.clone_from(&report.warnings);
                entry.elapsed_ms = report.elapsed_ms;
                JobEvent::Done(report)
            }
            Err(e) => {
                drop(output);
                if e.code == "cancelled" {
                    entry.status = HistoryStatus::Cancelled;
                }
                entry.error = Some(e.clone());
                JobEvent::Error(e)
            }
        };
        // Histórico: nomes, datas, resultado e hashes (nunca senha ou conteúdo).
        let saved = blocking(move || {
            let limit = state.settings().history_limit;
            Ok(state.store.append_history(entry, limit)?)
        });
        if let Err(e) = saved.await {
            tracing::warn!("não foi possível gravar o histórico: {}", e.message);
        }
        let _ = tx.send(event).await;
    });

    let lines = ReceiverStream::new(rx).map(move |event| {
        let _connected = &guard;
        Ok::<_, std::convert::Infallible>(event.line())
    });
    Ok((
        [(header::CONTENT_TYPE, "application/x-ndjson")],
        Body::from_stream(lines),
    )
        .into_response())
}

/// Registro de uma conversão que ainda não deu certo; completado quando ela termina.
fn pending_entry(id: Uuid, request: &ConvertRequest) -> HistoryEntry {
    let sources = request
        .inputs
        .iter()
        .map(|p| {
            FileRef::from(&pipeline::OutputInfo {
                path: p.clone(),
                sha256: String::new(),
                bytes: std::fs::metadata(p).map(|m| m.len()).unwrap_or(0),
            })
        })
        .collect();
    HistoryEntry {
        id,
        date: now_ms(),
        sources,
        outputs: vec![],
        target: request.options.target,
        profile_id: request.profile.id.clone(),
        status: HistoryStatus::Error,
        error: None,
        pages: 0,
        warnings: vec![],
        elapsed_ms: 0,
    }
}

#[cfg(test)]
#[path = "conversion_test.rs"]
mod tests;

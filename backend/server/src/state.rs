//! Estado compartilhado entre as rotas.

use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;
use tokio::sync::Semaphore;

use crate::api_error::{ApiError, ApiResult};
use crate::conversion;
use crate::file_store::FileStore;
use crate::job_registry::JobRegistry;
use crate::json_store::{JsonStore, Settings};

pub struct AppState {
    pub store: JsonStore,
    settings: Mutex<Settings>,
    pub files: FileStore,
    pub jobs: JobRegistry,
    pub preview: conversion::PreviewCache,
    pub slot: Semaphore,
}

pub type Shared = Arc<AppState>;

impl AppState {
    pub fn new(data_dir: &std::path::Path, retention: Duration) -> std::io::Result<Self> {
        let store = JsonStore::new(data_dir.to_path_buf())?;
        Ok(Self {
            settings: Mutex::new(store.load_settings()),
            store,
            files: FileStore::new(data_dir.join("files"), retention)?,
            jobs: JobRegistry::default(),
            preview: conversion::PreviewCache::default(),
            slot: Semaphore::new(1),
        })
    }

    pub fn settings(&self) -> Settings {
        self.settings
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    pub fn save_settings(&self, settings: Settings) -> ApiResult<Settings> {
        let normalized = settings.normalized();
        // A trava cobre a gravação: memória e disco terminam com o mesmo valor.
        let mut current = self.settings.lock().unwrap_or_else(PoisonError::into_inner);
        self.store.save_settings(&normalized)?;
        current.clone_from(&normalized);
        Ok(normalized)
    }
}

/// Executa trabalho pesado ou de disco fora das threads que atendem as conexões.
pub async fn blocking<T: Send + 'static>(
    f: impl FnOnce() -> ApiResult<T> + Send + 'static,
) -> ApiResult<T> {
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| ApiError::internal(e.to_string()))?
}

//! Núcleo de conversão do InkConvert.
//!
//! Crate independente do servidor HTTP. Cada formato tem um leitor e um escritor que passam pelo modelo
//! intermediário de [`document`]; o [`pipeline`] faz a ponte entre conteúdo paginado e refluível.

#![forbid(unsafe_code)]

pub mod conversion;
pub mod formats;
pub mod processing;
pub mod support;

// Caminhos curtos (`inkconvert_core::pdf`, `inkconvert_core::pipeline`…) usados pelo servidor e pelos testes.
pub use conversion::{device_catalog, device_profile, document, options, pipeline, progress};
pub use formats::{bmp, epub, file_format, pdf, txt, xtc};
pub use processing::{imaging, ocr, pagination};
pub(crate) use support::text_key;
pub use support::{error, hash, limits, output_files, temp_dir};

pub use error::{CoreError, Result};
pub use file_format::Format;
pub use limits::Limits;
pub use options::ConvertOptions;
pub use pipeline::{ConvertReport, ConvertRequest, convert, inspect};

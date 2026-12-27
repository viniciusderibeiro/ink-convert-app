//! Formatos de arquivo: detecção, leitores e escritores. Cada formato só conhece o modelo
//! intermediário; não há conversores para pares de formatos.

pub mod bmp;
pub mod epub;
pub mod file_format;
pub mod pdf;
pub mod txt;
pub mod xtc;

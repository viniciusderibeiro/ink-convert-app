//! PDF: leitura/renderização com PDFium e escrita própria em streaming.

mod chapter_detection;
pub mod reader;
mod scanned_page;
mod text_extraction;
pub mod writer;

pub use reader::{PDFIUM_ENV, PdfSource, is_available, pdfium};
pub use writer::PdfPageWriter;

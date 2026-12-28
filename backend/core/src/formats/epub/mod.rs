//! EPUB: leitura segura e escrita EPUB 3.

pub mod reader;
mod toc;
pub mod writer;
pub mod xhtml;

pub use reader::{read, read_from, resolve_href};
pub use writer::{escape, write};

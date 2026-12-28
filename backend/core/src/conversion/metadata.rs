//! Metadados do livro: o que a origem informa e o que cada escritor grava no formato de saída.

use serde::{Deserialize, Serialize};
use std::path::Path;

use crate::text_key::key;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Metadata {
    pub title: Option<String>,
    /// O título é o nome do arquivo, porque a origem não informava nenhum.
    #[serde(skip)]
    pub title_from_file: bool,
    pub authors: Vec<String>,
    pub language: Option<String>,
    pub publisher: Option<String>,
    pub description: Option<String>,
    /// Data de publicação: `AAAA`, `AAAA-MM` ou `AAAA-MM-DD`.
    pub published: Option<String>,
    /// ISBN de 10 ou 13 dígitos, sem separadores.
    pub isbn: Option<String>,
    pub subjects: Vec<String>,
    pub series: Option<Series>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Series {
    pub name: String,
    /// Posição do livro na série, como na origem ("2", "1.5").
    pub position: Option<String>,
}

/// Textos que programas gravam quando não sabem o título.
const UNKNOWN_TITLES: &[&str] = &[
    "semtitulo",
    "semnome",
    "documentosemtitulo",
    "titulodesconhecido",
    "desconhecido",
    "untitled",
    "untitleddocument",
    "notitle",
    "unknown",
    "unknowntitle",
    "none",
    "null",
];
const UNKNOWN_AUTHORS: &[&str] = &[
    "desconhecido",
    "autordesconhecido",
    "semautor",
    "unknown",
    "unknownauthor",
    "none",
    "null",
    "user",
    "usuario",
    "admin",
    "administrator",
    "administrador",
    "owner",
];
/// Extensões que denunciam o nome do arquivo de trabalho no lugar do título.
const WORK_FILES: &[&str] = &[
    ".doc", ".docx", ".odt", ".rtf", ".indd", ".qxd", ".pdf", ".tex", ".dvi", ".pages",
];

fn is_real_title(title: &str) -> bool {
    let lower = title.trim().to_lowercase();
    let k = key(title);
    !k.is_empty()
        && !UNKNOWN_TITLES.contains(&k.as_str())
        && !lower.starts_with("microsoft word")
        && !WORK_FILES.iter().any(|ext| lower.ends_with(ext))
}

impl Metadata {
    pub fn author_line(&self) -> Option<String> {
        (!self.authors.is_empty()).then(|| self.authors.join(", "))
    }

    /// Descarta valores que nada dizem ("Sem título", "Unknown") e, sem título, usa o nome do
    /// arquivo. Todo leitor passa por aqui: nenhum livro chega ao aparelho sem nome.
    pub fn named_after(mut self, path: &Path) -> Self {
        self.authors
            .retain(|a| !UNKNOWN_AUTHORS.contains(&key(a).as_str()) && !a.trim().is_empty());
        if !self.title.as_deref().is_some_and(is_real_title) {
            self.title = path
                .file_stem()
                .map(|s| s.to_string_lossy().trim().to_string())
                .filter(|s| !s.is_empty());
            self.title_from_file = true;
        }
        self
    }
}

/// Data no começo do texto, em qualquer precisão ("2001-05-03T00:00:00Z" → "2001-05-03"). Anos
/// antes de 1000 são ignorados: o Calibre grava 0101 quando não sabe a data.
pub fn parse_date(s: &str) -> Option<String> {
    let s = s.trim();
    let digits = |from: usize, len: usize| {
        s.get(from..from + len)
            .filter(|p| p.bytes().all(|b| b.is_ascii_digit()))
            .and_then(|p| p.parse::<u32>().ok())
    };
    digits(0, 4).filter(|&y| y >= 1000)?;
    let part = |at: usize, max: u32| {
        s.get(at..=at) == Some("-") && digits(at + 1, 2).is_some_and(|n| (1..=max).contains(&n))
    };
    let end = match (part(4, 12), part(7, 31)) {
        (true, true) => 10,
        (true, false) => 7,
        _ => 4,
    };
    // "20015" não é um ano.
    let next = s[end..].chars().next();
    (!next.is_some_and(|c| c.is_ascii_digit())).then(|| s[..end].to_string())
}

/// ISBN em qualquer escrita ("urn:isbn:978-85-359-0277-5").
pub fn parse_isbn(s: &str) -> Option<String> {
    let lower = s.trim().to_ascii_lowercase();
    let bare = lower.trim_start_matches("urn:").trim_start_matches("isbn");
    let marked = bare.len() < lower.len();
    let code: String = bare
        .trim_start_matches(':')
        .chars()
        .filter(|c| !matches!(c, '-' | ' '))
        .collect::<String>()
        .to_ascii_uppercase();
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    let valid = match code.len() {
        13 => digits(&code) && (code.starts_with("978") || code.starts_with("979")),
        // Dez dígitos sem a marca podem ser qualquer outro código.
        10 => marked && digits(&code[..9]) && (digits(&code[9..]) || code.ends_with('X')),
        _ => false,
    };
    valid.then_some(code)
}

#[cfg(test)]
#[path = "metadata_test.rs"]
mod tests;

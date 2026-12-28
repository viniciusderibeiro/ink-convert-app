//! TXT: leitura com validação de codificação e escrita em UTF-8.
//!
//! Codificações aceitas: UTF-8 (com ou sem BOM) e UTF-16 LE/BE com BOM. Outros arquivos são lidos
//! como Windows-1252 apenas se não contiverem bytes de controle inválidos, com aviso.

use std::io::Write;
use std::path::Path;

use crate::document::{Block, FlowDocument, Metadata};
use crate::error::{CoreError, Result};
use crate::file_format::looks_like_text;
use crate::limits::Limits;
use crate::pipeline::Warning;
use crate::processing::chapter_heading::is_chapter_heading;
use crate::text_key::key;

/// Decodifica bytes de texto, devolvendo o texto e um aviso quando a codificação foi presumida.
pub fn decode(bytes: &[u8]) -> Result<(String, Option<Warning>)> {
    if let Some((enc, bom_len)) = encoding_rs::Encoding::for_bom(bytes) {
        let (text, had_errors) = enc.decode_without_bom_handling(&bytes[bom_len..]);
        if had_errors {
            return Err(CoreError::InvalidEncoding(format!(
                "sequências inválidas em {}",
                enc.name()
            )));
        }
        return Ok((text.into_owned(), None));
    }
    match std::str::from_utf8(bytes) {
        Ok(s) => Ok((s.to_string(), None)),
        Err(_) => {
            if !looks_like_text(&bytes[..bytes.len().min(64 * 1024)]) {
                return Err(CoreError::InvalidEncoding(
                    "o arquivo não parece ser texto".into(),
                ));
            }
            let (text, _, _) = encoding_rs::WINDOWS_1252.decode(bytes);
            Ok((
                text.into_owned(),
                Some(Warning::new(
                    "encoding_assumed",
                    "O arquivo não está em UTF-8; foi lido como Windows-1252 (Latin-1).",
                )),
            ))
        }
    }
}

/// Divide o texto em parágrafos: blocos separados por linha em branco. Dentro de um bloco, linhas
/// quebradas são unidas; hifenização de fim de linha ("pala-\nvra") é desfeita.
pub fn paragraphs(text: &str) -> Vec<String> {
    let normalized = text.replace("\r\n", "\n").replace('\r', "\n");
    let has_blank_lines = normalized.contains("\n\n") || normalized.contains("\n \n");
    let mut out = Vec::new();
    let mut current = String::new();
    let flush = |current: &mut String, out: &mut Vec<String>| {
        let p = current.split_whitespace().collect::<Vec<_>>().join(" ");
        if !p.is_empty() {
            out.push(p);
        }
        current.clear();
    };
    for line in normalized.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            flush(&mut current, &mut out);
            continue;
        }
        if !has_blank_lines {
            // Sem linhas em branco, cada linha é um parágrafo.
            current.push_str(trimmed);
            flush(&mut current, &mut out);
            continue;
        }
        // O título do capítulo pode vir colado ao texto.
        if current.is_empty() && is_chapter_heading(trimmed) {
            out.push(trimmed.to_string());
            continue;
        }
        if current.ends_with('-')
            && current
                .chars()
                .rev()
                .nth(1)
                .is_some_and(char::is_alphabetic)
            && trimmed.chars().next().is_some_and(char::is_lowercase)
        {
            current.pop();
            current.push_str(trimmed);
        } else {
            if !current.is_empty() {
                current.push(' ');
            }
            current.push_str(trimmed);
        }
    }
    flush(&mut current, &mut out);
    out
}

/// Títulos seguidos, sem texto entre eles, a partir dos quais se trata de um sumário impresso.
const TOC_RUN: usize = 3;

/// Parágrafos com os títulos de capítulo reconhecidos.
pub fn blocks(text: &str) -> Vec<Block> {
    let paragraphs = paragraphs(text);
    let mut out = Vec::with_capacity(paragraphs.len());
    for run in paragraphs.chunk_by(|a, b| is_chapter_heading(a) == is_chapter_heading(b)) {
        let chapters = run.len() < TOC_RUN && run.first().is_some_and(|p| is_chapter_heading(p));
        out.extend(run.iter().map(|p| {
            if chapters {
                Block::Heading {
                    level: 1,
                    text: p.clone(),
                }
            } else {
                Block::Paragraph(p.clone())
            }
        }));
    }
    out
}

/// Linhas do começo em que um cabeçalho ("Title: …", como nos livros do Projeto Gutenberg) é
/// procurado.
const HEADER_LINES: usize = 40;

/// Título e autor declarados no começo do texto.
fn header_metadata(text: &str) -> Metadata {
    let mut m = Metadata::default();
    for line in text
        .lines()
        .filter(|l| !l.trim().is_empty())
        .take(HEADER_LINES)
    {
        let Some((name, value)) = line.split_once(':') else {
            continue;
        };
        let value = value.trim();
        if value.is_empty() || value.chars().count() > 200 {
            continue;
        }
        match key(name).as_str() {
            "titulo" | "title" if m.title.is_none() => m.title = Some(value.into()),
            "autor" | "autora" | "author" if m.authors.is_empty() => {
                m.authors = value.split(';').map(|a| a.trim().to_string()).collect();
            }
            _ => {}
        }
    }
    m
}

/// Lê um TXT validado como documento refluível.
pub fn read(path: &Path, limits: &Limits) -> Result<(FlowDocument, Vec<Warning>)> {
    let size = std::fs::metadata(path)?.len();
    limits.check_file_size(size)?;
    let bytes = std::fs::read(path)?;
    let (text, warning) = decode(&bytes)?;
    let doc = FlowDocument {
        metadata: header_metadata(&text).named_after(path),
        cover: None,
        blocks: blocks(&text),
    };
    Ok((doc, warning.into_iter().collect()))
}

/// Grava o texto em UTF-8 (sem BOM, quebras de linha `\n`), na ordem de leitura.
pub fn write<W: Write>(doc: &FlowDocument, out: &mut W) -> Result<()> {
    let mut first = true;
    let mut put = |out: &mut W, s: &str| -> Result<()> {
        if !first {
            out.write_all(b"\n\n")?;
        }
        first = false;
        out.write_all(s.as_bytes())?;
        Ok(())
    };
    // O nome do arquivo não faz parte do texto do livro.
    if let Some(title) = &doc.metadata.title
        && !doc.metadata.title_from_file
    {
        let starts_with_title = doc
            .blocks
            .first()
            .is_some_and(|b| b.heading_level().is_some() && b.text().as_deref() == Some(title));
        if !starts_with_title && doc.blocks.iter().any(|b| b.heading_level().is_some()) {
            put(out, title)?;
        }
    }
    for block in &doc.blocks {
        if let Some(text) = block.text() {
            put(out, &text)?;
        }
    }
    out.write_all(b"\n")?;
    Ok(())
}

#[cfg(test)]
#[path = "txt_test.rs"]
mod tests;

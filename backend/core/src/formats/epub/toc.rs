//! Sumário do EPUB (`nav` do EPUB 3 ou NCX do EPUB 2), usado para achar capítulos cujo título não
//! está marcado como tal no texto (`<p class="titulo">`).

use std::collections::HashMap;

use quick_xml::Reader;
use quick_xml::events::{BytesStart, Event};

use super::reader::attr_value;
use super::xhtml::html_entity;
use crate::document::Block;
use crate::text_key::key;

/// Níveis do sumário que viram capítulos; mais fundo são seções.
const MAX_DEPTH: usize = 2;
const MAX_ENTRIES: usize = 10_000;
/// "Capítulo 1" / "O sino" / "1890": um título pode ocupar até três parágrafos.
const MAX_LINES: usize = 3;

/// Entradas `(href, título)`, na ordem do sumário.
pub(super) fn parse(xml: &str) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut r = Reader::from_str(xml);
    let mut depth = 0usize;
    // O arquivo de navegação tem outras listas: páginas, marcos.
    let mut skipping = false;
    let mut href: Option<String> = None;
    let mut text = String::new();
    let add = |depth: usize, href: Option<String>, text: &str, out: &mut Vec<_>| {
        let title = text.split_whitespace().collect::<Vec<_>>().join(" ");
        if let Some(href) = href
            && depth <= MAX_DEPTH
            && !title.is_empty()
        {
            out.push((href, title));
        }
    };
    let is_toc = |e: &BytesStart<'_>| attr_value(e, "type").is_none_or(|t| t.contains("toc"));
    while out.len() < MAX_ENTRIES
        && let Ok(event) = r.read_event()
    {
        match event {
            Event::Start(e) => match e.local_name().as_ref() {
                "nav" => skipping = !is_toc(&e),
                "ol" | "navPoint" => depth += 1,
                "a" if !skipping => {
                    href = attr_value(&e, "href");
                    text.clear();
                }
                "text" => text.clear(),
                "content" => add(depth, attr_value(&e, "src"), &text, &mut out),
                _ => {}
            },
            Event::Empty(e) if e.local_name().as_ref() == "content" => {
                add(depth, attr_value(&e, "src"), &text, &mut out);
            }
            Event::End(e) => match e.local_name().as_ref() {
                "nav" => skipping = false,
                "ol" | "navPoint" => depth = depth.saturating_sub(1),
                "a" => add(depth, href.take(), &text, &mut out),
                _ => {}
            },
            Event::Text(t) => text.push_str(&t.xml10_content()),
            Event::GeneralRef(g) => {
                if let Ok(Some(c)) = g.resolve_char_ref() {
                    text.push(c);
                } else {
                    text.push_str(html_entity(&g.xml10_content()).unwrap_or(" "));
                }
            }
            Event::Eof => break,
            _ => {}
        }
    }
    out
}

/// Transforma em título de capítulo os parágrafos que repetem uma entrada do sumário. Nada é
/// acrescentado ao texto: sem correspondência, o arquivo fica como está.
pub(super) fn mark_chapters(blocks: Vec<Block>, titles: &[String]) -> Vec<Block> {
    let mut wanted: HashMap<String, &String> = titles
        .iter()
        .map(|t| (key(t), t))
        .filter(|(k, _)| !k.is_empty())
        .collect();
    if wanted.is_empty() {
        return blocks;
    }
    let longest = wanted.keys().map(String::len).max().unwrap_or(0);
    // Vazio: não pode ser título (imagem, texto longo ou capítulo já marcado).
    let keys: Vec<String> = blocks
        .iter()
        .map(|b| match (b.heading_level(), b.text()) {
            (Some(1 | 2), _) | (_, None) => String::new(),
            // A chave tira pontuação e acentos: três vezes o tamanho é folga de sobra.
            (_, Some(t)) if t.len() > longest * 3 + 60 => String::new(),
            (_, Some(t)) => key(&t),
        })
        .collect();
    // De trás para frente: um sumário impresso no começo do arquivo repete os mesmos títulos.
    let mut found: HashMap<usize, (usize, &String)> = HashMap::new();
    let mut end = blocks.len();
    for start in (0..blocks.len()).rev() {
        let mut joined = String::new();
        for (lines, k) in keys[start..end].iter().take(MAX_LINES).enumerate() {
            if k.is_empty() {
                break;
            }
            joined.push_str(k);
            if let Some(title) = wanted.remove(&joined) {
                found.insert(start, (lines + 1, title));
                end = start;
                break;
            }
        }
    }
    let mut out = Vec::with_capacity(blocks.len());
    let mut skip = 0;
    for (i, block) in blocks.into_iter().enumerate() {
        if let Some((lines, title)) = found.get(&i) {
            out.push(Block::Heading {
                level: 1,
                text: (*title).clone(),
            });
            skip = *lines;
        }
        if skip > 0 {
            skip -= 1;
        } else {
            out.push(block);
        }
    }
    out
}

#[cfg(test)]
#[path = "toc_test.rs"]
mod tests;

//! Títulos de capítulo reconhecidos só pelas palavras ("Capítulo 3: Funções", "Prólogo"), para
//! origens sem estilo nenhum: TXT e texto de OCR.

use crate::text_key::key;

/// Palavras que antecedem o número do capítulo.
pub(crate) const CHAPTER_WORDS: &[&str] = &["capitulo", "cap", "chapter", "parte", "part"];

/// Seções que dispensam número.
const NAMED_SECTIONS: &[&str] = &[
    "prologo",
    "prologue",
    "epilogo",
    "epilogue",
    "prefacio",
    "preface",
    "posfacio",
    "afterword",
    "foreword",
    "introducao",
    "introduction",
];

const ORDINALS: &[&str] = &[
    "um", "primeiro", "primeira", "one", "first", "dois", "segundo", "segunda", "two", "second",
    "tres", "terceiro", "terceira", "three", "third", "quatro", "quarto", "quarta", "four",
    "fourth", "cinco", "quinto", "quinta", "five", "fifth", "seis", "sexto", "sexta", "six",
    "sixth", "sete", "setimo", "setima", "seven", "seventh", "oito", "oitavo", "oitava", "eight",
    "eighth", "nove", "nono", "nona", "nine", "ninth", "dez", "decimo", "decima", "ten", "tenth",
];

const MAX_CHARS: usize = 80;

pub(crate) fn is_roman(s: &str) -> bool {
    !s.is_empty() && s.len() <= 6 && s.chars().all(|c| "IVXLCivxlc".contains(c))
}

/// Verdadeiro se a linha inteira for um título de capítulo, e não uma frase que começa como um
/// ("Parte 2 do plano falhou.").
pub(crate) fn is_chapter_heading(line: &str) -> bool {
    let line = line.trim();
    if line.chars().count() > MAX_CHARS {
        return false;
    }
    if NAMED_SECTIONS.contains(&key(line).as_str()) {
        return true;
    }
    let mut words = line.split_whitespace();
    let (Some(word), Some(number)) = (words.next(), words.next()) else {
        return false;
    };
    if !CHAPTER_WORDS.contains(&key(word).as_str()) {
        return false;
    }
    let bare = number.trim_end_matches(['.', ')', ':', '-', '–', '—']);
    let numbered = !bare.is_empty() && bare.chars().all(|c| c.is_ascii_digit());
    if !(numbered || is_roman(bare) || ORDINALS.contains(&key(bare).as_str())) {
        return false;
    }
    match words.next().and_then(|w| w.chars().next()) {
        None => !number.ends_with(','),
        Some(next) => {
            let separated = bare.len() < number.len() || !next.is_lowercase();
            separated && !line.ends_with(['.', ',', ';'])
        }
    }
}

#[cfg(test)]
#[path = "chapter_heading_test.rs"]
mod tests;

//! Testes de `chapter_heading.rs`.

use super::*;

#[test]
fn recognizes_headings() {
    for line in [
        "Capítulo 1",
        "CAPÍTULO XII",
        "Capítulo primeiro",
        "Capítulo 3: funções",
        "Chapter 2 The bell",
        "Chapter IV. — the bell",
        "Parte II",
        "PRÓLOGO",
        "Epilogue",
    ] {
        assert!(is_chapter_heading(line), "{line}");
    }
}

#[test]
fn sentences_are_not_headings() {
    for line in [
        "",
        "Capítulo",
        "Parte 2 do plano falhou",
        "Parte dos homens saiu.",
        "Part I am playing",
        "Capítulo 3 Este é o fim da frase.",
        "Introdução ao cálculo",
        "O capítulo 1 trata disso",
    ] {
        assert!(!is_chapter_heading(line), "{line}");
    }
    assert!(!is_chapter_heading(&format!(
        "Capítulo 1: {}",
        "a".repeat(90)
    )));
}

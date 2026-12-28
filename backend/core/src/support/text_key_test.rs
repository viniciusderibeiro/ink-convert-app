//! Testes de `text_key.rs`.

use super::key;

#[test]
fn ignores_accents_case_and_punctuation() {
    assert_eq!(key("  Sem Título! "), "semtitulo");
    assert_eq!(key("Capítulo 1: Ação"), "capitulo1acao");
    assert_eq!(key("—"), "");
}

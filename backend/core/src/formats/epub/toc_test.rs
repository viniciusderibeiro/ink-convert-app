//! Testes de `toc.rs`.

use super::*;

fn p(text: &str) -> Block {
    Block::Paragraph(text.into())
}

fn h(text: &str) -> Block {
    Block::Heading {
        level: 1,
        text: text.into(),
    }
}

#[test]
fn reads_nav_and_ncx() {
    let nav = "<html><body><nav epub:type=\"landmarks\"><ol><li><a href=\"x\">Capa</a></li></ol></nav>\
        <nav epub:type=\"toc\"><ol><li><a href=\"a.xhtml\">Um <i>&amp;</i> só</a><ol><li><a href=\"a.xhtml#b\">Dois</a>\
        <ol><li><a href=\"a.xhtml#c\">Seção</a></li></ol></li></ol></li></ol></nav></body></html>";
    let entry = |h: &str, t: &str| (h.to_string(), t.to_string());
    assert_eq!(
        parse(nav),
        [entry("a.xhtml", "Um & só"), entry("a.xhtml#b", "Dois")]
    );
    let ncx = "<ncx><docTitle><text>Livro</text></docTitle><navMap><navPoint><navLabel><text>Um</text></navLabel>\
        <content src=\"a.xhtml\"/><navPoint><navLabel><text>Dois</text></navLabel><content src=\"b.xhtml\"/></navPoint>\
        </navPoint></navMap></ncx>";
    assert_eq!(
        parse(ncx),
        [entry("a.xhtml", "Um"), entry("b.xhtml", "Dois")]
    );
    assert!(parse("<nav").is_empty());
}

#[test]
fn paragraphs_that_repeat_the_toc_become_chapters() {
    let titles = ["Capítulo 1 — O sino".to_string(), "Fim".to_string()];
    let marked = mark_chapters(
        vec![
            p("CAPÍTULO 1"),
            p("O sino"),
            p("Texto."),
            p("Fim"),
            p("Mais."),
        ],
        &titles,
    );
    assert_eq!(
        marked,
        [h("Capítulo 1 — O sino"), p("Texto."), h("Fim"), p("Mais.")]
    );
}

#[test]
fn a_printed_toc_and_existing_headings_are_left_alone() {
    let titles = ["Um".to_string(), "Dois".to_string()];
    let blocks = vec![p("Um"), p("Dois"), p("Um"), p("a"), p("Dois"), p("b")];
    assert_eq!(
        mark_chapters(blocks, &titles),
        [p("Um"), p("Dois"), h("Um"), p("a"), h("Dois"), p("b")]
    );
    let done = vec![h("Um"), p("a")];
    assert_eq!(mark_chapters(done.clone(), &titles), done);
    let other = vec![p("nada a ver")];
    assert_eq!(mark_chapters(other.clone(), &titles), other);
}

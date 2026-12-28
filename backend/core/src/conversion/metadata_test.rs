//! Testes de `metadata.rs`.

use super::*;

fn titled(title: &str) -> Metadata {
    Metadata {
        title: Some(title.into()),
        ..Default::default()
    }
    .named_after(Path::new("/tmp/Dom Casmurro.pdf"))
}

#[test]
fn unknown_titles_become_the_file_name() {
    for bad in [
        "",
        "  ",
        "Sem título",
        "UNTITLED",
        "Untitled document",
        "Microsoft Word - cap1",
        "tese_final.docx",
        "—",
    ] {
        let m = titled(bad);
        assert_eq!(m.title.as_deref(), Some("Dom Casmurro"), "{bad:?}");
        assert!(m.title_from_file);
    }
    let none = Metadata::default().named_after(Path::new("a.b.epub"));
    assert_eq!(none.title.as_deref(), Some("a.b"));
}

#[test]
fn real_titles_are_kept() {
    for good in [
        "Memórias póstumas",
        "1984",
        "O desconhecido",
        "Untitled love",
    ] {
        let m = titled(good);
        assert_eq!(m.title.as_deref(), Some(good));
        assert!(!m.title_from_file);
    }
}

#[test]
fn placeholder_authors_are_dropped() {
    let m = Metadata {
        authors: vec!["Unknown".into(), "Machado de Assis".into(), " ".into()],
        ..Default::default()
    }
    .named_after(Path::new("x.epub"));
    assert_eq!(m.authors, ["Machado de Assis"]);
}

#[test]
fn dates_and_isbn_are_normalized() {
    assert_eq!(
        parse_date("2001-05-03T00:00:00Z").as_deref(),
        Some("2001-05-03")
    );
    assert_eq!(parse_date("1899-12").as_deref(), Some("1899-12"));
    assert_eq!(parse_date("1899").as_deref(), Some("1899"));
    assert_eq!(parse_date("2001-13-01").as_deref(), Some("2001"));
    for bad in ["maio de 1899", "", "20015", "0101-01-01", "ação"] {
        assert_eq!(parse_date(bad), None, "{bad}");
    }
    assert_eq!(
        parse_isbn("urn:isbn:978-85-359-0277-5").as_deref(),
        Some("9788535902775")
    );
    assert_eq!(
        parse_isbn("ISBN 85-359-0277-X").as_deref(),
        Some("853590277X")
    );
    for bad in ["1234567890", "urn:uuid:123", "", "isbn:ação"] {
        assert_eq!(parse_isbn(bad), None, "{bad}");
    }
}

//! Testes de `reader.rs`.

use super::*;
use std::io::Write;
use zip::write::SimpleFileOptions;

fn build_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
    let mut z = zip::ZipWriter::new(Cursor::new(Vec::new()));
    for (name, data) in entries {
        z.start_file(*name, SimpleFileOptions::default()).unwrap();
        z.write_all(data).unwrap();
    }
    z.finish().unwrap().into_inner()
}

const CONTAINER: &[u8] =
    b"<container><rootfiles><rootfile full-path=\"c.opf\"/></rootfiles></container>";
const OPF: &[u8] = b"<package><metadata><title>X</title></metadata><manifest><item id=\"a\" href=\"a.xhtml\" media-type=\"application/xhtml+xml\"/></manifest><spine><itemref idref=\"a\"/></spine></package>";

#[test]
fn rejects_drm() {
    let enc = b"<encryption><EncryptedData><EncryptionMethod Algorithm=\"http://www.w3.org/2001/04/xmlenc#aes128-cbc\"/></EncryptedData></encryption>";
    let z = build_zip(&[
        ("mimetype", b"application/epub+zip"),
        ("META-INF/container.xml", CONTAINER),
        ("META-INF/encryption.xml", enc),
        ("c.opf", OPF),
        ("a.xhtml", b"<html><body><p>oi</p></body></html>"),
    ]);
    assert_eq!(
        read_from(Cursor::new(z), &Limits::default())
            .unwrap_err()
            .code(),
        "drm"
    );
    // Ofuscação de fonte não é DRM.
    let font = b"<encryption><EncryptedData><EncryptionMethod Algorithm=\"http://www.idpf.org/2008/embedding\"/></EncryptedData></encryption>";
    let z = build_zip(&[
        ("mimetype", b"application/epub+zip"),
        ("META-INF/container.xml", CONTAINER),
        ("META-INF/encryption.xml", font),
        ("c.opf", OPF),
        ("a.xhtml", b"<html><body><p>oi</p></body></html>"),
    ]);
    assert!(read_from(Cursor::new(z), &Limits::default()).is_ok());
}

#[test]
fn rejects_malicious_paths_and_bombs() {
    let z = build_zip(&[
        ("mimetype", b"application/epub+zip"),
        ("../../evil.txt", b"x"),
    ]);
    assert_eq!(
        read_from(Cursor::new(z), &Limits::default())
            .unwrap_err()
            .code(),
        "corrupt"
    );

    let big = vec![b'a'; 4 * 1024 * 1024];
    let mut z = zip::ZipWriter::new(Cursor::new(Vec::new()));
    z.start_file("mimetype", SimpleFileOptions::default())
        .unwrap();
    z.write_all(b"application/epub+zip").unwrap();
    z.start_file(
        "bomba.xhtml",
        SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated),
    )
    .unwrap();
    z.write_all(&big).unwrap();
    let z = z.finish().unwrap().into_inner();
    assert_eq!(
        read_from(Cursor::new(z), &Limits::default())
            .unwrap_err()
            .code(),
        "limit_exceeded"
    );
}

#[test]
fn rejects_missing_mimetype_and_empty_spine() {
    let z = build_zip(&[("META-INF/container.xml", CONTAINER)]);
    assert_eq!(
        read_from(Cursor::new(z), &Limits::default())
            .unwrap_err()
            .code(),
        "corrupt"
    );
}

#[test]
fn warns_about_scripts_and_external() {
    let z = build_zip(&[
        ("mimetype", b"application/epub+zip"),
        ("META-INF/container.xml", CONTAINER),
        ("c.opf", OPF),
        ("a.xhtml", b"<html><body><script>x()</script><p>oi <a href=\"http://x.com\">l</a></p><img src=\"http://x.com/a.png\"/></body></html>"),
    ]);
    let (doc, w) = read_from(Cursor::new(z), &Limits::default()).unwrap();
    assert_eq!(doc.plain_text(), "oi l");
    let codes: Vec<_> = w.iter().map(|w| w.code.as_str()).collect();
    assert_eq!(codes, ["scripts_ignored", "external_ignored"]);
}

#[test]
fn resolves_hrefs_safely() {
    assert_eq!(
        resolve_href("OEBPS/text/a.xhtml", "../img/x%20y.png#f").as_deref(),
        Some("OEBPS/img/x y.png")
    );
    assert_eq!(resolve_href("a.xhtml", "../../x.png"), None);
    assert_eq!(resolve_href("a/b.xhtml", "/etc/passwd"), None);
    assert_eq!(resolve_href("a/b.xhtml", "C:\\x"), None);
}

proptest::proptest! {
    #![proptest_config(proptest::prelude::ProptestConfig::with_cases(128))]
    #[test]
    fn reader_never_panics(data in proptest::collection::vec(proptest::num::u8::ANY, 0..800)) {
        let _ = read_from(Cursor::new(data), &Limits::default());
    }
}

#[test]
fn reads_epub2_metadata() {
    let opf = parse_opf(
        r##"<package><metadata>
        <dc:title>T</dc:title><dc:creator>A</dc:creator><dc:creator>B</dc:creator>
        <dc:date opf:event="modification">2020-01-01</dc:date>
        <dc:date opf:event="publication">1899</dc:date>
        <dc:identifier opf:scheme="uuid">1234567890</dc:identifier>
        <dc:identifier opf:scheme="ISBN">85-359-0277-X</dc:identifier>
        <dc:subject>Romance</dc:subject><dc:subject>Clássicos</dc:subject>
        <meta name="calibre:series" content="Coleção"></meta>
        <meta name="calibre:series_index" content="1.0"/>
        </metadata><manifest><item id="a" href="a.xhtml" media-type="x"></item></manifest>
        <spine><itemref idref="a"></itemref></spine></package>"##,
    );
    let m = &opf.metadata;
    assert_eq!(m.authors, ["A", "B"]);
    assert_eq!(m.published.as_deref(), Some("1899"));
    assert_eq!(m.isbn.as_deref(), Some("853590277X"));
    assert_eq!(m.subjects, ["Romance", "Clássicos"]);
    let series = m.series.as_ref().unwrap();
    assert_eq!(
        (series.name.as_str(), series.position.as_deref()),
        ("Coleção", Some("1"))
    );
    assert_eq!((opf.manifest.len(), opf.spine.len()), (1, 1));
}

#[test]
fn chapters_come_from_the_toc_when_the_text_has_no_headings() {
    let opf = b"<package><metadata><title>X</title></metadata><manifest>\
        <item id=\"a\" href=\"a.xhtml\" media-type=\"application/xhtml+xml\"/>\
        <item id=\"n\" href=\"toc.ncx\" media-type=\"application/x-dtbncx+xml\"/>\
        </manifest><spine><itemref idref=\"a\"/></spine></package>";
    let ncx = "<ncx><navMap><navPoint><navLabel><text>O sino</text></navLabel>\
        <content src=\"a.xhtml#x\"/></navPoint></navMap></ncx>";
    let z = build_zip(&[
        ("mimetype", b"application/epub+zip"),
        ("META-INF/container.xml", CONTAINER),
        ("c.opf", opf),
        ("toc.ncx", ncx.as_bytes()),
        (
            "a.xhtml",
            b"<html><body><p class=\"t\">O SINO</p><p>Texto.</p></body></html>",
        ),
    ]);
    let (doc, _) = read_from(Cursor::new(z), &Limits::default()).unwrap();
    assert_eq!(doc.blocks[0].heading_level(), Some(1));
    assert_eq!(doc.blocks[0].text().as_deref(), Some("O sino"));
    assert_eq!(doc.blocks.len(), 2);
}

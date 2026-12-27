//! Testes de `conversion.rs`.

use super::*;

#[test]
fn preview_is_a_png_in_base64() {
    let encoded = png_base64(&image::GrayImage::new(2, 2)).unwrap();
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(encoded)
        .unwrap();
    assert_eq!(&bytes[1..4], b"PNG");
}

#[test]
fn events_are_one_json_object_per_line() {
    let line = JobEvent::Error(ApiError::new("corrupt", "linha 1\nlinha 2")).line();
    assert_eq!(line.matches('\n').count(), 1);
    let json: serde_json::Value = serde_json::from_str(&line).unwrap();
    assert_eq!(json["event"], "error");
    assert_eq!(json["data"]["code"], "corrupt");
}

#[test]
fn text_preview_is_laid_out_once_per_file_and_text_options() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("livro.txt");
    std::fs::write(&path, "Um parágrafo de teste.\n\n".repeat(200)).unwrap();
    let paths = [path];
    let mut request = PreviewRequest {
        inputs: vec![Uuid::new_v4()],
        page: 0,
        profile: inkconvert_core::device_profile::x4_classic(),
        options: ConvertOptions::default(),
        password: None,
    };
    let cache = PreviewCache::default();
    let key = || {
        cache
            .laid_out
            .lock()
            .unwrap()
            .as_ref()
            .map(|(k, _)| k.clone())
    };
    let limits = Limits::default();
    let token = CancelToken::new();

    let first = render_preview(&request, &paths, &limits, &cache, &token).unwrap();
    assert!(first.page_count > 2);
    let k1 = key().expect("texto diagramado fica guardado");

    // Outra página e outro contraste reaproveitam a diagramação; outra fonte, não.
    request.page = 1;
    request.options.image.contrast = 20;
    let second = render_preview(&request, &paths, &limits, &cache, &token).unwrap();
    assert_eq!((second.page, key().as_ref()), (1, Some(&k1)));
    assert_ne!(first.simulated, second.simulated);
    request.options.text.font_size = 16.0;
    let bigger = render_preview(&request, &paths, &limits, &cache, &token).unwrap();
    assert!(bigger.page_count > first.page_count);
    assert_ne!(key(), Some(k1));

    // Mudar o texto não relê o arquivo: a prévia sai mesmo sem ele.
    std::fs::remove_file(&paths[0]).unwrap();
    request.options.text.font_size = 20.0;
    render_preview(&request, &paths, &limits, &cache, &token).unwrap();
    request.inputs = vec![Uuid::new_v4()];
    assert!(render_preview(&request, &paths, &limits, &cache, &token).is_err());
}

#[test]
fn conversion_reuses_the_text_of_the_preview_only_for_the_same_request() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("livro.txt");
    std::fs::write(&path, "Um parágrafo de teste.").unwrap();
    let request = PreviewRequest {
        inputs: vec![Uuid::new_v4()],
        page: 0,
        profile: inkconvert_core::device_profile::x4_classic(),
        options: ConvertOptions::default(),
        password: None,
    };
    let cache = PreviewCache::default();
    let limits = Limits::default();
    let find = |inputs: &[Uuid], options: &ConvertOptions, limits: &Limits| {
        cache.document(document_key(inputs, options, limits).as_ref())
    };

    // Prévia abandonada antes de começar: nada é lido.
    let abandoned = CancelToken::new();
    abandoned.cancel();
    let paths = [path];
    let error = render_preview(&request, &paths, &limits, &cache, &abandoned).unwrap_err();
    assert_eq!(error.code, "cancelled");
    assert!(find(&request.inputs, &request.options, &limits).is_none());

    render_preview(&request, &paths, &limits, &cache, &CancelToken::new()).unwrap();
    let mut options = request.options.clone();
    options.text.font_size = 16.0;
    let text = find(&request.inputs, &options, &limits).expect("a fonte não muda o texto");
    assert_eq!(text.format, Format::Txt);
    assert!(text.document.has_text());

    assert!(find(&[Uuid::new_v4()], &options, &limits).is_none());
    let stricter = Limits {
        max_pages: 1,
        ..limits
    };
    assert!(find(&request.inputs, &options, &stricter).is_none());
    options.target = Format::Epub;
    assert!(find(&request.inputs, &options, &limits).is_none());
}

#![no_main]
use inkconvert_core::document::{PagedSource, RenderHint};
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    let limits = inkconvert_core::Limits { max_pages: 64, max_render_dimension: 2000, ..Default::default() };
    if let Ok(mut r) = inkconvert_core::xtc::XtcReader::new(std::io::Cursor::new(data.to_vec()), &limits) {
        let hint = RenderHint { max_width: 100, max_height: 100 };
        for i in 0..r.page_count().min(4) {
            let _ = r.render_page(i, hint);
        }
    }
});

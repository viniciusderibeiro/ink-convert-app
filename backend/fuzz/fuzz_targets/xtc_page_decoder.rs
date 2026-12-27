#![no_main]
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    let limits = inkconvert_core::Limits { max_render_dimension: 2000, ..Default::default() };
    let _ = inkconvert_core::xtc::page::decode(data, &limits);
});

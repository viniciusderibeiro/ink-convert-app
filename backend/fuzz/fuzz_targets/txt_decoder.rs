#![no_main]
use libfuzzer_sys::fuzz_target;

fuzz_target!(|data: &[u8]| {
    if let Ok((text, _)) = inkconvert_core::txt::decode(data) {
        let _ = inkconvert_core::txt::paragraphs(&text);
    }
});

//! Testes de `device_profile.rs`.

use super::*;
use serde_json::json;

fn rejected(change: impl FnOnce(&mut DeviceProfile)) -> String {
    let mut p = x4_classic();
    change(&mut p);
    p.validate().unwrap_err().to_string()
}

#[test]
fn rejects_invalid_profiles() {
    rejected(|p| p.id = " ".into());
    rejected(|p| p.width = 0);
    rejected(|p| p.ppi = 5000);
    rejected(|p| p.formats = vec![Format::Pdf]);
    x4_classic().validate().unwrap();
}

#[test]
fn extensions_cannot_leave_the_output_folder() {
    for bad in ["../x", "a/b", "", ".epub", "a..b", "a b"] {
        rejected(|p| {
            p.extensions.insert(Format::Epub, bad.into());
        });
    }
}

#[test]
fn recommended_options_are_checked() {
    assert!(rejected(|p| p.options = json!({ "text": { "fontsize": 9 } })).contains("fontsize"));
    rejected(|p| p.options = json!({ "depth": "colorido" }));
    rejected(|p| p.options = json!({ "target": "pdf" }));
    rejected(|p| p.options = json!([1]));
    assert_eq!(
        x4_classic().recommended_options().unwrap(),
        ConvertOptions::default()
    );
}

#[test]
fn format_not_allowed() {
    let mut p = x4_classic();
    p.formats = vec![Format::Pdf];
    p.default_format = Format::Pdf;
    assert_eq!(
        p.ensure_allows(Format::Xtc).unwrap_err().code(),
        "format_not_allowed"
    );
}

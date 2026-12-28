//! Testes de `device_catalog.rs`.

use super::*;
use crate::Format;
use crate::imaging::Depth;

#[test]
fn every_brand_file_is_registered_and_valid() {
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../../assets/devices");
    assert_eq!(std::fs::read_dir(dir).unwrap().count(), BRANDS.len());
    let mut ids = std::collections::HashSet::new();
    for json in BRANDS {
        for model in brand_models(json).unwrap() {
            let profile = parse_profile(&model).unwrap();
            assert!(ids.insert(profile.id.clone()), "repetido: {}", profile.id);
        }
    }
    assert!(ids.contains(crate::device_profile::DEFAULT_DEVICE));
}

/// Aparelhos muito diferentes do X4 entram só com dados, inclusive o que cada um tem de próprio.
#[test]
fn a_new_brand_needs_only_json() {
    let kobo = r#"{
        "common": {
            "ppi": 300, "formats": ["epub", "pdf", "txt"], "defaultFormat": "epub",
            "extensions": { "epub": "kepub.epub" },
            "options": { "depth": "gray8", "text": { "fontSize": 11 } }
        },
        "models": [
            { "id": "a", "name": "A", "width": 1072, "height": 1448 },
            { "id": "b", "name": "B", "width": 1264, "height": 1680, "options": { "text": { "marginMm": 5 } } }
        ]
    }"#;
    let models = brand_models(kobo).unwrap();
    let b = parse_profile(&models[1]).unwrap();
    assert_eq!((b.width, b.ppi), (1264, 300));
    assert_eq!(b.extension(Format::Epub), "kepub.epub");
    assert_eq!(b.extension(Format::Pdf), "pdf");
    let options = b.recommended_options().unwrap();
    assert_eq!(options.target, Format::Epub);
    assert_eq!(options.depth, Depth::Gray8);
    assert_eq!(
        (options.text.font_size, options.text.margin_mm),
        (11.0, 5.0)
    );
    assert!(
        options.text.hyphenate,
        "o que o aparelho não diz fica no padrão"
    );
}

#[test]
fn user_changes_only_what_is_written() {
    let (file, problems) = with_user_devices(
        r#"{"version":2,"profiles":[
            {"id":"xteink-x4-pro","width":528,"height":880},
            {"id":"meu","name":"Meu","width":600,"height":800,"ppi":167,"formats":["pdf"],"defaultFormat":"pdf"}
        ]}"#,
    )
    .unwrap();
    assert!(problems.is_empty(), "{problems:?}");
    let pro = file.find("xteink-x4-pro").unwrap();
    assert_eq!((pro.width, pro.height, pro.ppi), (528, 880, 217));
    assert!(file.find("meu").is_some());
    assert_eq!(file.profiles.len(), default_profiles().profiles.len() + 1);
}

#[test]
fn an_invalid_device_does_not_hide_the_others() {
    let (file, problems) = with_user_devices(
        r#"{"version":2,"profiles":[{"id":"xteink-x4-classic","width":0},{"id":"incompleto"}]}"#,
    )
    .unwrap();
    assert_eq!(problems.len(), 2);
    assert_eq!(file, default_profiles());
    assert!(with_user_devices("não é json").is_err());
}

#[test]
fn copies_written_by_older_versions_are_dropped() {
    let mut old = serde_json::to_value(default_profiles()).unwrap();
    old["version"] = 1.into();
    let migrated = migrate_user_file(&old.to_string()).unwrap();
    assert!(migrated.profiles.is_empty());
    old["profiles"][1]["width"] = 528.into();
    let migrated = migrate_user_file(&old.to_string()).unwrap();
    assert_eq!(migrated.profiles.len(), 1, "a mudança do usuário fica");
    assert!(migrate_user_file(r#"{"version":2,"profiles":[]}"#).is_none());
}

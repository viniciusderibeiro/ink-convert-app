//! Testes de `json_store.rs`.

use super::*;

fn store() -> (tempfile::TempDir, JsonStore) {
    let dir = tempfile::tempdir().unwrap();
    let s = JsonStore::new(dir.path().join("dados")).unwrap();
    (dir, s)
}

#[test]
fn missing_files_use_defaults() {
    let (_d, s) = store();
    assert_eq!(s.load_settings(), Settings::default());
    assert!(s.load::<HistoryFile>(HISTORY_FILE).entries.is_empty());
    assert_eq!(s.load_profiles(), default_profiles());
    assert!(!s.dir.join(PROFILES_FILE).exists());
}

#[test]
fn corrupt_file_is_quarantined() {
    let (_d, s) = store();
    std::fs::write(s.dir.join(SETTINGS_FILE), "{ quebrado").unwrap();
    assert_eq!(s.load_settings(), Settings::default());
    assert_eq!(
        std::fs::read_to_string(s.dir.join("settings.json.broken")).unwrap(),
        "{ quebrado"
    );
    std::fs::write(s.dir.join(SETTINGS_FILE), "42").unwrap();
    s.load_settings();
    assert!(s.dir.join("settings.json.2.broken").exists());
}

#[test]
fn save_is_atomic_and_round_trips() {
    let (_d, s) = store();
    // history_limit abaixo do mínimo → 50
    let st = Settings {
        theme: Theme::Dark,
        history_limit: 10,
        ..Default::default()
    };
    s.save_settings(&st).unwrap();
    let back = s.load_settings();
    assert_eq!(back.theme, Theme::Dark);
    assert_eq!(back.history_limit, HISTORY_MIN);
    assert!(!s.dir.join("settings.json.tmp").exists());
}

#[test]
fn migrates_v0() {
    let (_d, s) = store();
    std::fs::write(
        s.dir.join(SETTINGS_FILE),
        r#"{"theme":"light","historyMax":500}"#,
    )
    .unwrap();
    let st = s.load_settings();
    assert_eq!(st.schema_version, SCHEMA_VERSION);
    assert_eq!(st.history_limit, 500);
}

#[test]
fn v3_dark_default_becomes_the_paper_theme() {
    let (_d, s) = store();
    for (saved, expected) in [
        (r#"{"schemaVersion":3,"theme":"dark"}"#, Theme::Light),
        (r#"{"schemaVersion":3,"theme":"system"}"#, Theme::System),
        (r#"{"schemaVersion":4,"theme":"dark"}"#, Theme::Dark),
        // Opção que deixou de existir: é ignorada.
        (
            r#"{"schemaVersion":4,"theme":"dark","refreshEffect":true}"#,
            Theme::Dark,
        ),
    ] {
        std::fs::write(s.dir.join(SETTINGS_FILE), saved).unwrap();
        let st = s.load_settings();
        assert_eq!(st.theme, expected, "{saved}");
    }
}

#[test]
fn history_is_capped() {
    let (_d, s) = store();
    for i in 0..60 {
        let e = HistoryEntry {
            id: Uuid::from_u128(u128::from(i)),
            date: i,
            sources: vec![],
            outputs: vec![],
            target: Format::Xtc,
            profile_id: "x".into(),
            status: HistoryStatus::Success,
            error: None,
            pages: 1,
            warnings: vec![],
            elapsed_ms: 0,
        };
        s.append_history(e, 50).unwrap();
    }
    let h: HistoryFile = s.load(HISTORY_FILE);
    assert_eq!(h.entries.len(), 50);
    assert_eq!(h.entries[0].date, 59, "mais recente primeiro");
}

#[test]
fn v1_defaults_do_not_disable_the_new_engine() {
    let raw = serde_json::json!({
        "schemaVersion": 1,
        "options": { "target": "xtc", "image": { "cropMargins": false, "ditherStrength": 0.8, "contrast": 15 } }
    });
    let image = serde_json::from_value::<Settings>(migrate_settings(raw))
        .unwrap()
        .options
        .image;
    assert!(image.crop_margins && image.enhance);
    assert_eq!((image.contrast, image.dither_strength), (15, 1.0));

    // Na versão atual, desligar é uma escolha do usuário.
    let raw = serde_json::json!({
        "schemaVersion": 2,
        "options": { "image": { "cropMargins": false } }
    });
    let s: Settings = serde_json::from_value(migrate_settings(raw)).unwrap();
    assert!(!s.options.image.crop_margins);
}

#[test]
fn migrates_v2_text_options() {
    let raw = serde_json::json!({
        "schemaVersion": 2,
        "options": { "text": { "font": "serif", "justify": false, "fontSize": 11.0 } }
    });
    let s: Settings = serde_json::from_value(migrate_settings(raw)).unwrap();
    let text = s.options.text;
    assert_eq!(text.font, inkconvert_core::options::FontFamily::Serif);
    assert_eq!(text.align, inkconvert_core::options::TextAlign::Left);
    assert_eq!(text.font_size, 11.0);

    let raw = serde_json::json!({
        "schemaVersion": 2,
        "options": { "text": { "font": "monospace", "justify": true } }
    });
    let s: Settings = serde_json::from_value(migrate_settings(raw)).unwrap();
    assert_eq!(
        s.options.text.font,
        inkconvert_core::options::FontFamily::Monospace
    );
    assert_eq!(
        s.options.text.align,
        inkconvert_core::options::TextAlign::Original
    );
    assert_eq!(
        s.options.pdf_layout,
        inkconvert_core::options::PdfLayout::Reflow
    );
}

#[test]
fn simultaneous_updates_are_all_kept() {
    let (_d, s) = store();
    std::thread::scope(|scope| {
        for i in 0..8 {
            let s = &s;
            scope.spawn(move || {
                s.update(PRESETS_FILE, |f: &mut PresetFile| {
                    f.presets.push(Preset {
                        id: format!("p{i}"),
                        name: "x".into(),
                        profile_id: "x".into(),
                        options: ConvertOptions::default(),
                    });
                })
                .unwrap();
            });
        }
    });
    assert_eq!(s.load::<PresetFile>(PRESETS_FILE).presets.len(), 8);
}

#[test]
fn desktop_settings_are_still_readable() {
    let (_d, s) = store();
    std::fs::write(
        s.dir.join(SETTINGS_FILE),
        r#"{"schemaVersion":2,"theme":"light","outputDir":"C:/saida","conflict":"skip"}"#,
    )
    .unwrap();
    assert_eq!(s.load_settings().theme, Theme::Light);
}

#[test]
fn old_profile_copies_stop_hiding_new_devices() {
    let (_d, s) = store();
    let path = s.dir.join(PROFILES_FILE);
    // Como a versão anterior gravava: só o X4 Classic existia e o usuário criou outro.
    let mut old = serde_json::to_value(default_profiles()).unwrap();
    old["version"] = 1.into();
    old["profiles"][1]["id"] = "meu".into();
    std::fs::write(&path, old.to_string()).unwrap();
    let profiles = s.load_profiles();
    assert!(profiles.find("meu").is_some());
    for built_in in default_profiles().profiles {
        assert_eq!(profiles.find(&built_in.id), Some(&built_in));
    }
    let saved: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
    assert_eq!(saved["version"], 2);
    assert_eq!(saved["profiles"].as_array().unwrap().len(), 1);
}

#[test]
fn invalid_profiles_file_is_ignored_and_kept() {
    let (_d, s) = store();
    let path = s.dir.join(PROFILES_FILE);
    std::fs::write(&path, "{ quebrado").unwrap();
    assert_eq!(s.load_profiles(), default_profiles());
    assert_eq!(std::fs::read_to_string(&path).unwrap(), "{ quebrado");
}

#[test]
fn shortcuts_are_kept_within_limits() {
    let (_d, s) = store();
    let mut st = Settings::default();
    st.shortcuts.insert("palette".into(), "Ctrl+I".into());
    st.shortcuts.insert("addFiles".into(), String::new());
    s.save_settings(&st).unwrap();
    assert_eq!(s.load_settings().shortcuts, st.shortcuts);
    st.shortcuts.insert("x".repeat(500), "Ctrl+J".into());
    st.shortcuts
        .extend((0..200).map(|i| (format!("z{i}"), "Ctrl+J".into())));
    s.save_settings(&st).unwrap();
    let kept = s.load_settings().shortcuts;
    assert_eq!(kept.len(), MAX_SHORTCUTS);
    assert_eq!(kept["palette"], "Ctrl+I");
}

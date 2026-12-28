//! Catálogo de aparelhos: um JSON por marca em `assets/devices/` mais o arquivo do usuário.
//!
//! Aparelho novo é dado, não código: basta um modelo no JSON da marca. As peculiaridades que um
//! perfil pode declarar estão em [`DeviceProfile`]. Ver `docs/dispositivos.md`.

use serde::Deserialize;
use serde_json::Value;

use crate::device_profile::{DeviceProfile, ProfileFile};
use crate::error::{CoreError, Result};

/// Marca nova: acrescente o arquivo aqui (um teste confere se algum ficou de fora).
const BRANDS: &[&str] = &[include_str!("../../../../assets/devices/xteink.json")];

/// Versão do arquivo do usuário. Na 1, o servidor gravava nele uma cópia de todos os aparelhos.
pub const USER_FILE_VERSION: u32 = 2;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct BrandFile {
    /// Vale para todos os modelos, que podem substituir qualquer campo.
    #[serde(default = "empty_object")]
    common: Value,
    models: Vec<Value>,
}

fn empty_object() -> Value {
    Value::Object(Default::default())
}

/// Sobrepõe `patch` a `base`: objetos são combinados campo a campo; o resto é substituído.
pub(crate) fn merge(base: &mut Value, patch: &Value) {
    match (base, patch) {
        (Value::Object(base), Value::Object(patch)) => {
            for (name, value) in patch {
                merge(base.entry(name.clone()).or_insert(Value::Null), value);
            }
        }
        (base, patch) => *base = patch.clone(),
    }
}

fn invalid(e: impl std::fmt::Display) -> CoreError {
    CoreError::InvalidConfig(format!("perfis: {e}"))
}

fn brand_models(json: &str) -> Result<Vec<Value>> {
    let brand: BrandFile = serde_json::from_str(json).map_err(invalid)?;
    Ok(brand
        .models
        .iter()
        .map(|model| {
            let mut full = brand.common.clone();
            merge(&mut full, model);
            full
        })
        .collect())
}

fn parse_profile(value: &Value) -> Result<DeviceProfile> {
    let profile = DeviceProfile::deserialize(value).map_err(invalid)?;
    profile.validate()?;
    Ok(profile)
}

/// Aparelhos embutidos, na ordem dos arquivos. O teste garante que todos são válidos.
fn built_in() -> Vec<Value> {
    BRANDS
        .iter()
        .filter_map(|json| brand_models(json).ok())
        .flatten()
        .collect()
}

fn id(value: &Value) -> Option<&str> {
    value.get("id").and_then(Value::as_str)
}

fn collect(values: &[Value]) -> (Vec<DeviceProfile>, Vec<String>) {
    let mut profiles = Vec::with_capacity(values.len());
    let mut problems = Vec::new();
    for value in values {
        match parse_profile(value) {
            Ok(p) => profiles.push(p),
            Err(e) => problems.push(e.to_string()),
        }
    }
    (profiles, problems)
}

pub fn default_profiles() -> ProfileFile {
    ProfileFile {
        version: USER_FILE_VERSION,
        profiles: collect(&built_in()).0,
    }
}

/// Aparelhos embutidos com as mudanças do usuário: um `id` conhecido altera só os campos
/// informados; um novo acrescenta um aparelho. Um perfil inválido é deixado de lado (e descrito no
/// segundo valor) sem derrubar os outros.
pub fn with_user_devices(json: &str) -> Result<(ProfileFile, Vec<String>)> {
    let user: UserFile = serde_json::from_str(json).map_err(invalid)?;
    let mut all = built_in();
    let mut problems = Vec::new();
    for change in &user.profiles {
        let known = id(change).and_then(|wanted| all.iter().position(|p| id(p) == Some(wanted)));
        let Some(at) = known else {
            all.push(change.clone());
            continue;
        };
        let mut changed = all[at].clone();
        merge(&mut changed, change);
        match parse_profile(&changed) {
            Ok(_) => all[at] = changed,
            Err(e) => problems.push(e.to_string()),
        }
    }
    let (profiles, invalid) = collect(&all);
    problems.extend(invalid);
    let version = USER_FILE_VERSION;
    Ok((ProfileFile { version, profiles }, problems))
}

#[derive(Deserialize, serde::Serialize)]
pub struct UserFile {
    version: u32,
    profiles: Vec<Value>,
}

/// Tira de um arquivo da versão 1 as cópias dos aparelhos embutidos: elas esconderiam correções
/// futuras. O que o usuário mudou ou criou fica. `None`: não há o que migrar.
pub fn migrate_user_file(json: &str) -> Option<UserFile> {
    let mut file: UserFile = serde_json::from_str(json).ok()?;
    if file.version >= USER_FILE_VERSION {
        return None;
    }
    let base = default_profiles();
    file.profiles.retain(|value| {
        let same = parse_profile(value)
            .is_ok_and(|p| base.find(&p.id).is_some_and(|original| *original == p));
        !same
    });
    file.version = USER_FILE_VERSION;
    Some(file)
}

#[cfg(test)]
#[path = "device_catalog_test.rs"]
mod tests;

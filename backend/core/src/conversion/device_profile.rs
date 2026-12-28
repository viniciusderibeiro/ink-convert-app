//! Perfil de um aparelho: a tela, os formatos e as peculiaridades que a conversão respeita.
//!
//! O código nunca pergunta qual é o aparelho, só o que o perfil declara. Os perfis vêm do
//! [catálogo](crate::device_catalog).

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;

use crate::device_catalog::merge;
use crate::error::{CoreError, Result};
use crate::file_format::Format;
use crate::options::ConvertOptions;

/// Aparelho escolhido na primeira execução.
pub const DEFAULT_DEVICE: &str = "xteink-x4-classic";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceProfile {
    pub id: String,
    pub name: String,
    /// Largura da tela em pixels, na orientação retrato.
    pub width: u32,
    /// Altura da tela em pixels, na orientação retrato.
    pub height: u32,
    /// Densidade aproximada, usada para converter pontos tipográficos em pixels.
    pub ppi: u32,
    /// Formatos aceitos pelo aparelho.
    pub formats: Vec<Format>,
    pub default_format: Format,
    /// Extensão que o aparelho exige, quando não é a comum do formato (no Kobo, `kepub.epub`).
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub extensions: BTreeMap<Format, String>,
    /// Opções de conversão recomendadas, só as que diferem do padrão (mesmos nomes de
    /// [`ConvertOptions`]). O usuário pode mudá-las.
    #[serde(default, skip_serializing_if = "Value::is_null")]
    pub options: Value,
    /// Falso quando a resolução ainda não foi confirmada no aparelho.
    #[serde(default = "yes")]
    pub confirmed: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
}

fn yes() -> bool {
    true
}

/// Primeiro campo de `patch` que não existe em `base`: um nome digitado errado seria ignorado.
fn unknown_field(base: &Value, patch: &Value) -> Option<String> {
    let (base, patch) = (base.as_object()?, patch.as_object()?);
    patch.iter().find_map(|(name, value)| match base.get(name) {
        Some(inner) => unknown_field(inner, value),
        None => Some(name.clone()),
    })
}

impl DeviceProfile {
    pub fn allows(&self, format: Format) -> bool {
        self.formats.contains(&format)
    }

    pub fn ensure_allows(&self, format: Format) -> Result<()> {
        if self.allows(format) {
            Ok(())
        } else {
            Err(CoreError::FormatNotAllowed {
                format: format.label().into(),
                profile: self.name.clone(),
            })
        }
    }

    /// Extensão dos arquivos gerados para este aparelho.
    pub fn extension(&self, format: Format) -> &str {
        self.extensions
            .get(&format)
            .map_or(format.extension(), String::as_str)
    }

    /// Opções padrão com as recomendações do aparelho.
    pub fn recommended_options(&self) -> Result<ConvertOptions> {
        let bad = |m: String| CoreError::InvalidConfig(format!("perfil '{}': {m}", self.id));
        let defaults = ConvertOptions {
            target: self.default_format,
            ..Default::default()
        };
        if self.options.is_null() {
            return Ok(defaults);
        }
        if !self.options.is_object() {
            return Err(bad("'options' deve ser um objeto".into()));
        }
        let mut all = serde_json::to_value(defaults).map_err(|e| bad(e.to_string()))?;
        if self.options.get("target").is_some() {
            return Err(bad(
                "use 'defaultFormat' no lugar de 'options.target'".into()
            ));
        }
        if let Some(name) = unknown_field(&all, &self.options) {
            return Err(bad(format!("opção desconhecida: {name}")));
        }
        merge(&mut all, &self.options);
        serde_json::from_value(all).map_err(|e| bad(e.to_string()))
    }

    pub fn validate(&self) -> Result<()> {
        let bad = |m: &str| {
            Err(CoreError::InvalidConfig(format!(
                "perfil '{}': {m}",
                self.id
            )))
        };
        if self.id.trim().is_empty() {
            return bad("id vazio");
        }
        if !(16..=8000).contains(&self.width) || !(16..=8000).contains(&self.height) {
            return bad("resolução fora do intervalo 16–8000");
        }
        if !(50..=1200).contains(&self.ppi) {
            return bad("ppi fora do intervalo 50–1200");
        }
        if self.formats.is_empty() || !self.allows(self.default_format) {
            return bad("formato padrão não está entre os formatos aceitos");
        }
        // Faz parte do nome do arquivo gerado: só letras, números e pontos entre eles.
        let safe = |ext: &str| {
            ext.len() <= 20
                && ext
                    .split('.')
                    .all(|p| !p.is_empty() && p.bytes().all(|b| b.is_ascii_alphanumeric()))
        };
        if !self.extensions.values().all(|ext| safe(ext)) {
            return bad("extensão inválida");
        }
        self.recommended_options().map(drop)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileFile {
    pub version: u32,
    pub profiles: Vec<DeviceProfile>,
}

impl ProfileFile {
    pub fn find(&self, id: &str) -> Option<&DeviceProfile> {
        self.profiles.iter().find(|p| p.id == id)
    }
}

pub fn x4_classic() -> DeviceProfile {
    DeviceProfile {
        id: DEFAULT_DEVICE.into(),
        name: "Xteink X4 Classic".into(),
        width: 480,
        height: 800,
        ppi: 217,
        formats: Format::ALL.to_vec(),
        default_format: Format::Xtch,
        extensions: BTreeMap::new(),
        options: Value::Null,
        confirmed: true,
        notes: None,
    }
}

#[cfg(test)]
#[path = "device_profile_test.rs"]
mod tests;

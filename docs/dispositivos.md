# Aparelhos

O código não sabe qual é o aparelho: ele só segue o que o perfil declara. Por isso, incluir um aparelho é escrever dados.

## Incluir um aparelho no InkConvert

Cada marca tem um arquivo em `assets/devices/`. O que está em `common` vale para todos os modelos, e cada modelo pode
substituir qualquer campo:

```json
{
  "common": {
    "ppi": 300,
    "formats": ["epub", "pdf", "txt"],
    "defaultFormat": "epub",
    "extensions": { "epub": "kepub.epub" },
    "options": { "depth": "gray8", "text": { "fontSize": 11 } }
  },
  "models": [
    { "id": "marca-modelo-a", "name": "Marca Modelo A", "width": 1072, "height": 1448 },
    { "id": "marca-modelo-b", "name": "Marca Modelo B", "width": 1264, "height": 1680 }
  ]
}
```

Os valores acima são só um exemplo; confira os do aparelho antes de incluí-lo.

1. **Modelo novo de uma marca que já existe:** acrescente-o em `models`. Nada mais muda.
2. **Marca nova:** crie o arquivo e inclua-o na lista `BRANDS` de `backend/core/src/conversion/device_catalog.rs`. Um
   teste falha se o arquivo for esquecido ou tiver algum valor inválido.

| Campo | Significado |
| --- | --- |
| `id` | Identificador único. Não mude depois de publicado: preferências e presets o guardam |
| `name` | Nome mostrado na interface |
| `width`, `height` | Tela em pixels, em pé |
| `ppi` | Densidade da tela |
| `formats`, `defaultFormat` | Formatos que o aparelho abre e o escolhido por padrão |
| `extensions` | Opcional. Extensão exigida, quando não é a comum do formato |
| `options` | Opcional. Opções de conversão recomendadas, só as que diferem do padrão. Um nome errado é recusado |
| `confirmed` | Opcional. `false` mostra um aviso de que a tela não foi conferida |
| `notes` | Opcional. Observação para quem mantém o arquivo |

`extensions` muda só o nome do arquivo, não o conteúdo. Um formato que o InkConvert ainda não gera (AZW3, por exemplo)
precisa de um escritor novo em `backend/core/src/formats/`; depois, basta citá-lo em `formats`.

## Mudar ou incluir um aparelho só na sua instalação

Crie `profiles.json` no volume de dados. Um `id` conhecido altera só os campos informados; um `id` novo acrescenta um
aparelho, que precisa de todos os campos obrigatórios:

```json
{
  "version": 2,
  "profiles": [{ "id": "xteink-x4-pro", "width": 528, "height": 880 }]
}
```

Um aparelho inválido é deixado de lado, com um aviso no log, e os demais continuam funcionando.

## Ao trocar de aparelho na interface

Mudam só as opções que o aparelho antigo ou o novo recomendam; o resto fica como estava. **Redefinir** volta às
recomendações do aparelho padrão. Presets e preferências salvas são aplicados como foram gravados.

# Licenças de terceiros

O InkConvert é MIT. Dependências GPL, LGPL e AGPL são proibidas (verificado pelo
`cargo deny check licenses`, configuração em `backend/deny.toml`; vale para as crates — as imagens base contêm programas GPL do sistema). MuPDF (AGPL) não é usado.

## Podem ser usadas como hoje?

Sim. Conferido em 28/12/2026, nos textos das licenças publicados por cada projeto: todas permitem usar, modificar e
distribuir, inclusive com fins comerciais. Por isso, o InkConvert traz tudo pronto e ninguém precisa baixar nada à parte.
Em troca, as licenças pedem que os avisos de copyright acompanhem o programa:

| Onde | Avisos |
| --- | --- |
| Imagem `backend` | `/usr/share/licenses/inkconvert/` (bibliotecas Rust, fonte, InkConvert), `/opt/pdfium/licenses/` e `/usr/share/doc/` (Tesseract e Debian) |
| Imagem `frontend` | `/licenses.txt` e `/licenses-lexend.txt`, abertos também pelo navegador; o primeiro tem link em **Configurações** |

Os dois primeiros são gerados a cada build (`scripts/collect-licenses.sh` e `build.license` do Vite). O EPUBCheck é
baixado só para os testes e não acompanha o aplicativo.

**Antes de publicar as imagens prontas** (no Docker Hub, por exemplo): elas incluem programas GPL do Debian e do Alpine, e
quem as distribui também precisa oferecer o código-fonte deles. Distribuir só este repositório, como hoje, não traz essa
obrigação. Isto é uma verificação técnica, não um parecer jurídico.

## Componentes

| Componente | Uso | Licença |
| --- | --- | --- |
| PDFium (bblanchon/pdfium-binaries, build 8179) | Leitura e renderização de PDF, incluído na imagem | BSD-3-Clause / Apache-2.0 (licenças das bibliotecas internas em `/opt/pdfium/licenses`, na imagem) |
| pdfium-render | Ligação Rust com o PDFium | MIT / Apache-2.0 |
| typst, typst-pdf, typst-render, typst-layout | Paginação de texto | Apache-2.0 |
| typst-assets (Libertinus Serif, New Computer Modern, DejaVu Sans Mono) | Fontes embutidas | OFL-1.1 / GUST / Bitstream Vera |
| Atkinson Hyperlegible (Braille Institute) | Fonte sem serifa embutida | OFL-1.1 (`assets/fonts/atkinson-hyperlegible/OFL.txt`) |
| Tesseract OCR e dados `tessdata_fast` (por, eng) | OCR (pacotes do Debian, incluídos na imagem) | Apache-2.0 |
| Leptonica | Imagens do Tesseract, incluída na imagem | BSD-2-Clause |
| image, zip, quick-xml, sha2, rayon, serde, thiserror, tracing, encoding_rs, flate2, natord, tempfile | Núcleo | MIT e/ou Apache-2.0 (encoding_rs: + BSD-3) |
| axum, tokio, tokio-util, tokio-stream, futures-util, uuid, percent-encoding, base64 | Servidor | MIT e/ou Apache-2.0 |
| nginx | Entrega da interface | BSD-2-Clause |
| Debian, Alpine | Base das imagens | Várias; textos em `/usr/share/doc` e `/usr/share/licenses` das imagens |
| Vue, Pinia, vue-i18n, @tanstack/vue-virtual, Tailwind CSS | Interface | MIT |
| Lucide (@lucide/vue) | Ícones | ISC |
| Lexend | Fonte da interface | OFL-1.1 (`assets/fonts/lexend/OFL.txt`) |
| Playwright | Testes de ponta a ponta (não distribuído) | Apache-2.0 |
| EPUBCheck (W3C) | Validação nos testes (não distribuído) | BSD-3-Clause |

## Referências estudadas

- **xtctool** (GPL-3.0): apenas o README e a especificação pública dos formatos foram lidos;
  nenhum código foi copiado nem traduzido.
- **Filee** (MIT): referência de experiência (arrastar e soltar, lote, histórico em JSON).
- **Obsidian** (proprietário): apenas referência visual, até a versão 0.2.0; nenhum código, CSS, ícone ou marca foi
  usado.

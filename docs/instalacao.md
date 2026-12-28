# Instalar e atualizar

[← Voltar ao README](../README.md)

## Instalar

O único requisito é o Docker com o Compose 2.24 ou mais recente: [Docker Desktop](https://docs.docker.com/get-started/get-docker/)
no Windows, ou Docker Engine no Linux. PDFium, Tesseract (OCR) e as demais ferramentas já vêm nos contêineres.

Na pasta do projeto:

```bash
docker compose up -d --build
```

Abra **http://localhost:8480**. A primeira montagem baixa as imagens e compila o servidor, o que leva vários minutos.

## Parar e iniciar

| Comando                  | Efeito                                                                        |
| ------------------------ | ----------------------------------------------------------------------------- |
| `docker compose down`    | Para o aplicativo; preferências, presets, histórico e resultados são mantidos |
| `docker compose up -d`   | Inicia de novo, sem recompilar                                                |
| `docker compose logs -f` | Mostra os registros do servidor                                               |
| `docker compose down -v` | Para e **apaga todos os dados** do aplicativo                                 |

## Atualizar

Baixe a versão nova do código com `git pull` e execute `docker compose up -d --build`. Os dados são
mantidos. A versão em uso aparece em **Configurações → Sobre**.

## Ajustar

Copie `.env.example` para `.env`, altere o que precisar e execute `docker compose up -d`.

| Variável                               | Padrão                      | Para que serve                                                  |
| -------------------------------------- | --------------------------- | --------------------------------------------------------------- |
| `INKCONVERT_PORT`                      | `8480`                      | Porta no navegador, se a 8480 já estiver em uso                 |
| `INKCONVERT_RETENTION_HOURS`           | `24`                        | Horas até apagar do servidor os arquivos enviados e convertidos |
| `INKCONVERT_CPUS`, `INKCONVERT_MEMORY` | `4`, `4g`                   | Limites do contêiner que converte                               |
| `INKCONVERT_ALLOWED_HOSTS`             | `localhost,127.0.0.1,[::1]` | Nomes pelos quais o aplicativo aceita ser acessado              |

O aplicativo atende só o próprio computador. Ele não tem login: não o exponha à rede ou à internet.

## Vinha do eReader Convert?

O InkConvert é o mesmo aplicativo com outro nome. O Docker guarda os dados por nome de projeto, então copie os antigos
uma vez, na pasta do projeto:

```bash
docker compose -p ereader-convert down
docker compose create --build
docker run --rm -u 0 -v ereader-convert_data:/old:ro -v inkconvert_data:/data inkconvert-backend:0.2.0 cp -a /old/. /data/
docker compose up -d
```

Os dados antigos continuam no volume `ereader-convert_data`. Se você tem um arquivo `.env`, troque o prefixo `ERC_` por
`INKCONVERT_`.

## Vinha do aplicativo desktop?

A versão instalável para Windows e Linux foi descontinuada. Você pode desinstalá-la normalmente; os arquivos já
convertidos não são afetados. Preferências, presets e histórico antigos não são importados.

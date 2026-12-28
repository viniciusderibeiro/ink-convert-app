# Idiomas da interface

Hoje a interface está só em português do Brasil. Incluir inglês, russo, japonês, espanhol ou outro idioma é escrever um
arquivo de textos; nenhum componente muda.

## Incluir um idioma

1. Copie `frontend/src/i18n/locales/pt-BR.ts` para `<código>.ts` na mesma pasta (`en.ts`, `ru.ts`, `ja.ts`, `es.ts`) e
   traduza os valores. As chaves e o que está entre chaves (`{n}`, `{name}`) ficam iguais. Declare o tipo, para que um
   texto esquecido seja apontado por `npm run typecheck`:

   ```ts
   import type { MessageSchema } from './index'

   const messages: MessageSchema = { /* … */ }
   export default messages
   ```

2. Registre-o em `frontend/src/i18n/locales/index.ts`, com o nome no próprio idioma:

   ```ts
   ru: { name: 'Русский', load: async () => (await import('./ru')).default },
   ```

Com dois ou mais idiomas, o seletor **Idioma** aparece em **Configurações > Aparência**. A escolha fica nas preferências,
e cada idioma só é baixado por quem o usa.

## O que se ajusta sozinho

- **Plurais:** separe as formas com `|`, na ordem do idioma. Inglês e espanhol: `{n} page | {n} pages`. Russo:
  `{n} страница | {n} страницы | {n} страниц`. Japonês: uma forma só.
- **Datas, números e tamanhos** seguem o idioma escolhido.
- **Erros e avisos do servidor** são traduzidos pelo código (`errors` e `warnings`). O detalhe técnico, escrito em
  português pelo servidor, só aparece em português.
- **Letras:** a Lexend cobre o alfabeto latino. Cirílico, japonês e outros usam a fonte do sistema.
- **Atalhos** usam a posição da tecla em teclados que não são latinos.

## O que não depende do idioma da interface

O idioma do livro é outro assunto. O OCR reconhece português e inglês; outro idioma precisa do pacote do Tesseract
(`tesseract-ocr-rus`, por exemplo) no `backend/Dockerfile` e do código em `ocr.languages`. As fontes embutidas na
conversão não têm caracteres japoneses, chineses nem coreanos.

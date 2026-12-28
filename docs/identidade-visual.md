# Identidade visual

[← Voltar ao README](../README.md)

A interface imita uma tela e-ink: papel branco, tinta preta e dois cinzas, sem cor, sombra ou degradê.
Os valores ficam em `frontend/src/style.css`.

## Cores

| Variável | Valor | Uso |
| --- | --- | --- |
| `--color-dark` | `#000000` | Texto, bordas, item ativo e botão principal |
| `--color-gray` | `#555555` | Texto secundário, seletores e linha escolhida |
| `--color-surface` | `#AAAAAA` | Divisórias finas, textos de exemplo e controles desativados |
| `--color-light` | `#FFFFFF` | Papel |

Os componentes usam nomes pela função: `paper`, `ink`, `soft`, `fill`, `fill-ink` e `mist`. O tema escuro é a mesma tela
invertida: `paper` e `ink` trocam de lugar. `#AAAAAA` sobre branco não tem contraste para leitura; não o use em textos
que precisam ser lidos.

Sem cor, um estado se distingue por **ícone, texto, preenchimento ou borda**. Erros e avisos usam a classe `notice`.

## Medidas

Os tamanhos e os espaços seguem os tokens do Figma. As cores do arquivo do Figma não são usadas.

| Grupo | Valores (px) | Como usar |
| --- | --- | --- |
| Espaço (`space-*`) | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 | Classes do Tailwind, em que 1 = 4 px (`p-4` = 16 px) |
| Texto (`text-*`) | 12, 14, 16, 20 | `text-xs` para apoio, `text-sm` padrão, `section-title` (16) e `title` (20) |

Botões, campos e seletores têm 40 px de altura; ações dentro de listas, 32 px. Ícones: 24 px no menu e nas linhas da fila,
20 px em botões e 16 px junto de textos.

A fonte é a [Lexend](https://www.lexend.com), incluída no projeto.

## Componentes

| Componente | Onde está |
| --- | --- |
| Header | `ViewHeader.vue` |
| Sidebar | `AppSidebar.vue` |
| Main Content, Section, Divider | Telas em `views/`; títulos com `title` e `section-title`, divisórias com `border-mist` |
| Divisória ajustável | `PaneSplitter.vue` (arraste ou use `↑` `↓`) |
| Quadros da prévia | `PreviewPane.vue` (no formato da tela do aparelho, ajustados à altura disponível; o zoom amplia só a imagem) |
| Pagination | `PageNavigator.vue` |
| Button, Icon Button | Classes `btn`, `btn-primary`, `btn-ghost`, `icon-btn` e `icon-btn-bare` |
| Button Group, Theme Switcher | `fields/SegmentedField.vue` |
| Dropdown | `fields/SelectField.vue` (lista própria, porque o navegador não permite pôr borda na do `<select>`) |
| Interruptor e controle deslizante | `fields/ToggleField.vue` e `fields/RangeField.vue` |
| Notification | `ToastMessage.vue` |
| Modal / Dialog | `ConfirmDialog.vue` e `CommandPalette.vue` |
| Tooltip | Atributo `title` do navegador |
| Spinner | `StateMessage.vue` e classe `spin` |
| Progress bar | `ProgressBar.vue` |

Não foram criados por não terem uso hoje: Breadcrumb, Tabs e Anchor Navigation (são três telas, sem subníveis),
Language Switcher (só há textos em português), Skeleton e Step Progress (cobertos pelo spinner e pela barra de progresso,
que já mostra a etapa).

## Movimento

Não há animações nem transições entre telas ou páginas. Só o spinner se move, enquanto algo carrega.

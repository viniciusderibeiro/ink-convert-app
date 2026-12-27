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

A fonte é a [Lexend](https://www.lexend.com), incluída no projeto.

## Componentes

| Componente | Onde está |
| --- | --- |
| Header | `ViewHeader.vue` |
| Sidebar | `AppSidebar.vue` |
| Main Content, Section, Divider | Telas em `views/`; títulos com `title` e `section-title`, divisórias com `border-mist` |
| Divisória ajustável | `PaneSplitter.vue` (arraste ou use `↑` `↓`) |
| Pagination | `PageNavigator.vue` |
| Button, Icon Button | Classes `btn`, `btn-primary`, `btn-ghost`, `icon-btn` e `icon-btn-bare` |
| Button Group, Theme Switcher | `fields/SegmentedField.vue` |
| Dropdown | `fields/SelectField.vue` |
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

- `EinkRefresh.vue` inverte as cores por 420 ms ao trocar de tela ou de página da prévia. Mudar uma opção não pisca.
- Há no máximo uma piscada a cada 600 ms (`utils/refreshLimit.ts`), abaixo do limite de três por segundo da
  [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).
- Desliga em **Configurações → Efeito de tela e-ink** e quando o sistema pede menos movimento.
- Não há transições suaves, e o spinner gira em passos, como em uma tela com poucos quadros por segundo.

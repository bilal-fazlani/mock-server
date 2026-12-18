# Dashboard design system

The dashboard (`src/app`) is styled as a card catalog: every page is an index card on a desk, filed behind manila divider tabs, headed by a red rule and ruled in pale blue. It is the product's counterpart to the guide's `docs/site/DESIGN.md`. Read this file before you change how any part of the dashboard looks.

## Where the design is

`docs/design-system/` is the reference. It is final: build to it and do not reopen its decisions.

| Path | Read it for |
|---|---|
| `docs/design-system/README.md` | The rules: marks, words, colour, state colours, dark theme, type, shape, states, motion, icons. |
| `docs/design-system/tokens.json` | The values. **The source of truth.** |
| `docs/design-system/what-changes.md` | How the dashboard before the restyle maps onto the system. |
| `docs/design-system/components/<Name>/README.md` | How one component is used. |
| `docs/design-system/components/<Name>/preview.html` | The component drawn. `Screen…` and `Phone…` are whole pages. |
| `docs/design-system/index.html` | Every preview, in both themes. |

The app never reads `docs/` at runtime: `docs/` is outside the Docker build context. Values are copied into `src/app/globals.css` and the fonts into `src/app/fonts/`.

## Tokens

Each token in `tokens.json` is a CSS variable of the same name in `src/app/globals.css`: light values on `:root`, dark values on `.dark`. `tests/ui/design-tokens.test.ts` fails when the copy and `tokens.json` disagree, so change a value in `tokens.json` first, then here.

The previews switch themes with `data-theme="dark"` on the root element; the app switches with next-themes' `dark` class. `.dark` in `globals.css` is the previews' `[data-theme="dark"]`. The tab colours (`manila`, `tab-tip`, `tab-warn`, `tab-info`, `tab-ink`) have one value in both themes.

`@theme` in `globals.css` turns the tokens into Tailwind utilities. Write these, never a value:

| Token kind | Utilities |
|---|---|
| Colours | `bg-desk`, `bg-card`, `bg-chip`, `text-ink`, `text-ink-muted`, `border-edge`, `border-rule`, `text-red`, `text-link`, `bg-manila`, `bg-tab-tip`, `bg-tab-warn`, `bg-tab-info`, `text-tab-ink`, `bg-scrim` |
| Spacing and sizes | `p-space-4`, `gap-space-3`, `h-line`, `h-control`, `h-control-small`, `size-icon`, `size-icon-small`, `max-w-page` |
| Radius | `rounded-card`, `rounded-t-tab` |
| Type | `text-page-title`, `text-section`, `text-block-title`, `text-wordmark`, `text-button`, `text-button-small`, `text-label`, `text-tag`, `text-code`, `text-stamp` with `font-mono`; `text-body`, `text-ui`, `text-small` with `font-sans` |

Each type utility sets size, line height, weight and, for the mono headings and the stamp, tracking. Tailwind's own shadow scale is removed, so `shadow-sm` and its kin draw nothing. `cn` in `src/lib/utils.ts` knows these names, so `cn("text-button", "text-ink")` keeps both; a new type, spacing or radius token goes into its list too.

`ruled-lines` draws the `rule` lines at the `line` pitch, for a multi-line field, a loading block or an empty card. `code-scroll` keeps a sideways-scrolling block's scrollbar visible. `animate-breathe` is the slow wait of a loading block; pair it with `motion-reduce:animate-none`.

`highlight()` in `(ui)/highlight.ts` colours code with token variables, not a palette, so its markup serves both themes: JSON keys `link`, numbers `red`, comments `ink-muted`, the rest `ink`, and `{{…}}` placeholders on `manila`.

### Legacy aliases

The variables the dashboard used before the restyle (`--background`, `--surface`, `--border`, `--text-*`, `--accent*`, `--success*`, `--warning-*`, `--info`, `--schema-fg`, `--radius-s`, `--radius-m`) and shadcn's (`--primary`, `--muted`, `--destructive`, …) now point at the tokens, as `what-changes.md` maps them, so markup not yet restyled takes the palette. In the dark theme the state aliases put the state colour on `chip` rather than `tab-ink` on the state colour, because old markup uses them as bare text on a card; `--destructive`, mostly error text, is `ink` in light and `tab-warn` in dark for the same reason. Do not use an alias in new or restyled markup; remove the ones a file uses when you restyle it. They are deleted once nothing uses them.

## Fonts

IBM Plex Sans (400, 600) and IBM Plex Mono (400, 500, 600), no italics, load in `src/app/layout.tsx` through `next/font/local` from `src/app/fonts/`. `--font-sans` and `--font-mono` put the loaded face first and the fallbacks from `tokens.json` after it. Mono is the frame (titles, tabs, labels, buttons, tags, code, data); sans is what the user reads.

## Base styles

`globals.css` styles bare elements, so markup inherits the system before it is restyled: the `desk` page, `body` type in sans and `ink`, `h1`/`h2`/`h3` as `page-title`/`section`/`block-title` in mono, links in `link` (underlined inside sentences, thicker on hover), the 2px `link` focus outline offset 2px on every focusable element, 150ms colour and outline transitions, and nothing moving under `prefers-reduced-motion`.

## Primitives

Primitives (Button, Field, Tag, Tab, Dialog, …) live in `src/app/components/ui/`, restyled in place where a file exists. Composed pieces (`AppBar`, `Page`, `EndpointBlock`, `ScenarioPicker`) live in `src/app/components/`. Screens stay under `src/app/(ui)/`. The reference's `ms-` class names are not used in the app; components use Tailwind utilities on tokens.

| Primitive | File | Reference |
|---|---|---|
| Button (primary, default, ghost; sizes `default`, `sm`, `icon`, `icon-sm`), `ButtonDot` | `ui/button.tsx` | `Button` |
| Field (label, hint, error), `FieldLabel`, `FieldHint`, `FieldError` | `ui/field.tsx` | `Field` |
| Input (`mono` for identifiers and code) | `ui/input.tsx` | `Field` |
| Textarea, ruled at the `line` pitch (`mono`) | `ui/textarea.tsx` | `Field` |
| Label, and `OptionLabel` beside a checkbox, radio or switch | `ui/label.tsx` | `Field`, `SelectionControls` |
| Search, with its shortcut hint and clear button | `ui/search.tsx`, `components/SearchClearButton.tsx` | `Search` |
| Select (trigger and list) | `ui/select.tsx` | `Select` |
| Dropdown menu | `ui/dropdown-menu.tsx` | `Select` (menu) |
| The list a select and a menu share | `ui/menu-list.ts` | `Select` |
| Segmented | `ui/segmented.tsx` | `Segmented` |
| Tabs | `ui/tabs.tsx` | `Tabs` |
| Checkbox | `ui/checkbox.tsx` | `SelectionControls` |
| Radio group | `ui/radio-group.tsx` | `SelectionControls` |
| Switch | `ui/switch.tsx` | `SelectionControls` |
| Tag (`neutral`, `ok`, `pick`, `alert`, `info`, `outline`; `problem` adds the alert icon), `Count` | `ui/tag.tsx` | `Tag` |
| Status tag (2xx ok, 3xx pick, 4xx and 5xx alert), method tag, `schema verified` tag | `components/StatusPill.tsx`, `components/MethodBadge.tsx`, `components/SchemaBadge.tsx` | `Tag` |
| Stamp (red, blue) | `ui/stamp.tsx` | `Stamp` |
| Tab (`manila`, `tip`, `warn`, `info`; size `page`) | `ui/tab.tsx` | `Tab` |
| Note (`note`, `saved`, `tip`, `warning`, `info`; optional title and action), `InlineAlert` | `ui/note.tsx` | `Note` |
| Alert, a `warning` Note with `role="alert"` until its screen picks Note or inline alert | `components/Alert.tsx` | `Note` |
| Divider (name, meta) | `ui/divider.tsx` | `Divider` |
| Table (`TableRow link`, `TableCell mono` and `empty`, `TableDivider`, `TableEnd`) | `ui/table.tsx` | `Table` |
| KeyValue, `KeyValueRow` (label, icon, `mono`) | `ui/key-value.tsx` | `KeyValue` |
| EmptyState (title, sentence, action) | `ui/empty-state.tsx` | `EmptyState` |
| Card (optional `tab`), `CardTitle` on the red rule, `CardBody`, `CardHole` | `ui/card.tsx` | `Card` |
| Pair (place, then name) | `ui/pair.tsx` | `ValidationIssues` (the Pair) |
| CodeBlock (`code`, `html` from `highlight()`, optional `fileName` with copy), `CodeBlockLoading` | `ui/code-block.tsx`, `(ui)/highlight.ts` | `CodeBlock` |
| Dialog (`tab` `scenario`, `profile` or `warning`; `title`; `size` `code` for 800px), `DialogBody`, `DialogFooter` | `ui/dialog.tsx` | `Dialog` |
| Hover card | `ui/hover-card.tsx` | `HoverCard` |

The tickets that build each primitive add its row.

## Rules a change must keep

- **No colour value in a component.** Every colour is a token utility. A new need gets a token in `tokens.json` first.
- **No dark override.** No `dark:` colour utility in a component; the tokens switch with the theme.
- **No shadows, gradients or blur.** `edge` outlines do the separating.
- **Nothing pill-shaped.** Corners are `rounded-card`, a tab's top `rounded-t-tab`. The only circles are a radio, a punched hole and a state dot.
- **One primary button** per page card or dialog.
- **Sentence case** everywhere; buttons verb first and naming the act. Only a stamp is uppercase, and its style does that.
- **State is never colour alone.** A coloured tag, tab, note or pick carries a word, a number or an icon.
- **`red` is never an error.** It is the header rule, stamps and numbers in code; never a fill or a button.
- **Icons from `lucide-react`,** with the fixed meanings in the README. Icon-only buttons have an `aria-label`.
- **Keep the focus ring.** Never remove the `link` outline.

## Checking a change against a preview

1. Run the app from your checkout. From a worktree, follow "Browser preview from a feature worktree runs the wrong code" in `AGENTS.md`.
2. Open the component's `docs/design-system/components/<Name>/preview.html` beside the page, then add `?theme=dark` to it and switch the app's theme.
3. Compare colours, type, spacing, outlines and corners in both themes, reading values from the browser's inspector rather than by eye. Where they differ, the preview is right.

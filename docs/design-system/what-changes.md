# What changes in the dashboard

How the dashboard as it is today maps onto this system. Use it when restyling `src/app`.

## Tokens

| Today (`globals.css`) | Becomes |
|---|---|
| `--background` | `desk` |
| `--surface`, `--card`, `--popover` | `card` |
| `--border`, `--input` | `edge` for outlines, `rule` for row separators |
| `--text-primary`, `--foreground` | `ink` |
| `--text-secondary`, `--text-muted` | `ink-muted` |
| `--accent`, `--ring` | `link` for the focus ring; `ink` elsewhere |
| `--accent-tint`, `--accent-subtle`, `--muted` | `chip` |
| `--primary`, `--primary-hover` | `ink`, `ink-muted` |
| `--success`, `--success-tint` | `tab-tip` fill with `tab-ink` text |
| `--warning-bg`, `--warning-border`, `--warning-text` | `manila` for a changed pick; `tab-warn` for a warning |
| `--destructive`, `#d92d20` literals | `tab-warn` for status and alerts; no colour on delete actions |
| `--info`, `--schema-fg` | `tab-info` fill with `tab-ink` text |
| `--radius-s`, `--radius-m`, `rounded-full` | `radius-card` |
| `--shadow-card`, every `shadow-*` | removed |
| Geist, Geist Mono | IBM Plex Sans, IBM Plex Mono |

## Components

| Today | Becomes |
|---|---|
| Header with "Mock Server" in bold sans | App bar with the mark, `mock-server/` and the red rule on the current page |
| Environment name as an amber pill | A manila tab standing on the app bar's edge |
| `h1` on the desk, cards with shadows under it | One Page card: tab, title on the red rule, content on the card |
| `StickyPageHeader` with blur and a drop shadow | The page head, sticky, solid `card`, red rule |
| A white card per endpoint | Endpoint blocks on the page card, separated by `rule`, under a system Divider |
| System `h2` | Divider with the system's name on a tab |
| Single / Sequence toggle | Tabs |
| Skip them / Overwrite them toggle | Segmented |
| Scenario chips: green, amber, red tints with coloured outlines | Scenario picker: `tab-tip`, `manila`, `tab-warn` fills with `tab-ink` text; red `live` stamp on a picked Passthrough |
| `StatusPill`, coloured status numbers | Tag with the code |
| `MethodBadge`, `SchemaBadge`, env status pills, New / Updated markers | Tag |
| "✓ Default" in green | Blue `default` stamp |
| `global` pill | Blue `global` stamp |
| Amber and red alert boxes, green save flash | Note with a `warning` or `saved` tab; inline alert for one field or choice |
| Red edge on a failed log row, red outcome text | Alert tag with the alert icon in the outcome column |
| Day row in the log table | Divider row with the date on a tab |
| Uppercase tracked column headers | `label` type, sentence case |
| Header name / value pills | Key-value rows |
| Shiki `github` themes on a bordered box | Code block on ruled lines; keys `link`, numbers `red`, placeholders `manila` |
| Shimmer skeleton | A ruled block not yet typed on |
| Red delete button, red confirm box | Plain icon button; Dialog with a `warning` tab and a primary button that names the act |
| Dialog and hover card with large soft shadows | `card` with an `edge` outline; `scrim` behind a dialog |
| Selected system card with a dark border | Row with the red rule |
| Environment: a boxed table per category under an `h2` | One page card; a Divider and a Table per category; status as a Tag |
| Red problem text under an environment variable | One line with the alert icon |
| Global mocks: a card per endpoint, Save under the form | Endpoint blocks under system Dividers; Save in the page head |
| `ADMIN` in accent colour on a log row | Outline Tag `admin`; the action in plain words |
| Profile changes: tinted read-only chips, struck-through before | Change list: small read-only chips, before crossed out in `ink-muted`, after in its state colour |
| Validation icon on a log row (green tick, red cross, amber triangle) | A Tag with an icon and a word: neutral `schema ok` when it matches, alert when it failed, `manila` when it drifted |
| Issue path and captured key as rounded pills | Pair: place on `chip`, name in mono 600, square corners |
| Stale chip: disabled and struck through | Dashed chip with the slug crossed out, a `stale` Tag on the endpoint and in the list |
| "Resolve the stale selection(s)…" alert beside Save | `warning` Note under the page head that names the endpoints; Save dashed while it applies |
| Tables that scroll sideways on a phone (`min-w-[860px]`) | Tables restack into a few lines per row |
| Sticky header on a phone | Head scrolls away; a page that saves docks its actions to the bottom edge |

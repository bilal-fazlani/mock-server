# Dashboard design system

The design for the Mock Server dashboard (`src/app`): the guide's card catalog brand, extended to the product. It is the reference for restyling the app. The app does not use these files at runtime.

## What is here

| Path | What it is |
|---|---|
| `README.md` | The rules: marks, colour, type, layout, states, motion, icons. |
| `what-changes.md` | How today's app maps onto the system, token by token and component by component. |
| `tokens.json` | The tokens: colours for both themes, type styles, spacing, radius, sizes. The source of truth. |
| `tokens.css` | The same tokens as CSS variables, compiled from `tokens.json`. |
| `components/bundle.css` | Reference CSS for every component (`ms-` classes). |
| `components/<Name>/README.md` | How to use the component. |
| `components/<Name>/preview.html` | The component drawn with the tokens and the bundle. Names starting `Screen` and `Phone` are whole pages. |
| `fonts/` | IBM Plex Mono and IBM Plex Sans (SIL Open Font License 1.1), for the previews. |
| `index.html` | A page to browse the previews in both themes. |

## How to look at it

Open `index.html` in a browser. Pick a component on the left and a theme at the top right. A preview opened on its own takes `?theme=dark`.

In the previews the dark theme is `data-theme="dark"` on the root element. The app switches themes with the `dark` class, so map one to the other when the tokens move into `src/app/globals.css`.

Icons in the previews are Lucide, inlined. The app uses `lucide-react`.

## The rules

The Mock Server dashboard looks like the guide: a library card catalog. The product calls its folder of mocks a catalog, so every page is an index card, typed in a typewriter face, ruled in pale blue, headed by a red rule and filed behind manila divider tabs. The dark theme is the same card as microfiche. The guide defines the brand in `docs/site/DESIGN.md`; this system carries it into the product and adds only what a working tool needs: controls, states, overlays and dense data.

## The four marks

Every page of the product carries the card, the red rule and ruled lines; the tab appears where things are filed in groups.

- **The index card.** Content sits on `card`, outlined 1px in `edge`, on `desk`. No shadows, no gradients, no textures, no blur. There is no shadow token.
- **The divider tab.** A `manila` tab on a card's top-left corner, or on an `edge` line, names what is filed under it: a system, a category, a day, a kind of note. It never names the page (the title does) and it is never a control. The corner under a tab is square.
- **The red header rule.** A 2px `red` line under the page title, under the title of a dialog or a named code block, and under the current item of a navigation. Section headings and endpoint titles never get it.
- **Ruled lines.** 1px `rule` lines separate rows and run under every line of code at the `line` pitch.

## The page

- One page is one card. `components/Page` is the model: the title on the red rule with the page's actions, then content lying directly on the card.
- File rows behind a Divider when they belong to a system, a category or a day. Use a `section` heading for everything else.
- Do not box things to group them. The only boxes on the page card are fields, scenario choices, code blocks and notes.
- One primary button per page card or dialog.

## Words

- The wordmark is `mock-server/`: lowercase, trailing slash, mono 600. In running text write Mock Server.
- Sentence case everywhere: titles, buttons, column headers, field labels ("Profile ID", "Last used", "Save profile"). Only a stamp is uppercase, and the stylesheet does that.
- Tabs that state a kind are one lowercase word: `note`, `saved`, `warning`, `info`. Tabs that name a thing use its name as written: `Hello System`, `2026-12-18`.
- Use the product's terms and no synonyms: catalog, system, endpoint, scenario, fixture, resolver, profile, passthrough, sequence.
- Buttons are verb first and name the act: "Create new profile", "Delete the log". Never "OK", "Yes" or "Submit".
- Messages are one or two plain sentences: what happened, then what to do. "Set `HELLO_SYSTEM_BASE_URL` to forward passthrough and unmatched requests. Until then they fail."
- No exclamation marks, no emoji, no jokes in the product. The card metaphor is played on in one place only: an empty list is "not filed yet".
- Numbers, IDs, paths, timestamps and code are mono. Names and sentences are sans.

## Colour

- The page is `desk`, surfaces are `card`, text is `ink`, secondary text is `ink-muted`, quiet fills are `chip`.
- `red` is the header rule, stamps and numbers in code. It is never a fill, never a button, and never means error, warning or delete.
- `link` is for links, JSON keys, the blue stamp and the focus ring. Underline links in sentences.
- `manila` is the divider tab, and a scenario pick that differs from the default.
- Never write a colour value in a component. Every colour is a token; a new need gets a new token here first.

### Four state colours

State is shown with the four tab colours as fills, with `tab-ink` text, and always with a word, number or icon beside the colour.

| Colour | Means | Where |
|---|---|---|
| `tab-tip` | ok, as shipped | 2xx, `set`, `new`, `saved`, a default scenario pick, a switch that is on |
| `manila` | changed | 3xx, a non-default scenario pick, schema `drift` |
| `tab-warn` | alert | 4xx and 5xx, `unset`, `invalid`, `stale`, `no match`, `request invalid`, a passthrough pick, `warning` |
| `tab-info` | info | `schema verified`, `updated`, `next`, `info` |

- `tab-tip` and `tab-warn` are close in lightness, so they are never told apart by colour alone. A status always shows its code, a state its word, a problem the alert icon.
- Destructive actions are not coloured. They are plain buttons that open a confirm dialog with a `warning` tab.
- Errors in a form thicken the field's outline and say what is wrong in a sentence.

### Dark theme: microfiche

- Tabs, state fills and their text never invert: `manila`, `tab-tip`, `tab-warn`, `tab-info` and `tab-ink` have one value in both themes. `red` only brightens.
- Cards are film grey on a darker `desk`. `edge` drops to slate so outlines do not shout; ruled lines dim.
- Build once with tokens. Never write a dark override in a component.

## Type

- Two families. `mono` (IBM Plex Mono) is the frame: titles, tabs, labels, buttons, tags, code and data. `sans` (IBM Plex Sans) is what the user reads: names, descriptions, messages, cell text.
- The page title is `page-title`; a section is `section`; a block's title is `block-title`. Mono headings keep their negative tracking; nothing else is tracked except the stamp.
- Running text is left alone: no colour, no mono, no letter-spacing.
- Code is `code` type, and its line height is the `line` token so it lies on the ruled lines.
- Weights: mono 400, 500, 600; sans 400 and 600. No italics.

## Shape and layout

- Corners are small: `radius-card` on everything, `radius-tab` on the top of a tab. Nothing is a pill. The only circles are a radio, a punched hole and a state dot.
- Borders do all the separating. `edge` outlines things you can act on or that hold content; `rule` separates rows.
- Space with the tokens: `space-2` between a control and its icon, `space-3` between blocks, `space-4` inside cards, `space-6` between sections, `line` wherever rows are ruled.
- Controls are `control` high in page heads, dialogs and forms, and `control-small` inside rows.
- Stamps are tilted. Nothing else is rotated.
- The page card fills the window up to `page`. As it widens, what is only read goes into columns: an endpoint's scenarios side by side from 640px each, the environment's tables from 860px, a log entry's facts beside its bodies. What is picked stays in one: endpoint blocks are stacked, one to a row, however wide the card. Form fields stop at 1280px.
- Below 720px the same markup restacks. Grids become one column. The app bar becomes two lines and its links scroll sideways. The page head stops sticking, and a page that saves docks its actions to the bottom of the screen. Tables restack into a few lines per row. Controls grow to 44px, small ones to 36px. Nothing is hidden behind a menu and nothing changes colour. The Phone width cards show it.

## States

- **Hover** fills with `chip` (a primary button: `ink-muted`). Text links thicken their underline.
- **Focus** is a 2px `link` outline, offset 2px, on every interactive element. Never remove it.
- **Selected** is `chip` with `ink` text at weight 600 for a segment, and weight 600 with a tick for a menu item. The current page or row carries the red rule.
- **Disabled and unavailable** keep their shape with a dashed outline and `ink-muted` text. Do not fade things.
- **Gone or replaced** is a line through the text: a stale pick, the value before a change. It is `ink-muted` and never coloured.
- **Loading** is a ruled block with nothing typed on it yet. No spinners, no shimmer.
- **Empty** is a blank ruled card with one line saying what is not filed yet.

## Motion

Motion is part of the character. Things move as the objects they are drawn as: a card is pulled, filed or dropped, a stamp comes down, a tab stands up.

- **It has weight.** Movement is short and heavy and stops dead. Nothing springs, floats or drifts.
- **The user causes it.** It answers a click, a key or a hover. Nothing plays on page load or loops, except a loading block, which breathes.
- **It is quick.** About 200ms at most for one movement, and it never holds up the next click or key.
- **What someone is reading stays put.** Log rows that arrive by themselves appear at once.
- Colour and outline changes take 150ms. A dialog fades in 150ms.
- With reduced motion, everything is instant, the loading block is still, and every state reads the same.

## Iconography

- Icons are the Lucide outline set, the one the guide ships and `lucide-react` provides: 2px stroke, `icon` (16px) beside text, `icon-small` (14px) in small controls and notes, in the colour of the text they sit with.
- An icon supports a word; only window-level controls (close, copy, theme, more) may be icon-only, each with an `aria-label`.
- Fixed meanings: `file-code` a resolver, `globe` passthrough, `triangle-alert` a problem, `shield-check` schema verified, `server` a system, `user-round` a profile.
- Arrows in text are glyphs (← →). Draw no new pictorial icons. The only illustration is the mark, in `docs/site/docs/assets` (`mark-light.svg`, `mark-dark.svg`, `favicon.svg`).

## What stays in the guide

- The steel cabinet and its drawers (`steel`, `chrome` and the drawer radii) belong to the guide's home page and are not tokens here.
- The 38px display heading and the 30px h1 are the guide's. The product's largest type is `page-title`.
- Screenshots of the dashboard in the guide follow the guide's own rules and are retaken when this system is applied.

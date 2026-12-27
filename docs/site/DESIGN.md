# Docs design system: the card catalog

The guide looks like a library card catalog. The product calls its folder of mocks a catalog, so every page is an index card: typed in a typewriter face, ruled in pale blue, headed by a red rule and filed behind manila divider tabs. The dark scheme is the same card as microfiche.

This file is not a page of the guide (it sits outside `docs/`). Read it before you add a page, an admonition, a component or a stylesheet rule. Values live in `docs/stylesheets/brand.css`; this file names tokens and never copies their values.

## The four marks

Every page carries all four. A page with none of them is off-brand.

- **The index card.** Content sits on `--card`, outlined 1px in `--edge`, on a `--desk` background. No shadows, no gradients, no textures. The one exception is the window around a [screenshot](#screenshots).
- **The divider tab.** A `--manila` tab on a card's top-left corner names what the card is: its section, its admonition type, its direction. The corner under a tab is square.
- **The red header rule.** A 2px `--red` line under a card's title. One per card. On content cards only the page's `h1` and the filename of a titled code block get it; section headings never do. Navigation and the home page reuse it for the current sidebar item, the header and the home and not-found headings (`navigation.css`, `home.css`); do not add it elsewhere.
- **Ruled lines.** 1px `--rule` lines at the `--line` pitch separate rows and run under code.

## Rules

### Words

- The wordmark is `mock-server/`: lowercase, trailing slash, mono 600. In running text write Mock Server.
- Page titles and descriptions are short and plain. Use sentence case everywhere, including tabs and buttons. Tab labels for types and directions are lowercase: `note`, `tip`, `warning`, `info`, `← previous`, `next →`.
- Use the product's terms: catalog, system, endpoint, scenario, fixture, resolver, profile.
- Do not number pages or sections. There are no call numbers.
- Play on the card metaphor only where it costs the reader nothing, as the not-found page does. Body text and reference tables never joke. No emoji.

### Colour

- Page background is `--desk`, cards are `--card`, text is `--ink`, secondary text is `--ink-muted`.
- `--red` is the header rule, stamps and numbers in code. It is never a fill, never a button and never means error or warning.
- `--link` is for links, JSON keys, the blue stamp and the focus ring. Underline links in running text.
- `--manila` is for tabs and the highlight behind template placeholders. Text on every tab is `--tab-ink`.
- A status on the home page's fixture cards is a small `--tab-tip` or `--tab-warn` block with the code in it, as in the dashboard.
- Never use a hex colour outside `brand.css`. See [Where things live](#where-things-live) for the three files that unavoidably hold light-theme values.

### Dark scheme: microfiche

- Tabs never invert: `--manila`, `--tab-tip`, `--tab-warn`, `--tab-info` and `--tab-ink` have one value in both schemes. `--red` only brightens.
- Cards are film grey, not black, on a darker `--desk`, so a card still reads as a card.
- Ruled lines dim instead of glowing, and `--edge` drops to slate so outlines do not shout.
- Change a dark value only under `[data-md-color-scheme="slate"]` in `brand.css`. Never write a `slate` override in another stylesheet to recolour something; add or adjust a token.

### Type

- Headings, labels, tabs, buttons and code are `--font-mono` (IBM Plex Mono). Running text is `--font-sans` (IBM Plex Sans). Use no third family. The address in a screenshot's window is the one exception: it uses the system face (`--font-window`), as Safari does.
- Running text is left alone: no colour, no mono, no letter-spacing. Character lives in the frame around the text. Mono headings keep their negative tracking.
- Code lines lie on ruled lines: the code line height equals `--line`, and the `repeating-linear-gradient` on `.highlight pre > code` in `content.css` draws the rules at the same pitch with hard-coded lengths. Change `--line`, the code line height and that gradient together.
- `brand.css` imports IBM Plex Mono at weights 500 and 600 itself, because the theme's `font.code` setting loads only 400 and 700. Add a weight there before using one.

### Shape and layout

- Corners are small: `--radius-card` on cards, buttons and code, `--radius-tab` on the top of tabs. Only the window around a screenshot (`--radius-window`) is rounder.
- Borders do all the separating. Pad a card with `--space-4`, separate blocks inside it with `--space-3`.
- The page grows with the window up to `--page`, and is never narrower than the theme's own 61rem. Code blocks and tables fill the card. Text, lists, admonitions and screenshots stop at `--measure`, so a line stays readable. Give a new block the measure if it is read as sentences.
- A card with a tab gets a square top-left corner, or top-right when the tab sits on the right.
- Stamps are tilted. Nothing else is rotated.
- Icons are the Lucide outline set the theme ships. Use arrows as text glyphs (← →). Draw no new pictorial icons; the only illustration is the logo mark. Screenshots of the dashboard are not illustration: they follow [Screenshots](#screenshots).

### Motion

Things move as the objects they are drawn as. The movement is short and heavy and stops dead: nothing springs, floats or drifts. The reader causes every one of them; nothing plays on page load and nothing loops.

| What | Movement |
|---|---|
| A section of the home page's index, hovered or focused | Its manila tab stands up behind its name |
| A tab in the pile of cards beside the home page's headline | Pulls its card up and drops it in front |
| Previous and next | The front page card slides away to show the one behind, or comes back over it |
| The selected content tab | Stands taller than its neighbours |
| Copy on a code block or the home page's command | A `--tab-info` carbon sheet slides out from behind the block |
| The toast ("Copied to clipboard") | A manila tab rises from the bottom edge of the window, then drops back |
| The scheme button | The new scheme slides across like a sheet of film |
| The mark, hovered | Its tab pops up and its rules are drawn again |

- About 200ms for one movement, 300ms at most. `--ease-land` is the curve for anything that arrives.
- Draw every state without movement first. Transitions and animations go inside `prefers-reduced-motion: no-preference` in `motion.css`, and `motion.js` checks the same setting, so a reader who asks for less gets the same states at once.
- Instant navigation replaces the page without reloading it. Listen on `document`, or subscribe to `document$`; a listener on an element is lost at the first link.

## Where things live

All site styling is under `docs/site/docs/stylesheets/`, loaded in this order by `extra_css` in `zensical.toml`. A later file may depend on an earlier one.

| File | Owns |
|---|---|
| `extra.css` | One small table fix. Not a place for new work. |
| `brand.css` | Every token for both schemes, the mapping of tokens onto the theme's `--md-*` variables, the font import, headings, the focus ring and the shared primitives (`.ms-card`, `.ms-tab`, `.ms-tabbed`, `.ms-btn`). **The only stylesheet that may contain a hex colour.** |
| `content.css` | Everything inside a docs page: body text, tables, inline code, code blocks, admonitions, content tabs, stamps, diagrams, screenshots. |
| `navigation.css` | The header and logo, search field, sidebar groups, the phone drawer, the table of contents, previous and next, the footer bar, back-to-top and the toast. |
| `home.css` | The home page (hero, fixture cards, bands, index) and the not-found page. |
| `motion.css` | Everything that moves, and the parts of the home page built to move: the pile of cards and the index's tabs. |

To recolour or resize anything, change or add a token in `brand.css` and use it; do not type a value into another file.

Hex values also appear, unavoidably, in files that cannot read CSS variables, all fixed to the light scheme: `docs/assets/mark-light.svg`, `mark-dark.svg` and `favicon.svg`, and `layouts/card-catalog.svg` and `layouts/card-catalog.yml` for the social card. When a light token changes, update those by hand.

Templates are in `docs/site/overrides/` (`custom_dir`):

| File | Owns |
|---|---|
| `main.html` | Adds the section tab above every page card, from the page's nav section. Extends the theme and calls `super()`. |
| `home.html` | The home page, selected by `template: home.html` in the front matter of `docs/index.md`. |
| `404.html` | The not-found page. Its wording is fixed. |
| `partials/logo.html` | The inline mark and wordmark. It follows the scheme through tokens; the SVG files in `docs/assets/` are for places that cannot inline it. |
| `partials/nav.html` | Header and drawer navigation without the bare site name. |
| `partials/footer.html` | Previous and next cards, with the section name under each title. |

Override a theme template only when CSS cannot do the job, and prefer a `{% block %}` that calls `super()` over copying a theme partial: copies drift when the theme is bumped. The theme's own templates are in `site-packages/zensical_ui/templates` of the docs virtualenv. The search dialog renders in a shadow root that page CSS cannot reach; only the `--md-*` variables mapped in `brand.css` style it.

`docs/javascripts/placeholders.js` wraps template placeholders in code blocks (see below). `docs/javascripts/motion.js` runs the movements CSS cannot start by itself (see [Motion](#motion)).

## Writing a page

### Admonitions

Write `!!! note "Title"` with a short body of a few sentences; longer material belongs in the page. The tab shows the type as a lowercase word, in a colour, so colour is never the only signal. Four tabs exist, and each of the theme's admonition types maps onto one:

| Tab | Colour token | Admonition types |
|---|---|---|
| `note` | `--manila` | `note` and any type not listed below |
| `tip` | `--tab-tip` | `tip`, `hint`, `important`, `success`, `check`, `done` |
| `warning` | `--tab-warn` | `warning`, `caution`, `attention`, `danger`, `error`, `failure`, `fail`, `missing`, `bug` |
| `info` | `--tab-info` | `info`, `todo`, `question`, `help`, `faq` |

So a tip admonition's tab is `--tab-tip`, set by the `::before` rule for tip-class admonitions in `content.css`, with the token's value in `brand.css`. To add a type, add it to the matching `:is(...)` list in `content.css`. Never colour a warning with `--red`.

### Code blocks

- Tag every fence with a language.
- Give a block a filename with a title: ` ```json title="default.json" `. The filename is drawn on the red rule. A snippet with no title omits the header.
- Long lines scroll sideways. Do not wrap code.
- Any `{{...}}` in a code block is highlighted automatically as a template placeholder (manila behind `--tab-ink`) by `placeholders.js`, and copy still returns the original text. Do not mark it up by hand. Inline code is not highlighted.
- In `json` blocks, keys are `--link`, numbers `--red`, strings and punctuation `--ink`.

### Stamps

A stamp is a tilted rubber-stamp label for a rule about a file or field. Write it as inline HTML with one lowercase word:

```html
<span class="ms-stamp">required</span>
<span class="ms-stamp ms-stamp--blue">implicit</span>
```

To mark a file as required, use the red stamp: `<span class="ms-stamp">required</span>` next to the file's name. Use red for a rule the reader must follow and `ms-stamp--blue` for a fact about the system (`implicit`, `optional`, `default`). The text is uppercased by the stylesheet.

Use at most two stamps on a page, and none where the sentence beside it already says the same. No page uses a stamp today; adding one is optional.

### Screenshots

Use a screenshot where a page describes the dashboard: what a page looks like, where a control sits, what a state reads. Do not use one to show anything a code block can: a request, a fixture, console output. A screenshot sits in a Safari window: one toolbar with the page's address in the middle, and the shot below it.

The window deliberately breaks the card rules, with round corners, round controls, a soft shadow and the system typeface. The dashboard shares the guide's cards, tabs and outlines, so a frame drawn in the same style disappears into the page; a window from another program does not. For the same reason the shot and its window take the opposite scheme to the page: dark on the light guide, light on the dark one. Use the `--window-*` tokens, `--radius-window` and `--font-window` here and nowhere else. At phone width the window keeps only the window buttons and the address.

Write it like this:

```html
<figure class="ms-shot" markdown>
<div class="ms-shot__url">localhost:3000/logs</div>

[![Alt text](../assets/screenshots/logs-list-light.webp#only-dark){ loading=lazy }](../assets/screenshots/logs-list-light.webp)
[![Alt text](../assets/screenshots/logs-list-dark.webp#only-light){ loading=lazy }](../assets/screenshots/logs-list-dark.webp)

</figure>
```

- Every shot comes in a light and a dark capture of the dashboard. The fragment names the guide's scheme the image is shown on, not the capture's own, so the two are crossed: `-light.webp#only-dark` and `-dark.webp#only-light`. `content.css` hides the other.
- Each image links to itself, so a reader can open it at full size.
- The address is `localhost:3000` and the path, with any query the shot depends on. Real Safari shows only the host; the path stays because it tells the reader which page this is.
- The stylesheet draws every other control. Add no markup for them.
- Write the alt text as what the shot shows, with its real values: "two failed ones marked with a red edge", not "the logs page". Both images carry the same alt text.
- Put the figure after the paragraph or table that names what it shows, not before.
- When another page describes the same thing, reuse the shot's files there rather than capturing a near-duplicate.

Shots are WebP files in `docs/assets/screenshots/`, named `<shot>-light.webp` and `<shot>-dark.webp`. Never edit or retake one by hand. `docs/site/screenshots/capture.mjs` takes them all from the built server: it runs the example catalog with `screenshots/catalog-overlay/` laid on top (the Wallet Balance endpoint from the tutorial), seeds profiles and traffic through the API, and shoots at 960px wide at twice the pixel density. To add a shot, add an entry to its `shots` list and run it. The home page's shot is taken from its own catalog, `screenshots/home-catalog/`, at 1100px wide. Retake them all when the dashboard's look changes, so that no page shows an older dashboard than its neighbours: the version in the header of every shot gives a stale one away.

### Tables, tabs and the rest

- Tables are rows separated by rules: no zebra stripes, no vertical lines. Keep code in the first column on one line.
- Content tabs (`=== "Label"`) draw as divider tabs; the selected one is manila.
- Titles of pages are sentence case; the page's `description` front matter feeds the social card and `og:description`.

## The home page

The home page is `docs/index.md` rendered by `overrides/home.html`. It shows the product working before it describes it: a real fixture and the response it gives, then the dashboard, then how it works, the ways to drive it, and an index of the guide.

- **Frame only what is code or data.** The fixture cards, the command, the code in "How it works" and the index are framed. The selling points and the ways to drive it are rows on ruled lines. Do not draw furniture: no cabinet, drawers, handles or screws.
- **The example is real.** The page tells one story, a card payment that is approved, declined or times out depending on the caller. Its files are in `screenshots/home-catalog/`, and the page's fixtures, responses and dashboard shot (`home-logs`) all come from them. Change the catalog, the three fixture cards and the shot together, and run the server to see what it answers; never invent a response.
- **Adding a page to a section, or a top-level section: no change to the home page.** The index is built from `nav` in `zensical.toml`. Every index row is 31px high and a section spans its pages plus two rows, so sections pack into the columns by themselves; keep that height if you restyle a row.
- **A section must have children** to be in the index. A lone top-level page is left out.
- The last section, **For agents** (`llms.txt`, `llms-full.txt`), is written by hand in `home.html`. It is not in `nav`.
- The headline, the fixture cards, the selling points, the three steps and the ways to drive it are hand-written in `home.html`. Change them when the product's pitch or the ways to drive it change.
- The index has four columns, two at 960px and below, one at 600px and below (`home.css`).

When you add a nav section, also add its folder to `[project.plugins.social.cards_layout_options.sections]` in `zensical.toml`, or its social cards show the raw folder name on the tab. Add the section to `[project.plugins.llmstxt.sections]` too, or its pages are missing from `llms.txt`.

## Social cards

Every page's preview image is drawn by the `card-catalog` layout: `layouts/card-catalog.svg` is the static card (paper, ruled lines, red rule, tab) and `layouts/card-catalog.yml` sets the text on it. It is always the light scheme.

- The tab shows a lowercase, hyphenated section name taken from the page's first path segment through the `sections` map in `zensical.toml`; the home page shows `overview`.
- The title is the page's nav label unless its front matter sets a `title`. The home page sets one, its headline, because "Home" says nothing on a card; its `description` carries on from the title rather than repeating it. Change the title with the headline in `home.html`. A line holds 26 characters.
- Title and description truncate with an ellipsis after two lines; `og:description` keeps the full text.
- The layout engine cannot do these, so do not try: letter-spacing (the title and wordmark run slightly wider than the design), a tab that hugs its label (it is a fixed width), reading the nav section from the page (hence the map), and templated layer size or offset.
- Add no screenshots or other imagery.

## Logo

The mark is an index card with a manila tab, a red header rule and two ruled lines. Use `mark-light.svg` on light grounds, `mark-dark.svg` on dark ones and `favicon.svg` at 16 to 32px, all in `docs/assets/`. Do not recolour, outline or rotate it. In the header it is inlined by `partials/logo.html`, so it follows the scheme; set the wordmark at the mark's cap height with `--space-2` between them.

## Before you commit a visual change

From `docs/site`, run `uvx zensical build` (strict is on in `zensical.toml`) and `pipenv run pytest -q`. Open the built page in both schemes and at a phone width, since the dark scheme and the drawer are where the rules above get broken.

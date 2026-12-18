Every page is one index card on the desk: a tab names its section, its title sits on the red rule, and everything else lies on the card.

- The **tab** (`ms-tab--page`) is the app bar item the page belongs to, as written there: `Profiles`, `Catalog`. On an endpoint's page it is the system's name.
- The **page head** holds the one h1 in `page-title` type, a back button before it on a detail page, and the page's actions at the far end with the primary button last. The 2px `red` rule runs under it, full width. The head sticks to the top of the window while the card scrolls; it stays `card` and gets no shadow.
- Below 720px the head is not sticky: the title takes the first line and the actions the second. On a page that saves, the actions dock to the bottom edge of the screen instead (`ms-page__actions--dock`).
- A count or fact beside the title is `ink-muted` mono, not a tag.
- Under the head: an optional meta line in `label` type, then the content. Group filed rows under a Divider; use a `section` heading for anything else. Section headings never get a red rule.
- Do not put cards inside the page card to group things. The only boxes on it are fields, choices, code blocks and notes.
- The card is `page` (2400px) wide at most with a `space-6` gutter, on every page. Use the width for columns of things to read; scenario pickers stay one to a row. Padding is 18px; `space-8` above and below.
- Every page therefore carries all four marks: the card, the tab, the red rule and ruled lines.

You provide: the section, the title, the actions and the content.

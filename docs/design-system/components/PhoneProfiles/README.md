The Mock profiles page at 390px. The same markup as the wide screen, restacked by the rules for phone width.

What changes below 720px, on every page:

- **App bar.** Two lines. The mark, wordmark, version, environment tab and theme button stay on the first. The page links move to a second line that scrolls sideways; the current page keeps its red rule.
- **Page card.** It runs nearly edge to edge: 8px of desk each side, 12px of padding inside. The page tab stays.
- **Page head.** The title takes the first line and wraps if it must. The page's actions take the second, from the left. The head scrolls away with the page; it is not sticky.
- **Controls.** `control` is 44px and `control-small` is 36px, so everything that can be tapped is tall enough to tap.
- **Tables.** A table with more than three columns restacks: the head row goes and each row becomes a few lines. The first cells are the row's own lines; the rest carry their column name as a label in front (`Modified`, `Expiry`, `Last used`). An empty cell is left out, not shown as a dash.
- **Search.** The `/` key hint is hidden.
- **Grids** become one column.

Nothing is removed on a phone and nothing gets a new colour. Hover fills still exist for pointers; no information depends on hover.

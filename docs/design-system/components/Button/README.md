Buttons are small outlined cards with a mono label: `card` fill, `edge` outline, `radius-card`.

- **Primary** (`ink` fill, `desk` text) is the one action the page is for: Save profile, Create new profile, the confirm button of a dialog. One per page card or dialog.
- **Default** is everything else. **Ghost** drops the outline for Cancel and for icon buttons inside a row.
- There is no red button. A destructive action is a default button; its confirm dialog carries a `warning` tab and a primary button that names the act ("Delete profile").
- Labels are sentence case, verb first: "Save profile", "Add step", "Copy as cURL".
- Icons are Lucide, before the label. An icon-only button is square and has an `aria-label`.
- Hover fills with `chip` (primary: `ink-muted`). Disabled is a dashed outline with `ink-muted` text, not a faded button.
- A button that holds a state shows it with a dot and a word (`Live`, `Paused`), never with colour alone.
- Sizes: `control` (37px) in page heads and dialogs; `control-small` (28px, `ms-btn--sm`) inside rows and blocks.

You provide: the label, an optional icon, the variant and size.

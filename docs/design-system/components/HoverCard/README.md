A hover card is a small index card that says what a choice is before the user picks it.

- It opens under a scenario choice after 200ms of hover or on keyboard focus: the scenario's name in `block-title` type, its status tag, its one-sentence summary in `ink-muted`, and one link to the full response or resolver code.
- A passthrough card shows where requests go, the red `live` stamp, and an inline alert for each setting that is missing.
- 290px wide, `space-3` padding, `card` with an `edge` outline. No shadow, no arrow.
- It never holds a form or a button. Anything that needs a decision is a dialog.

You provide: the scenario's name, status, summary, and kind.

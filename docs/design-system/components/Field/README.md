A field is a box printed on the card for the user to write in: `card` fill, 1px `edge` outline, `radius-card`, `control` high.

- The label is mono, above the field, sentence case: "Profile ID", "Display name". Mark an optional field in the label with "(optional)" in `ink-muted`; never mark required ones.
- A hint goes between the label and the field in `small` type. It says what to type, with an example.
- Values the user types that are identifiers, paths or code are mono (`ms-input--mono`); names and prose are sans.
- A multi-line field is ruled at the `line` pitch, one entry per line.
- **Read-only** is a `chip` fill with `ink-muted` text, with a copy button beside it. **Disabled** is a dashed outline and says why in its value or hint.
- **Invalid** thickens the outline to 2px and puts a sentence under the field with the alert icon. The sentence says what is wrong and how to fix it. No red: `red` is never an error colour.
- Focus is the 2px `link` ring, offset 2px, on every control.

You provide: the label, the value, and optionally a hint, a placeholder and an error sentence.

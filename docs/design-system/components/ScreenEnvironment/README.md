The Environment page, composed from the system: the build, then every variable the server reads, filed by category.

A showcase, not a component. The page is read only and has no actions.

- Each category is a Divider with its name on the tab and its count at the far end, then a Table: name, value, status, description. The four separate boxed tables of today become one page card.
- Names are mono 600. Values are mono. A value that is not the real value is `ink-muted`: `(default: 3000)`, `(not set)`, `Hidden`.
- **Status** is a Tag with a lower-case word: `set` on `tab-tip`, `default` on `chip`, `unset` and `invalid` on `tab-warn` with the alert icon.
- A problem with a variable is one line under its description, with the alert icon. It is not red text.
- Allowed values follow the description as inline code, after the label "Allowed values".
- Below 720px each variable restacks: name and status on one line, then the value, then the description.

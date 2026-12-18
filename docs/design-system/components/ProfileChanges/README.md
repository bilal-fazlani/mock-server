A profile change is a log row for something a person or a script did to a profile, with what it changed set out as before and after.

- The row sits in the same table as requests. Status is a dash, the method column holds an outline Tag reading `admin`, the path column holds the action in plain words ("profile saved", "profile created", "sequence reset") and the outcome column names what was touched.
- Only a row that recorded changes opens. Its detail starts with the label `changed`, or `created with` for a new profile, then a change list.
- A change list is ruled like Key-value rows. The left column names the subject: "Display name", "Expiry", or an endpoint as method Tag, path and name. The right column reads before, arrow, after.
- **Before** is crossed out in `ink-muted` and never coloured. **After** is plain ink. A new profile shows only the after side, with no arrow.
- Scenarios are drawn as the small read-only chip: the Scenario picker's chip at 28px, not clickable. The after chip carries its state colour (`tab-tip` default, `manila` changed, `tab-warn` live); the before chip has the empty hole and the line through it. Resolvers and Passthrough keep their icons.
- A sequence is the label `Sequence` and one chip per step, each with its step number in place of the hole.
- When there was nothing before, write "Not picked" or "None" in `ink-muted`, not crossed out.
- The arrow is an icon with the name "changed to". Do not use colour to mark a row as added or removed.

You provide: the changes (subject, before, after) and whether the profile was created by this save.

A table is rows on ruled lines: no zebra stripes, no vertical lines, no box of its own. It lies directly on the page card.

- Column headers are `label` type in `ink-muted`, sentence case ("Profile ID", "Last used"), over an `edge` line. Rows are separated by `rule`.
- Identifiers, paths, timestamps and values are mono; names and descriptions are sans. The first column, when it links to the row's page, is weight 600 `ink` and underlines in `link` on hover.
- A row that opens something fills `chip` on hover (`is-link`); so does an expanded row.
- Group rows under a **divider row** (`ms-table__divider`): a manila tab with the group's name or date on an `edge` line.
- State in a cell is a Tag (`set`, `new`, `402`). Do not colour the row or draw an edge on it.
- An empty cell is an em dash in `ink-muted`.
- Under the table, one centred `label` line says where the list ends: "All 7 profiles shown.", "Beginning of logs.", "Loading more profiles…".
- A table filed under a Divider uses the divider's `edge` line as its head line; its own head line drops to `rule`.
- Below 720px a table with more than three columns restacks (`ms-table--stack`): the head row goes, cells marked `ms-table__line` take a line each, and the other cells carry their column name from `data-label`. Empty cells (`data-empty`) are left out.
- A table that cannot restack scrolls sideways inside the card (`ms-scroll`); the page never does.

You provide: the columns and the rows, and group names if the rows are filed.

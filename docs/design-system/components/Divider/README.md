A divider files a group of rows behind a tab: a manila tab standing on a full-width `edge` line, with the rows under it.

- Use it wherever rows belong to a named catalog object or a date: endpoints under their **system**, variables under their **category**, log entries under their **day**.
- The tab holds the group's own name as written. Put counts and facts about the group at the far end in `label` type (`ms-divider__meta`).
- An address that belongs to the name sits right beside the tab (`ms-divider__detail`): a system's port and base URL on the catalog page.
- Rows under a divider are separated by `rule`, never boxed.
- Use a plain `section` heading instead when what follows is not a list of filed things (the Scenarios of one endpoint, Recent activity).
- Inside a table, the divider is a row (`ms-table__divider`).

You provide: the group name, optional detail and meta, and the rows.

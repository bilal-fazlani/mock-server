A log row is one request on one ruled line; opening it shows what was matched, what was sent and what came back.

- Columns: time (mono, `ink-muted`), status, method, path (mono), endpoint and outcome, profile. Time, path and IDs are mono; names are sans.
- **Status** is a Tag with the bare code: `tab-tip` for 2xx, `manila` for 3xx, `tab-warn` for 4xx and 5xx. A mocked 402 and a real failure look the same here on purpose: both are what the caller received.
- **Outcome** tells them apart. A mock that answered is plain text: "Wallet Balance · Insufficient funds". A request the server could not serve is an alert Tag with the alert icon: `no match`, `selector unresolved`. No row is tinted and no row gets a coloured edge.
- Days are filed under divider rows with the date on a manila tab.
- A chevron opens the row, and its detail slides out from under it. The open row fills `chip`; its detail lies on the card under it, indented, and closes with an `edge` line. Inside: Key-value rows for the profile, scenario, captured keys and trace ID, the request and response as unnamed Code blocks side by side (stacked when there is no room for two) with the latency in the response label, then the log ID and "Copy as cURL".
- A schema result is a Tag after the outcome, neutral `schema ok` when it matched: see Validation issues. A change someone made to a profile is an `admin` row: see Profile changes.
- New rows appear at the top while Live is on. They appear at once, because someone may be reading the rows below.
- Below 720px a row restacks into three lines: see the Logs screen at phone width.

You provide: the entry; the detail loads when the row opens.

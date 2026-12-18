Validation issues show where a request or a response broke the endpoint's schema, on the log row and inside it.

- There are three results per side, and each is a Tag with an icon and a word. **Matches** is the neutral Tag on `chip` with a ticked circle. **Failed** is an alert Tag (`tab-warn`) with a crossed circle. **Drift** is a `manila` Tag with the warning triangle: the payload was served, and the hint beside it says "A warning only. Nothing was blocked."
- A match is marked but not coloured. It has to be seen, because a row without it means the endpoint has no schema; it must not compete with the status code, and a failure has to stand out among many matches.
- On the closed row the outcome column carries one Tag: `schema ok` when everything that was checked matched, otherwise the problem in short form: `request invalid`, `response invalid`, `request drift`, `response drift`. A problem replaces `schema ok`; the two are never shown together. A row whose endpoint has no schema carries nothing.
- Inside the row, the Tag sits on the label line of the side it belongs to: `matches schema`, or the count of issues: `5 schema issues`, `drift · 1 issue`.
- The issue list lies between the label and the Code block, one issue per ruled line: where, then what. Where is a Pair. A body path is one segment (`$.amount`). A parameter is two: the place in `ink-muted` on `chip` (`query`, `path`, `header`), then the name.
- The list shows the first issues only. The rest are a count in mono `ink-muted`: "+2 more issues".
- Failed and drift differ by colour, by icon (a crossed circle, a warning triangle) and by word. Never by colour alone.

The **Pair** is also how a captured key is shown: namespace, then value. Its title holds the selector that read it.

You provide: the result for each side, the issues (path, message) and the total.

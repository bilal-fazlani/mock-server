A tag is a small mono label that types the thing beside it: a method, a status, a state. It replaces every pill and badge.

Four colours carry meaning, and each always comes with a word or a number:

| Tag | Token | Means |
|---|---|---|
| ok | `tab-tip` | 2xx, set, new, saved |
| pick | `manila` | 3xx, changed from the default |
| alert | `tab-warn` | 4xx and 5xx, unset, invalid, no match |
| info | `tab-info` | schema verified, updated, next |
| neutral | `chip` | methods, IDs, default values, other statuses |

- Text on a coloured tag is `tab-ink` in both themes.
- An alert that reports a problem (not a mocked status) also carries the alert icon: `no match`, `unset`.
- Methods are neutral. Do not colour GET, POST and DELETE differently.
- In a table use the bare code (`402`); beside a scenario name use the full line (`HTTP 402 Payment Required`).
- Tags are rectangles with `radius-card`. No pills, no outlined-and-tinted badges.
- The outline Tag has an `edge` outline and no fill. It names a kind, not a state: `admin` on a log row.
- A count beside a heading is not a tag: set it in `ink-muted` mono (`ms-count`).

You provide: the word or number, and the meaning.

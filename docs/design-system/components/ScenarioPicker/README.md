The scenario picker is a radio group drawn as small cards: one choice per scenario of an endpoint, exactly one picked.

- An unpicked choice is `card` with `ink-muted` text. The picked one is filled, weight 600, with `tab-ink` text, and its fill says how it differs from the catalog:

| Picked | Fill | Means |
|---|---|---|
| the endpoint's default | `tab-tip` | as shipped |
| any other mock | `manila` | changed from the default |
| Passthrough | `tab-warn` | forwards to the live upstream |

- The fill is never the only signal: the picked choice also has a filled hole and heavier text, and a picked Passthrough gets the red `live` stamp beside the group.
- The slot before the name says what the scenario is: a punched hole for a fixture, the file-code icon for a resolver, the globe for Passthrough.
- Passthrough is always last. A passthrough that cannot work (a base URL or certificate is not set) shows the alert icon; its hover card says which setting.
- A choice that no longer exists in the catalog is dashed and struck through and cannot be picked.
- Hovering or focusing a choice opens its Hover card.
- Names are the scenarios' display names as written in the catalog. Do not restyle or truncate them; long names wrap inside the choice.

You provide: the scenarios with their kinds, the default's key, and the picked key.

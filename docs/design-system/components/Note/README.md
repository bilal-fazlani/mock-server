A note is the guide's admonition in the product: a small card with a coloured tab that says what kind of message it is.

- The tab is one lowercase word and one of four colours: `note` (`manila`), `saved` or `tip` (`tab-tip`), `warning` (`tab-warn`), `info` (`tab-info`). The word carries the meaning; the colour backs it up.
- Use a note for a message about the whole page or block: a save confirmation, a conflict to resolve, a missing setting. One sentence, two at most. Say what happened and what to do.
- A confirmation (`role="status"`) can be dismissed and leaves on the next navigation. A warning stays until its cause is gone.
- A confirmation's tab rises from behind its card as it appears. A note that is there when the page loads does not move.
- A choice the message asks for sits at the far end as a Segmented control or a small button.
- A title is optional: mono 600 12px over a `rule` line, for a note that stays on the page.
- For a problem with one field, one choice or one row, use the **inline alert** instead: the alert icon and a sentence in `small` type, no box.
- Errors are never red. `red` is the header rule and the stamp.

You provide: the kind, the sentence, and optionally a title or an action.

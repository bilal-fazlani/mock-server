A dialog is an index card pulled out over the page: a tabbed card on the `scrim`, its title on the red rule.

- The **tab** says what kind of card it is: `scenario`, `profile`, or `warning` (in `tab-warn`) when the dialog confirms something that cannot be undone.
- The **title** is a full question or the name of the thing shown. A close button ends the title line.
- The body is `body` type. A confirm dialog says exactly what will be removed, with the count, and that it cannot be undone.
- Actions sit bottom-right over a `rule` line: Cancel (ghost) then one primary button that names the act ("Delete the log"), never "OK" or "Yes". There is no red button.
- A dialog that only shows something (a scenario's response) has no footer.
- 560px wide by default; a dialog that shows code may grow to 800px. No shadow: the scrim and the `edge` outline lift it.
- It opens and closes with a 150ms fade and nothing else; with reduced motion it just appears.

You provide: the tab word, the title, the body, and the name of the confirming act.

A stale selection is a saved pick that the catalog no longer has. The system marks it in three places and holds the save until it is replaced.

- **In the profile list** the row carries an alert Tag reading `stale` with the alert icon. Its title says "Needs updating: has stale scenario selections".
- **On the profile** a `warning` Note sits under the page head. It counts the stale selections, names the endpoints, and its button scrolls to the first one. While any stale pick is still selected, Save is unavailable: dashed, as every disabled control is, but still pressable. Pressed, it rattles like a locked drawer, then the first stale pick comes into view and rattles too. The Note is the button's description, so the reason is read out with it.
- **On the endpoint** the title line carries the `stale` Tag. Above the picker one line says which saved pick is gone and what to do. The stale pick stays in the picker as the first chip: dashed outline, its slug in mono with a line through it, the hole still filled because it is still what is on file. It cannot be chosen.
- Picking any other scenario releases it: the hole empties and the chip fades to `ink-muted`. It stays until the save, so the person can see what they replaced.
- In a sequence, a stale step is the same dashed chip in its step.
- The Global mocks page marks the endpoint the same way. It does not hold the save today; this system does not change that.
- Stale is an alert, so it is `tab-warn` with a word and an icon. It is not red, and the endpoint block is not outlined or tinted.

You provide: the stale slug for each affected endpoint.

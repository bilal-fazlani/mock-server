A sequence answers successive calls with successive scenarios: an ordered list of steps under the Sequence tab.

- Each step is a row: a grip to reorder, the step's number in a ring, a scenario select, and a ghost button to remove it.
- The select is a scenario choice with a chevrons icon, filled by the same rule as the picker: `tab-tip` for the default, `manila` for another mock, `tab-warn` for Passthrough.
- A step already served shows a tick on a `chip` ring instead of its number. The step that answers the next call carries the `next` tag (`tab-info`).
- The last step says in words that it repeats for every further call.
- The foot holds Add step on the left; the count of calls served and Reset progress on the right.
- Reordering moves rows at once with no animation.

You provide: the steps in order, how many calls were served, and the endpoint's scenarios.

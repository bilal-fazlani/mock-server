Tabs switch the view of one block: Single and Sequence on an endpoint. They are drawn as a Segmented, not as divider tabs, because a divider tab names a group and is never clicked.

- They sit at the far end of the block's title line, so the block spends no row on them. Below 720px they drop to the line under the title when there is no room.
- The selected one is `chip` with `ink` text at weight 600; the others are `card` with `ink-muted`.
- Labels are one or two words, sentence case.
- To a keyboard and a screen reader they are tabs with panels. To choose a value rather than a view, use Segmented. To move between pages, use the app bar.

You provide: the labels, the selected one, and the panel under each.

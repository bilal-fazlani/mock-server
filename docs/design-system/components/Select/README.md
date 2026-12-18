Select and menu share one list: a `card` with an `edge` outline, `space-1` padding, and rows in `ui` type that fill `chip` on hover.

- The **select** trigger is a field with the chosen value and a chevrons icon. Use it for one of many values where a Scenario picker or Segmented would not fit, such as a step of a sequence.
- A **menu** opens from an icon button (theme, more actions). Items are verb first, sentence case, with a leading Lucide icon when it helps recognition.
- The chosen item is weight 600 with a tick; never colour alone.
- A fact about an item (a status code, a shortcut) sits at the far end in `label` type.
- An item that opens a confirm dialog ends in an ellipsis. Destructive items are not coloured; they come last, after a `rule` separator, and always confirm.
- Lists have no shadow. The `edge` outline separates them from the card beneath.

You provide: the items, the chosen one, and for a menu the trigger.

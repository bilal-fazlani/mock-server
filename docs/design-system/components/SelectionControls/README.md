Checkbox, radio and switch are 16px boxes in `card` with an `edge` outline; the label is beside them in `ui` type.

- **Checkbox**: checked is an `ink` fill with a `desk` tick. Use for independent yes/no options in a form that is saved later.
- **Radio**: a punched hole; selected is an `ink` dot. Use for one of a few options listed in full. For scenarios use the Scenario picker, which is a radio group drawn as cards.
- **Switch**: a small square thumb in a 30px track; on moves the thumb right and fills the track `tab-tip`. Use only for a setting that takes effect at once.
- State is always shape (tick, dot, thumb position) first and colour second.
- Disabled is a dashed outline with an `ink-muted` label.
- The whole label is the hit target. Labels are sentence case and name the thing turned on.

You provide: the label and the state.

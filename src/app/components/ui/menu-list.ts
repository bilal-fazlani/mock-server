/** The one list a menu and a select open: Select's README, "Select and menu share one list". */
export const menuListClass =
  "z-50 min-w-[180px] overflow-x-hidden overflow-y-auto rounded-card border border-solid border-edge bg-card p-space-1 text-ink"

export const menuItemClass =
  "relative flex w-full cursor-pointer items-center gap-space-2 rounded-[2px] px-2 py-1.5 text-left font-sans text-ui text-ink outline-offset-[-2px] select-none data-[highlighted]:bg-chip data-[disabled]:cursor-not-allowed data-[disabled]:text-ink-muted data-[state=checked]:font-semibold [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon-small [&_svg:not([class*='text-'])]:text-ink-muted"

export const menuHintClass = "ml-auto pl-space-4 font-mono text-label leading-none font-medium text-ink-muted"

export const menuLabelClass = "px-2 pt-1.5 pb-1 font-mono text-label font-medium text-ink-muted"

export const menuSeparatorClass = "my-space-1 h-px bg-rule"

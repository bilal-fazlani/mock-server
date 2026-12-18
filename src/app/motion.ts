/** Movement that lands: quick off the mark, then a dead stop. `--ease-land` in `globals.css` is the same curve. */
export const LAND = 'cubic-bezier(0.2, 0.8, 0.3, 1)'
/** Movement that leaves: it gathers speed on its way out. */
export const LEAVE = 'cubic-bezier(0.5, 0, 0.9, 0.6)'

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Plays `keyframes` once and resolves when they end, or at once under reduced motion. */
export async function play(
  element: Element | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Promise<void> {
  if (!element?.animate || prefersReducedMotion()) return
  try {
    await element.animate(keyframes, options).finished
  } catch {
    // Cancelled: the element left the page first.
  }
}

/** A locked drawer, pulled: the answer to an action that is not available yet. */
export function rattle(element: Element | null | undefined): Promise<void> {
  return play(
    element,
    [0, -4, 3, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 150 },
  )
}

/** A carbon sheet pulled out from behind a card that was copied, drawn as hard-edged shadows of it. */
export function pullCarbon(element: Element | null | undefined): Promise<void> {
  const sheet = (x: number, y: number) =>
    `${x}px ${y}px 0 -1px var(--tab-info), ${x}px ${y}px 0 0 var(--link)`
  return play(
    element,
    [
      { boxShadow: sheet(0, 0), easing: LAND },
      { boxShadow: sheet(8, -8), offset: 0.5 },
      { boxShadow: sheet(8, -8), offset: 0.7, easing: LEAVE },
      { boxShadow: sheet(0, 0) },
    ],
    { duration: 380 },
  )
}

/** Swaps the theme by sliding the new one across the old like a sheet of film. */
export function slideFilm(apply: () => void): void {
  if (!document.startViewTransition || prefersReducedMotion()) apply()
  else document.startViewTransition(apply)
}

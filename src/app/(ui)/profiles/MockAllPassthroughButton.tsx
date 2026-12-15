'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCheck, Undo2 } from 'lucide-react'
import {
  mockAllPassthrough,
  passthroughEndpoints,
  undoMockAll,
  type ScenarioRadio,
} from '../../../lib/profiles/mock-all'
import { Button } from '../../components/ui/button'

/**
 * Header button for PASSTHROUGH_AS_DEFAULT=true: switches every Single-mode
 * endpoint still on passthrough to its `default` scenario, then turns into an
 * Undo for exactly that change. It only edits the form — nothing is stored
 * until Save. Hidden while no endpoint is on passthrough.
 *
 * The form's scenario state lives in each endpoint's own ScenarioConfig, so —
 * like StaleSelectionGuard — this drives the form through its radios rather
 * than lifting that state.
 */
export function MockAllPassthroughButton({ formId }: { formId: string }) {
  const [count, setCount] = useState(0)
  const [undoSlugs, setUndoSlugs] = useState<string[] | null>(null)
  // Set while our own clicks fire change events, so they don't count as the
  // user editing the form (which retires the Undo).
  const applying = useRef(false)

  const radios = (): ScenarioRadio[] => {
    const form = document.getElementById(formId)
    return form ? Array.from(form.querySelectorAll<HTMLInputElement>('input[type="radio"]')) : []
  }

  useEffect(() => {
    const form = document.getElementById(formId)
    if (!form) return

    const recompute = () => setCount(passthroughEndpoints(radios()).length)
    // Switching an endpoint between Single and Sequence re-renders its radios
    // after the click, so read the DOM one frame later.
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(recompute)
    }
    const onUserChange = () => {
      if (!applying.current) setUndoSlugs(null)
      schedule()
    }
    const onSubmit = () => setUndoSlugs(null)

    recompute()
    form.addEventListener('change', onUserChange)
    form.addEventListener('click', schedule)
    form.addEventListener('submit', onSubmit)
    return () => {
      cancelAnimationFrame(frame)
      form.removeEventListener('change', onUserChange)
      form.removeEventListener('click', schedule)
      form.removeEventListener('submit', onSubmit)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `radios` only reads formId
  }, [formId])

  const run = (action: () => void) => {
    applying.current = true
    try {
      action()
    } finally {
      applying.current = false
    }
    setCount(passthroughEndpoints(radios()).length)
  }

  if (undoSlugs) {
    return (
      <Button
        type="button"
        variant="secondary"
        className="h-9 gap-2 px-3.5"
        title="Put these endpoints back on Passthrough"
        onClick={() =>
          run(() => {
            undoMockAll(radios(), undoSlugs)
            setUndoSlugs(null)
          })
        }
      >
        <Undo2 className="size-4" aria-hidden="true" />
        Undo — {undoSlugs.length} switched to mocks
      </Button>
    )
  }

  if (count === 0) return null

  return (
    <Button
      type="button"
      variant="secondary"
      className="h-9 gap-2 px-3.5"
      title="Switch every endpoint on Passthrough to its default mock. Nothing is saved until you press Save profile."
      onClick={() =>
        run(() => {
          const switched = mockAllPassthrough(radios())
          if (switched.length > 0) setUndoSlugs(switched)
        })
      }
    >
      <CheckCheck className="size-4" aria-hidden="true" />
      Switch passthrough to mocks
      <span className="rounded-full border border-[rgba(var(--success-rgb),0.45)] bg-[var(--success-tint)] px-[7px] text-[0.72rem] font-[650] text-[var(--success)]">
        {count}
      </span>
    </Button>
  )
}

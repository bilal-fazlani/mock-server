'use client'

import { Fragment, useEffect, useState } from 'react'
import { unresolvedStaleEndpoints } from '../../../lib/profiles/stale'
import { Button } from '../../components/ui/button'
import { Note } from '../../components/ui/note'
import { endpointBlockId, staleNoteId } from './stale-ids'

/**
 * Holds the profile's Save button while any stale (dangling) scenario pin is
 * still selected, and says why in a warning Note under the page head. It never
 * mutates the selection. The server-side `assertDeclared`
 * (parseEndpointScenarios) remains the no-JS backstop.
 */
export function StaleSelectionGuard({
  formId,
  saveButtonId,
  staleByEndpoint,
  endpointNames,
}: {
  formId: string
  saveButtonId: string
  staleByEndpoint: Record<string, string[]>
  /** Display name per endpoint slug, for the Note. */
  endpointNames: Record<string, string>
}) {
  const [unresolved, setUnresolved] = useState<string[]>(() => Object.keys(staleByEndpoint))

  useEffect(() => {
    const form = document.getElementById(formId)
    const saveButton = document.getElementById(saveButtonId) as HTMLButtonElement | null
    if (!form || !saveButton) return

    const readCurrent = (endpointSlug: string): string[] => {
      const inputs = Array.from(form.querySelectorAll('input'))
      const sequence = inputs.find((i) => i.name === `scenarioSequence:${endpointSlug}`)
      if (sequence) {
        try {
          const parsed: unknown = JSON.parse(sequence.value)
          if (Array.isArray(parsed)) return parsed.filter((s): s is string => typeof s === 'string')
        } catch {
          /* fall through to empty */
        }
        return []
      }
      const checked = inputs.find(
        (i) => i.name === `scenario:${endpointSlug}` && i.type === 'radio' && i.checked,
      )
      return checked ? [checked.value] : []
    }

    const recompute = () => {
      const currentSelections: Record<string, string[]> = {}
      for (const endpointSlug of Object.keys(staleByEndpoint)) {
        currentSelections[endpointSlug] = readCurrent(endpointSlug)
      }
      const next = unresolvedStaleEndpoints(staleByEndpoint, currentSelections)
      saveButton.disabled = next.length > 0
      if (next.length > 0) saveButton.setAttribute('aria-describedby', staleNoteId)
      else saveButton.removeAttribute('aria-describedby')
      setUnresolved((current) => (current.join('\n') === next.join('\n') ? current : next))
    }

    // React updates controlled hidden fields (sequence mode) after its render,
    // so defer the read one frame to observe the post-update DOM.
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(recompute)
    }

    recompute()
    form.addEventListener('change', schedule)
    form.addEventListener('input', schedule)
    form.addEventListener('click', schedule)

    return () => {
      cancelAnimationFrame(frame)
      form.removeEventListener('change', schedule)
      form.removeEventListener('input', schedule)
      form.removeEventListener('click', schedule)
      saveButton.disabled = false
      saveButton.removeAttribute('aria-describedby')
    }
  }, [formId, saveButtonId, staleByEndpoint])

  if (unresolved.length === 0) return null
  const one = unresolved.length === 1
  return (
    <Note
      kind="warning"
      role="alert"
      id={staleNoteId}
      className="mb-space-4"
      action={
        <Button
          type="button"
          size="sm"
          onClick={() => {
            const block = document.getElementById(endpointBlockId(unresolved[0]))
            if (!block) return
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            block.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
            block.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true })
          }}
        >
          {one ? 'Show it' : 'Show the first'}
        </Button>
      }
    >
      {unresolved.length} stale {one ? 'selection' : 'selections'}.{' '}
      {unresolved.map((slug, index) => (
        <Fragment key={slug}>
          {index > 0 && (index === unresolved.length - 1 ? ' and ' : ', ')}
          <strong className="font-semibold">{endpointNames[slug] ?? slug}</strong>
        </Fragment>
      ))}{' '}
      {one
        ? 'is set to a scenario the catalog no longer has. Pick a new one to save this profile.'
        : 'are set to scenarios the catalog no longer has. Pick new ones to save this profile.'}
    </Note>
  )
}

'use client'

import { useRef } from 'react'
import { ListPlus, Minus } from 'lucide-react'
import { parseProfileIdList } from '../../../lib/profiles/bulk-ids'
import { Alert } from '../../components/Alert'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { Textarea } from '../../components/ui/textarea'
import { useBulkProfile, type BulkSummary } from './BulkProfileMode'
import { CopyProfileIdButton } from './CopyProfileIdButton'

const EXISTING_SHOWN = 8

const segmentOn =
  'rounded-none border-0 bg-[var(--accent-tint)] px-3 py-1 text-[0.78rem] font-semibold text-[var(--accent-strong)]'
const segmentOff = 'rounded-none border-0 bg-transparent px-3 py-1 text-[0.78rem] text-muted-foreground'

export function ProfileIdentityCard({
  profileId,
  initialProfileId,
  displayName,
}: {
  /** Set when editing a saved profile: the ID is then read-only. */
  profileId?: string
  /** A new profile's suggested ID, still editable. */
  initialProfileId?: string
  displayName?: string
}) {
  const state = useBulkProfile()
  const bulk = !profileId && (state?.bulk ?? false)
  const singleRef = useRef<HTMLInputElement>(null)
  const bulkRef = useRef<HTMLTextAreaElement>(null)

  function switchMode() {
    if (!state) return
    if (bulk) {
      const first = state.summary.ids[0]
      state.setBulk(false)
      requestAnimationFrame(() => {
        if (first && singleRef.current) singleRef.current.value = first
        singleRef.current?.focus()
      })
    } else {
      const typed = singleRef.current?.value.trim()
      if (typed) state.setText(`${typed}\n`)
      state.setBulk(true)
      requestAnimationFrame(() => bulkRef.current?.focus())
    }
  }

  return (
    <section className="grid grid-cols-2 items-start gap-3.5 rounded-lg border border-border bg-card px-5 py-[18px] shadow-sm max-[700px]:grid-cols-1">
      <div className="grid min-w-0 grid-rows-[auto_minmax(1rem,auto)_auto] gap-1 max-[700px]:grid-rows-none">
        <Label className="text-[0.9rem] font-semibold" htmlFor={bulk ? 'profileIds' : 'profileId'}>
          {bulk ? 'Profile IDs' : 'Profile ID'}
        </Label>
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[0.8rem] text-muted-foreground">
            {bulk
              ? 'One per line, or separated by commas or spaces'
              : 'Business identifier, e.g. customer-123'}
          </span>
          {state && !profileId && (
            <button
              type="button"
              onClick={switchMode}
              className="inline-flex flex-none items-center gap-1.5 rounded border-0 bg-transparent p-0 text-[0.78rem] text-muted-foreground hover:text-foreground"
            >
              {bulk ? (
                <Minus className="size-3.5" aria-hidden="true" />
              ) : (
                <ListPlus className="size-3.5" aria-hidden="true" />
              )}
              {bulk ? 'Single profile' : 'Create several'}
            </button>
          )}
        </span>
        {bulk && state ? (
          <span className="row-start-3 grid gap-1 max-[700px]:row-start-auto">
            <Textarea
              ref={bulkRef}
              id="profileIds"
              name="profileIds"
              rows={7}
              spellCheck={false}
              autoComplete="off"
              placeholder={'customer-101\ncustomer-102\ncustomer-103'}
              value={state.text}
              onChange={(e) => state.setText(e.target.value)}
              className="min-h-[168px] resize-y"
            />
            <BulkSummaryLine summary={state.summary} />
          </span>
        ) : (
          <span className="row-start-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Input
              ref={singleRef}
              id="profileId"
              name="profileId"
              defaultValue={profileId ?? initialProfileId}
              readOnly={!!profileId}
              onPaste={(e) => {
                if (!state || profileId) return
                const pasted = e.clipboardData.getData('text')
                const { ids, duplicates } = parseProfileIdList(pasted)
                if (ids.length + duplicates < 2) return
                e.preventDefault()
                state.setText(pasted)
                state.setBulk(true)
                requestAnimationFrame(() => bulkRef.current?.focus())
              }}
              className={
                profileId
                  ? 'cursor-default border-[color-mix(in_srgb,var(--border)_75%,var(--background))] bg-background text-muted-foreground focus-visible:border-[color-mix(in_srgb,var(--border)_75%,var(--background))] focus-visible:ring-0 dark:bg-background'
                  : undefined
              }
            />
            {profileId && <CopyProfileIdButton value={profileId} />}
          </span>
        )}
      </div>
      <label className="grid min-w-0 grid-rows-[auto_minmax(1rem,auto)_auto] gap-1 max-[700px]:grid-rows-none">
        <span className="text-[0.9rem] font-semibold">
          Display name{' '}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        {bulk && (
          <span className="text-[0.8rem] text-muted-foreground">Applied to every profile</span>
        )}
        <Input
          name="displayName"
          defaultValue={displayName}
          className="row-start-3 max-[700px]:row-start-auto"
        />
      </label>
      {bulk && state && state.summary.existing.length > 0 && (
        <div className="col-span-full">
          <input type="hidden" name="existing" value={state.policy} />
          <Alert>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
              <span>
                {state.summary.existing.length === 1
                  ? '1 ID already has a profile: '
                  : `${state.summary.existing.length} IDs already have profiles: `}
                {state.summary.existing.slice(0, EXISTING_SHOWN).map((id) => (
                  <code
                    key={id}
                    className="mr-1 rounded bg-[color-mix(in_srgb,var(--warning-border)_30%,transparent)] px-[5px] py-px whitespace-nowrap"
                  >
                    {id}
                  </code>
                ))}
                {state.summary.existing.length > EXISTING_SHOWN &&
                  `and ${state.summary.existing.length - EXISTING_SHOWN} more`}
              </span>
              <div
                className="inline-flex flex-none overflow-hidden rounded-md border border-border bg-card"
                role="group"
                aria-label="Existing profiles"
              >
                <button
                  type="button"
                  aria-pressed={state.policy === 'skip'}
                  className={state.policy === 'skip' ? segmentOn : segmentOff}
                  onClick={() => state.setPolicy('skip')}
                >
                  Skip them
                </button>
                <button
                  type="button"
                  aria-pressed={state.policy === 'overwrite'}
                  className={
                    (state.policy === 'overwrite' ? segmentOn : segmentOff) +
                    ' border-l border-border'
                  }
                  onClick={() => state.setPolicy('overwrite')}
                >
                  Overwrite them
                </button>
              </div>
            </div>
          </Alert>
        </div>
      )}
    </section>
  )
}

function BulkSummaryLine({ summary }: { summary: BulkSummary }) {
  if (summary.ids.length === 0) {
    return (
      <span className="mt-0.5 text-[0.8rem] text-muted-foreground">
        Paste a column from a spreadsheet, a CSV line, or type one ID per line.
      </span>
    )
  }
  const dot = <span aria-hidden="true" className="size-[3px] rounded-full bg-border" />
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[0.8rem] text-muted-foreground">
      <span className="font-semibold text-foreground">
        {summary.ids.length} {summary.ids.length === 1 ? 'ID' : 'IDs'}
      </span>
      {summary.duplicates > 0 && (
        <>
          {dot}
          <span>
            {summary.duplicates} {summary.duplicates === 1 ? 'duplicate' : 'duplicates'} ignored
          </span>
        </>
      )}
      {summary.existing.length > 0 && (
        <>
          {dot}
          <span className="text-[var(--warning-text)]">{summary.existing.length} already exist</span>
        </>
      )}
    </span>
  )
}

'use client'

import { Fragment, useRef } from 'react'
import { ListPlus, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { parseProfileIdList, type ExistingProfilePolicy } from '../../../lib/profiles/bulk-ids'
import { quietLinkClass } from '../../components/EndpointBlock'
import { Field, FieldHint, FieldLabel } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import { Note } from '../../components/ui/note'
import { Segmented, SegmentedItem } from '../../components/ui/segmented'
import { Textarea } from '../../components/ui/textarea'
import { useBulkProfile, type BulkSummary } from './BulkProfileMode'
import { CopyProfileIdButton } from './CopyProfileIdButton'
import { inlineCodeClass } from './inline-code'

const EXISTING_SHOWN = 8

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
    <section className="grid max-w-[1280px] grid-cols-2 items-start gap-x-space-4 gap-y-space-4 max-[720px]:grid-cols-1">
      <div className="grid min-w-0 gap-1.5">
        <span className="flex h-3 items-center justify-between gap-space-3">
          <FieldLabel htmlFor={bulk ? 'profileIds' : 'profileId'}>
            {bulk ? 'Profile IDs' : 'Profile ID'}
          </FieldLabel>
          {state && !profileId && (
            <button
              type="button"
              onClick={switchMode}
              className={cn(quietLinkClass, 'cursor-pointer border-0 bg-transparent p-0')}
            >
              {bulk ? (
                <Minus className="size-icon-small" aria-hidden="true" />
              ) : (
                <ListPlus className="size-icon-small" aria-hidden="true" />
              )}
              {bulk ? 'Single profile' : 'Create several'}
            </button>
          )}
        </span>
        <FieldHint id="profileId-hint">
          {bulk ? 'One per line, or separated by commas or spaces' : 'Business identifier, e.g. customer-123'}
        </FieldHint>
        {bulk && state ? (
          <>
            <Textarea
              ref={bulkRef}
              id="profileIds"
              name="profileIds"
              mono
              rows={7}
              spellCheck={false}
              autoComplete="off"
              aria-describedby="profileId-hint"
              placeholder={'customer-101\ncustomer-102\ncustomer-103'}
              value={state.text}
              onChange={(e) => state.setText(e.target.value)}
            />
            <BulkSummaryLine summary={state.summary} />
          </>
        ) : (
          <span className="flex min-w-0 gap-space-2">
            <Input
              ref={singleRef}
              id="profileId"
              name="profileId"
              mono
              aria-describedby="profileId-hint"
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
            />
            {profileId && <CopyProfileIdButton value={profileId} />}
          </span>
        )}
      </div>
      <Field
        id="displayName"
        label="Display name"
        optional
        hint={bulk ? 'Applied to every profile' : 'Shown in the profile list and in logs'}
      >
        <Input name="displayName" defaultValue={displayName} />
      </Field>
      {bulk && state && state.summary.existing.length > 0 && (
        <div className="col-span-full">
          <input type="hidden" name="existing" value={state.policy} />
          <Note
            kind="warning"
            role="alert"
            action={
              <Segmented
                aria-label="Existing profiles"
                value={state.policy}
                onValueChange={(value) => state.setPolicy(value as ExistingProfilePolicy)}
              >
                <SegmentedItem value="skip">Skip them</SegmentedItem>
                <SegmentedItem value="overwrite">Overwrite them</SegmentedItem>
              </Segmented>
            }
          >
            {state.summary.existing.length === 1
              ? '1 ID already has a profile: '
              : `${state.summary.existing.length} IDs already have profiles: `}
            {state.summary.existing.slice(0, EXISTING_SHOWN).map((id) => (
              <Fragment key={id}>
                <code className={inlineCodeClass}>{id}</code>{' '}
              </Fragment>
            ))}
            {state.summary.existing.length > EXISTING_SHOWN &&
              `and ${state.summary.existing.length - EXISTING_SHOWN} more`}
          </Note>
        </div>
      )}
    </section>
  )
}

function BulkSummaryLine({ summary }: { summary: BulkSummary }) {
  if (summary.ids.length === 0) {
    return <FieldHint>Paste a column from a spreadsheet, a CSV line, or type one ID per line.</FieldHint>
  }
  return (
    <FieldHint className="flex flex-wrap items-baseline gap-x-space-3 gap-y-space-1">
      <strong className="font-semibold text-ink">
        {summary.ids.length} {summary.ids.length === 1 ? 'ID' : 'IDs'}
      </strong>
      {summary.duplicates > 0 && (
        <span>
          {summary.duplicates} {summary.duplicates === 1 ? 'duplicate' : 'duplicates'} ignored
        </span>
      )}
      {summary.existing.length > 0 && <span>{summary.existing.length} already exist</span>}
    </FieldHint>
  )
}

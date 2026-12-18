'use client'

import { createContext, useContext, useMemo, useState } from 'react'
import { Save } from 'lucide-react'
import {
  parseProfileIdList,
  planBulkSave,
  profileCount,
  type BulkSavePlan,
  type ExistingProfilePolicy,
} from '../../../lib/profiles/bulk-ids'
import { Button } from '../../components/ui/button'

export interface BulkSummary {
  ids: string[]
  duplicates: number
  existing: string[]
  plan: BulkSavePlan
}

interface BulkProfileState {
  bulk: boolean
  setBulk: (bulk: boolean) => void
  text: string
  setText: (text: string) => void
  policy: ExistingProfilePolicy
  setPolicy: (policy: ExistingProfilePolicy) => void
  summary: BulkSummary
}

const BulkProfileContext = createContext<BulkProfileState | null>(null)

/** Null outside a new-profile page: editing one profile has no bulk mode. */
export function useBulkProfile(): BulkProfileState | null {
  return useContext(BulkProfileContext)
}

export function BulkProfileProvider({
  existingProfileIds,
  children,
}: {
  existingProfileIds: string[]
  children: React.ReactNode
}) {
  const [bulk, setBulk] = useState(false)
  const [text, setText] = useState('')
  const [policy, setPolicy] = useState<ExistingProfilePolicy>('skip')
  const existingSet = useMemo(() => new Set(existingProfileIds), [existingProfileIds])
  const summary = useMemo(() => {
    const { ids, duplicates } = parseProfileIdList(text)
    return {
      ids,
      duplicates,
      existing: ids.filter((id) => existingSet.has(id)),
      plan: planBulkSave(ids, existingSet, policy),
    }
  }, [text, existingSet, policy])
  return (
    <BulkProfileContext.Provider
      value={{ bulk, setBulk, text, setText, policy, setPolicy, summary }}
    >
      {children}
    </BulkProfileContext.Provider>
  )
}

export function bulkSaveLabel({ plan }: BulkSummary): string {
  const n = plan.save.length
  if (n === 0) return 'Create profiles'
  return `${plan.overwritten.length > 0 ? 'Save' : 'Create'} ${profileCount(n)}`
}

export function ProfileTitle({ title, bulkTitle }: { title: string; bulkTitle?: string }) {
  const state = useBulkProfile()
  return (
    <h1 className="min-w-0 [overflow-wrap:anywhere]">
      {state?.bulk && bulkTitle ? bulkTitle : title}
    </h1>
  )
}

export function SaveProfileButton({ formId }: { formId: string }) {
  const state = useBulkProfile()
  const summary = state?.bulk ? state.summary : null
  return (
    <Button
      type="submit"
      variant="primary"
      id="profile-save-button"
      form={formId}
      disabled={summary !== null && summary.plan.save.length === 0}
      className="h-9 gap-2 px-3.5"
    >
      <Save className="size-4" aria-hidden="true" />
      {summary ? bulkSaveLabel(summary) : 'Save profile'}
    </Button>
  )
}

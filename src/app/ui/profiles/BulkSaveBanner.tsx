'use client'

import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { bulkSaveMessage, type BulkSaveResult } from '../../../lib/profiles/bulk-ids'

export function BulkSaveBanner({ result }: { result: BulkSaveResult }) {
  const [open, setOpen] = useState(true)
  if (!open) return null
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-md border border-[color-mix(in_srgb,var(--success)_45%,transparent)] bg-[var(--success-tint)] px-3 py-2.5 text-[0.9rem] leading-[1.45]"
    >
      <Check className="size-4 flex-none text-[var(--success)]" aria-hidden="true" />
      <span>{bulkSaveMessage(result)}</span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => {
          setOpen(false)
          window.history.replaceState(null, '', window.location.pathname)
        }}
        className="ml-auto inline-flex border-0 bg-transparent p-0.5 text-muted-foreground hover:text-foreground"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}

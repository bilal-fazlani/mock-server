'use client'

import { useState, useTransition } from 'react'
import { Ellipsis, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from '../../components/ui/dialog'
import { InlineAlert } from '../../components/ui/note'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { clearLogsAction, countLogsAction } from './actions'

type Scope = 'matching' | 'all'

function entries(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? 'entry' : 'entries'}`
}

/**
 * The logs page's clear actions. With a search there are two: delete what the
 * search shows, or delete everything behind a stronger warning. Without one,
 * only the second.
 */
export function ClearLogsMenu({ query, onCleared }: { query: string; onCleared: () => void }) {
  const [counts, setCounts] = useState<{ matching: number; total: number } | null>(null)
  const [confirming, setConfirming] = useState<Scope | null>(null)
  const [failed, setFailed] = useState(false)
  const [deleting, startDelete] = useTransition()
  const searching = query.trim() !== ''

  const loadCounts = () => {
    setCounts(null)
    countLogsAction(query)
      .then(setCounts)
      .catch(() => setCounts(null))
  }

  const confirm = (scope: Scope) => {
    setFailed(false)
    startDelete(async () => {
      try {
        await clearLogsAction(scope, query)
        onCleared()
        setConfirming(null)
      } catch {
        setFailed(true)
      }
    })
  }

  return (
    <>
      <DropdownMenu onOpenChange={(open) => open && loadCounts()}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label="More log actions">
            <Ellipsis aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {searching && (
            <>
              <DropdownMenuItem
                disabled={counts?.matching === 0}
                onSelect={() => setConfirming('matching')}
              >
                <Trash2 aria-hidden="true" />
                {counts ? `Clear ${entries(counts.matching)} matching the search…` : 'Clear entries matching the search…'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            disabled={counts?.total === 0}
            onSelect={() => setConfirming('all')}
          >
            <Trash2 aria-hidden="true" />
            {counts ? `Clear all logs (${entries(counts.total)})…` : 'Clear all logs…'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && !deleting && setConfirming(null)}>
        <DialogContent
          aria-describedby={undefined}
          tab="warning"
          title={
            confirming === 'matching'
              ? `Delete ${counts ? entries(counts.matching) : 'the entries'} matching your search?`
              : 'Delete the entire request log?'
          }
        >
          <DialogBody>
            {confirming === 'matching' ? (
              <p className="m-0">
                This removes the entries this search shows:{' '}
                <code className="rounded-card bg-chip px-[5px] font-mono text-small [overflow-wrap:anywhere]">{query}</code>
                .{' '}
                {counts && counts.total > counts.matching
                  ? `The other ${entries(counts.total - counts.matching)} stay.`
                  : 'Entries outside the search stay.'}{' '}
                It cannot be undone.
              </p>
            ) : (
              <p className="m-0">
                This removes {counts ? `all ${entries(counts.total)}` : 'every entry'} for every profile and endpoint
                {searching ? ', not just the ones your search shows' : ''}. It cannot be undone.
              </p>
            )}
            {failed && (
              <InlineAlert role="alert">Couldn&rsquo;t delete the entries. Try again.</InlineAlert>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={deleting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="primary"
              disabled={deleting}
              onClick={() => confirming && confirm(confirming)}
            >
              {deleting
                ? 'Deleting…'
                : confirming === 'all'
                  ? 'Delete the log'
                  : `Delete ${counts ? entries(counts.matching) : 'the entries'}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

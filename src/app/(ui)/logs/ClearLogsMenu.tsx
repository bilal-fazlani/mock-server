'use client'

import { useState, useTransition } from 'react'
import { Ellipsis, Trash2, TriangleAlert } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../../components/ui/dialog'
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
          <Button type="button" variant="ghost" size="icon" aria-label="More log actions" className="size-8">
            <Ellipsis className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {searching && (
            <>
              <DropdownMenuItem
                disabled={counts?.matching === 0}
                onSelect={() => setConfirming('matching')}
              >
                <Trash2 className="size-[13px]" aria-hidden="true" />
                {counts ? `Clear ${entries(counts.matching)} matching the search` : 'Clear entries matching the search'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            variant="destructive"
            disabled={counts?.total === 0}
            onSelect={() => setConfirming('all')}
          >
            <Trash2 className="size-[13px]" aria-hidden="true" />
            {counts ? `Clear all logs (${entries(counts.total)})` : 'Clear all logs'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && !deleting && setConfirming(null)}>
        <DialogContent aria-describedby={undefined}>
          {confirming === 'matching' ? (
            <>
              <DialogTitle>
                Delete {counts ? entries(counts.matching) : 'the entries'} matching your search?
              </DialogTitle>
              <p className="m-0 text-[0.88rem] text-secondary-foreground">
                Deletes the entries this search shows:{' '}
                <code className="font-mono text-[0.82rem] text-foreground [overflow-wrap:anywhere]">{query}</code>
                .{' '}
                {counts && counts.total > counts.matching
                  ? `The other ${entries(counts.total - counts.matching)} stay.`
                  : 'Entries outside the search stay.'}{' '}
                This can&rsquo;t be undone.
              </p>
            </>
          ) : (
            <>
              <DialogTitle>Delete the entire request log?</DialogTitle>
              <div className="flex gap-2.5 rounded-md border border-[#d92d20] bg-[rgba(217,45,32,0.12)] px-3 py-2.5 text-[0.88rem] text-foreground">
                <TriangleAlert className="mt-0.5 size-4 flex-none text-[#d92d20]" aria-hidden="true" />
                <p className="m-0">
                  This deletes <strong>every</strong> log entry{counts ? ` — all ${entries(counts.total)}` : ''},
                  for every profile and endpoint
                  {searching ? ', not just the ones your search shows' : ''}. This can&rsquo;t be undone.
                </p>
              </div>
            </>
          )}
          {failed && (
            <p className="m-0 text-[0.85rem] text-[#d92d20]" role="alert">
              Couldn&rsquo;t delete the entries. Try again.
            </p>
          )}
          <div className="mt-1 flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={deleting}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => confirming && confirm(confirming)}
            >
              {deleting
                ? 'Deleting…'
                : confirming === 'all'
                  ? `Delete all ${counts ? entries(counts.total) : 'entries'}`
                  : `Delete ${counts ? entries(counts.matching) : 'entries'}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

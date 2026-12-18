'use client'

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import { Stamp } from '@/app/components/ui/stamp'
import { Table, TableBody, TableCell, TableEnd, TableHead, TableHeader, TableRow } from '@/app/components/ui/table'
import { Tag } from '@/app/components/ui/tag'
import { LAND, LEAVE, play, prefersReducedMotion } from '@/app/motion'
import type { ProfileFlash } from '../../../lib/profiles/flash'
import { loadMoreProfilesAction } from './actions'
import { isFlashNew, useProfileFlash } from './ProfileFlash'
import type { ProfileRow, ProfileRowCursor } from './list-rows'

const STAMPED_MS = 400

/**
 * Where the deleted profile's row was filed among `rows`, which run newest
 * modified first; null when that is past the rows loaded so far.
 */
export function deletedRowIndex(
  rows: ProfileRow[],
  deleted: { profileId: string; modifiedAt?: number },
  hasMore: boolean,
): number | null {
  const { modifiedAt } = deleted
  if (modifiedAt === undefined) return null
  const index = rows.findIndex((row) => row.modifiedAtMs < modifiedAt)
  if (index !== -1) return index
  return hasMore ? null : rows.length
}

/**
 * Plays what the flash reports, once. A created profile's row drops in from under
 * the table head. A deleted one is put back where it was, stamped and pulled out,
 * and the rows below close up.
 */
function useFiling(flash: ProfileFlash | null, rows: ProfileRow[], hasMore: boolean) {
  const bodyRef = useRef<HTMLTableSectionElement>(null)
  const started = useRef(false)
  const [deleted, setDeleted] = useState<{ profileId: string; index: number } | null>(null)

  useLayoutEffect(() => {
    if (!flash || started.current || !isFlashNew(flash) || prefersReducedMotion()) return
    started.current = true
    if (flash.kind === 'deleted') {
      const index = deletedRowIndex(rows, flash, hasMore)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the row must be back before the first paint
      if (index !== null) setDeleted({ profileId: flash.profileId, index })
    } else if (flash.kind === 'saved' && flash.created) {
      const index = rows.findIndex((row) => row.profileId === flash.profileId)
      const below = Array.from(bodyRef.current?.children ?? []).slice(index)
      const height = below[0]?.getBoundingClientRect().height ?? 0
      if (index === -1) return
      const options = { duration: 180, easing: LAND }
      below.forEach((row, i) =>
        play(
          row,
          [
            { transform: `translateY(${-height}px)`, ...(i === 0 && { clipPath: `inset(${height}px 0 0)` }) },
            { transform: 'none', ...(i === 0 && { clipPath: 'inset(0)' }) },
          ],
          options,
        ),
      )
    }
  }, [flash, rows, hasMore])

  const pullOut = useCallback(async (row: HTMLTableRowElement) => {
    await new Promise((resolve) => setTimeout(resolve, STAMPED_MS))
    if (!row.isConnected) return
    await play(row, [{ transform: 'none' }, { transform: 'translateX(102%)' }], {
      duration: 180,
      easing: LEAVE,
      fill: 'forwards',
    })
    const { height } = row.getBoundingClientRect()
    const below: Element[] = []
    for (let next = row.nextElementSibling; next; next = next.nextElementSibling) below.push(next)
    flushSync(() => setDeleted(null))
    for (const next of below) {
      void play(next, [{ transform: `translateY(${height}px)` }, { transform: 'none' }], {
        duration: 140,
        easing: LAND,
      })
    }
  }, [])

  return { bodyRef, deleted, pullOut }
}

function DeletedRow({
  profileId,
  onStamped,
}: {
  profileId: string
  onStamped: (row: HTMLTableRowElement) => void
}) {
  const ref = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    if (ref.current) onStamped(ref.current)
  }, [onStamped])
  return (
    <TableRow ref={ref} aria-hidden="true" data-deleted>
      <TableCell line>
        <span className="inline-flex items-center gap-x-space-3">
          <span className="font-semibold text-ink">{profileId}</span>
          <Stamp landing>deleted</Stamp>
        </span>
      </TableCell>
      <TableCell colSpan={4} data-empty />
    </TableRow>
  )
}

export function ProfileList({
  initialRows,
  initialNext,
  query,
}: {
  initialRows: ProfileRow[]
  initialNext: ProfileRowCursor | null
  query?: string
}) {
  const flash = useProfileFlash()
  const savedAt = flash && flash.kind !== 'deleted' ? flash.at : null
  const [rows, setRows] = useState(initialRows)
  const [next, setNext] = useState(initialNext)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const loadingRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const { bodyRef, deleted, pullOut } = useFiling(flash, rows, next !== null)

  const loadMore = useCallback(() => {
    if (!next || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setFailed(false)
    loadMoreProfilesAction(next, query)
      .then((page) => {
        setRows((current) => {
          const seen = new Set(current.map((row) => row.profileId))
          return [...current, ...page.rows.filter((row) => !seen.has(row.profileId))]
        })
        setNext(page.next)
      })
      .catch(() => setFailed(true))
      .finally(() => {
        loadingRef.current = false
        setLoading(false)
      })
  }, [next, query])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !next || failed) return
    const observer = new IntersectionObserver(
      (records) => {
        if (records[0]?.isIntersecting) loadMore()
      },
      { rootMargin: '200px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMore, next, failed, rows.length])

  return (
    <div className={deleted ? 'overflow-x-clip' : undefined}>
      <Table stack>
        <TableHeader>
          <tr>
            <TableHead>Profile ID</TableHead>
            <TableHead>Display name</TableHead>
            <TableHead>Modified</TableHead>
            <TableHead>Expiry</TableHead>
            <TableHead>Last used</TableHead>
          </tr>
        </TableHeader>
        <TableBody ref={bodyRef}>
          {rows.map((row, index) => {
            const marker =
              savedAt !== null && row.modifiedAtMs === savedAt
                ? row.createdAtMs === savedAt
                  ? 'new'
                  : 'updated'
                : null
            return (
              <Fragment key={row.profileId}>
                {deleted?.index === index && <DeletedRow profileId={deleted.profileId} onStamped={pullOut} />}
                <TableRow className="hover:bg-chip phone:relative">
                  <TableCell line>
                    <span className="inline-flex flex-wrap items-center gap-x-space-2 gap-y-space-1">
                      <Link
                        href={`/profiles/${encodeURIComponent(row.profileId)}`}
                        className="font-semibold text-ink no-underline phone:after:absolute phone:after:inset-0 phone:after:content-[''] hover:text-link hover:underline hover:decoration-1 hover:underline-offset-3"
                      >
                        {row.profileId}
                      </Link>
                      {marker && <Tag tone={marker === 'new' ? 'ok' : 'info'}>{marker}</Tag>}
                      {row.needsUpdate && (
                        <Tag tone="alert" problem title="Needs updating: has stale scenario selections">
                          stale
                        </Tag>
                      )}
                    </span>
                  </TableCell>
                  <TableCell line empty={!row.displayName}>{row.displayName}</TableCell>
                  <TableCell mono label="Modified" className="text-ink-muted">
                    {row.modified}
                  </TableCell>
                  <TableCell label="Expiry" empty={!row.expiry}>{row.expiry}</TableCell>
                  <TableCell
                    empty={!row.lastUsed}
                    label="Last used"
                    className="whitespace-nowrap"
                    title={row.lastUsedAt ?? 'Not used by a mocked request yet'}
                  >
                    {row.lastUsed}
                  </TableCell>
                </TableRow>
              </Fragment>
            )
          })}
          {deleted?.index === rows.length && <DeletedRow profileId={deleted.profileId} onStamped={pullOut} />}
        </TableBody>
      </Table>
      {failed ? (
        <TableEnd>
          Couldn&rsquo;t load more profiles.{' '}
          <button
            type="button"
            onClick={loadMore}
            className="cursor-pointer border-0 bg-transparent p-0 font-mono text-label text-link underline underline-offset-2"
          >
            Retry
          </button>
        </TableEnd>
      ) : next ? (
        <>
          <div data-profiles-sentinel ref={sentinelRef} className="h-px" aria-hidden="true" />
          {loading && <TableEnd>Loading more profiles…</TableEnd>}
        </>
      ) : (
        <TableEnd>{rows.length === 1 ? '1 profile shown.' : `All ${rows.length} profiles shown.`}</TableEnd>
      )}
    </div>
  )
}

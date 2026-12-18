'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Table, TableBody, TableCell, TableEnd, TableHead, TableHeader, TableRow } from '@/app/components/ui/table'
import { Tag } from '@/app/components/ui/tag'
import { loadMoreProfilesAction } from './actions'
import { useProfileFlash } from './ProfileFlash'
import type { ProfileRow, ProfileRowCursor } from './list-rows'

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
    <div>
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
        <TableBody>
          {rows.map((row) => {
            const marker =
              savedAt !== null && row.modifiedAtMs === savedAt
                ? row.createdAtMs === savedAt
                  ? 'new'
                  : 'updated'
                : null
            return (
              <TableRow key={row.profileId} className="hover:bg-chip phone:relative">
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
            )
          })}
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

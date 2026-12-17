'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { loadMoreProfilesAction } from './actions'
import { useProfileFlash } from './ProfileFlash'
import type { ProfileRow, ProfileRowCursor } from './list-rows'

const headerCell =
  'border-b border-border px-4 py-3 text-left text-[0.78rem] font-semibold tracking-[0.04em] text-muted-foreground uppercase'

const markerStyles = {
  new: {
    row: '[&>td:first-child]:[--save-marker:var(--success)]',
    badge: 'border-[color-mix(in_srgb,var(--success)_45%,transparent)] text-[var(--success)]',
    label: 'New',
  },
  updated: {
    row: '[&>td:first-child]:[--save-marker:var(--info)]',
    badge: 'border-[color-mix(in_srgb,var(--info)_45%,transparent)] text-[var(--info)]',
    label: 'Updated',
  },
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
    <div className="grid gap-2">
      <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-sm">
        <table className="w-full border-collapse text-[0.92rem]">
          <thead>
            <tr>
              <th className={headerCell}>Profile ID</th>
              <th className={headerCell}>Display name</th>
              <th className={headerCell}>Modified</th>
              <th className={headerCell}>Expiry</th>
              <th className={headerCell}>Last used</th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {rows.map((row) => {
              const marker =
                savedAt !== null && row.modifiedAtMs === savedAt
                  ? markerStyles[row.createdAtMs === savedAt ? 'new' : 'updated']
                  : null
              return (
                <tr
                  key={row.profileId}
                  className={`hover:bg-[var(--accent-tint)]${marker ? ` ${marker.row} [&>td:first-child]:shadow-[inset_3px_0_0_var(--save-marker)] [&>td:first-child]:animate-[save-marker-fade_6s_ease-in_forwards] motion-reduce:[&>td:first-child]:animate-none` : ''}`}
                >
                  <td className="border-b border-border px-4 py-3">
                    <span className="inline-flex items-center gap-2">
                      <Link href={`/ui/profiles/${encodeURIComponent(row.profileId)}`}>{row.profileId}</Link>
                      {marker && (
                        <span
                          className={`rounded-full border px-1.5 text-[0.68rem] font-semibold tracking-[0.04em] uppercase ${marker.badge}`}
                        >
                          {marker.label}
                        </span>
                      )}
                      {row.needsUpdate && (
                        <span
                          className="inline-flex items-center text-[var(--warning-text)]"
                          role="img"
                          aria-label="Needs updating: has stale scenario selections"
                          title="Needs updating: has stale scenario selections"
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </svg>
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="border-b border-border px-4 py-3">{row.displayName ?? '—'}</td>
                  <td className="border-b border-border px-4 py-3 font-mono text-[0.8rem] text-secondary-foreground">
                    {row.modified}
                  </td>
                  <td className="border-b border-border px-4 py-3 text-secondary-foreground">
                    {row.expiry ?? '—'}
                  </td>
                  <td
                    className="border-b border-border px-4 py-3 whitespace-nowrap text-secondary-foreground"
                    title={row.lastUsedAt ?? 'Not used by a mocked request yet'}
                  >
                    {row.lastUsed ?? '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {failed ? (
        <p className="text-center text-xs text-muted-foreground">
          Couldn&rsquo;t load more profiles.{' '}
          <button
            type="button"
            onClick={loadMore}
            className="border-0 bg-transparent p-0 text-xs text-foreground underline underline-offset-2"
          >
            Retry
          </button>
        </p>
      ) : next ? (
        <>
          <div data-profiles-sentinel ref={sentinelRef} className="h-px" aria-hidden="true" />
          {loading && <p className="text-center text-xs text-muted-foreground">Loading more profiles…</p>}
        </>
      ) : rows.length > initialRows.length ? (
        <p className="text-center text-xs text-muted-foreground">All {rows.length} profiles shown.</p>
      ) : null}
    </div>
  )
}

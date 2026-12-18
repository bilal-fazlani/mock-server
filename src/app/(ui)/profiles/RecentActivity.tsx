'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Button } from '../../components/ui/button'
import { Table } from '../../components/ui/table'
import { Count } from '../../components/ui/tag'
import type { LogLabels } from '../logs/labels'
import { LogDayDivider, LogRow, LogTableHeader } from '../logs/LogRow'
import { logsHref, withLogSearchFilter } from '../logs/search'
import { useTimeZone } from '../logs/use-time-zone'
import type { LogSummaryView } from '../logs/types'

const POLL_INTERVAL_MS = 2000
const LIMIT = 10

export function RecentActivity({
  profileId,
  initialEntries,
  labels,
}: {
  profileId: string
  initialEntries: LogSummaryView[]
  labels?: LogLabels
}) {
  const [entries, setEntries] = useState(initialEntries)
  const zone = useTimeZone()
  const showSystem = Object.keys(labels?.systemLabels ?? {}).length > 1
  const entriesRef = useRef(entries)
  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

  useEffect(() => {
    const timer = setInterval(() => {
      const newest = entriesRef.current[0]?.logId
      const params = new URLSearchParams({ profile: profileId, limit: String(LIMIT) })
      if (newest) params.set('since', newest)
      // No `include=full`, so the endpoint answers with the summary projection:
      // no request payload, response reduced to `{ status }`. That is all a
      // collapsed LogRow reads — it fetches the full entry itself on expand.
      fetch(`/api/logs?${params}`)
        .then((res) => res.json())
        .then((data: { entries: LogSummaryView[] }) => {
          if (data.entries.length === 0) return
          setEntries((current) => {
            const known = new Set(current.map((e) => e.logId))
            const fresh = data.entries.filter((e) => !known.has(e.logId))
            return fresh.length === 0 ? current : [...fresh, ...current].slice(0, LIMIT)
          })
        })
        .catch(() => {})
    }, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [profileId])

  return (
    <section aria-labelledby="recent-activity-heading">
      <h2
        id="recent-activity-heading"
        className="mt-space-6 mb-space-3 flex flex-wrap items-baseline gap-space-2 font-mono text-section"
      >
        Recent activity
        <Count className="text-[13px]" data-logs-timezone>
          Times in {zone.label}
        </Count>
        <Button asChild size="sm" className="ml-auto tracking-normal">
          <Link href={logsHref(withLogSearchFilter('', 'profile', profileId))}>View all logs</Link>
        </Button>
      </h2>
      {entries.length === 0 ? (
        <p className="m-0 text-small text-ink-muted">
          No requests logged for this profile yet — activity from the last 24 hours shows up here
          live.
        </p>
      ) : (
        <div className="max-h-[calc(100vh-180px)] min-w-0 overflow-y-auto">
          <Table stack className="table-fixed">
            <LogTableHeader showSystem={showSystem} showProfile={false} zoneLabel={zone.label} />
            <tbody>
              {entries.map((entry, index) => (
                <Fragment key={entry.logId}>
                  <LogDayDivider
                    entry={entry}
                    previous={entries[index - 1]}
                    timeZone={zone.id}
                    showSystem={showSystem}
                    showProfile={false}
                  />
                  <LogRow
                    entry={entry}
                    {...labels}
                    showSystem={showSystem}
                    showProfile={false}
                    timeZone={zone.id}
                  />
                </Fragment>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </section>
  )
}

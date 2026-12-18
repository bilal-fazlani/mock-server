'use client'

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { ClearLogsMenu } from './ClearLogsMenu'
import { LogDayDivider, LogRow, LogTableHeader } from './LogRow'
import {
  appendOlder,
  atTop,
  bufferPending,
  flushToTail,
  mergeTail,
  OLDER_PAGE_SIZE,
  PENDING_CAP,
} from './list-state'
import type { LogSummaryView } from './types'
import { Page } from '../../components/Page'
import { Button, ButtonDot } from '../../components/ui/button'
import { DocsLink } from '../../components/DocsLink'
import { EmptyState } from '../../components/ui/empty-state'
import { menuItemClass, menuListClass } from '../../components/ui/menu-list'
import { InlineAlert } from '../../components/ui/note'
import { Search } from '../../components/ui/search'
import { Table, TableEnd } from '../../components/ui/table'
import { cn } from '../../../lib/utils'
import type { LogLabels } from './labels'
import {
  invalidLogFilters,
  LOG_SEARCH_IS_VALUES,
  LOG_SEARCH_KEYS,
  logSearchApiParams,
  logsHref,
  parseLogSearch,
  withLogSearchFilter,
  type LogSearchKey,
} from './search'
import { useTimeZone } from './use-time-zone'

const POLL_INTERVAL_MS = 2000
const SEARCH_DEBOUNCE_MS = 300
const NO_NAMESPACES: string[] = []
const MAX_SUGGESTIONS = 8

export interface ProfileOption {
  profileId: string
  displayName?: string
}

export interface EndpointOption {
  name: string
  displayName: string
  method: string
  path: string
}

export interface LogFilterOptions extends Partial<LogLabels> {
  profiles: ProfileOption[]
  endpoints: EndpointOption[]
}

export function LogsView({
  initialEntries,
  options,
  initialQuery = '',
}: {
  initialEntries: LogSummaryView[]
  options: LogFilterOptions
  initialQuery?: string
}) {
  const [entries, setEntries] = useState<LogSummaryView[]>(initialEntries)
  const [pending, setPending] = useState<LogSummaryView[]>([])
  const [text, setText] = useState(initialQuery)
  const [applied, setApplied] = useState(initialQuery)
  const [paused, setPaused] = useState(false)
  const [browsing, setBrowsing] = useState(false)
  const [atFloor, setAtFloor] = useState(false)
  const [capped, setCapped] = useState(false)

  const zone = useTimeZone()
  const namespaces = options.keyNamespaces ?? NO_NAMESPACES
  const search = useMemo(() => parseLogSearch(applied, namespaces), [applied, namespaces])

  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const entriesRef = useRef(entries)
  const pendingRef = useRef(pending)
  const browsingRef = useRef(browsing)
  const loadingOlderRef = useRef(false)
  useEffect(() => {
    entriesRef.current = entries
  }, [entries])
  useEffect(() => {
    pendingRef.current = pending
  }, [pending])
  useEffect(() => {
    browsingRef.current = browsing
  }, [browsing])

  useEffect(() => {
    const timer = setTimeout(() => setApplied(text.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    window.history.replaceState(null, '', logsHref(applied))
  }, [applied])

  const applyNow = useCallback((next: string) => {
    setText(next)
    setApplied(next.trim())
  }, [])

  const addFilter = useCallback(
    (key: LogSearchKey, value: string | undefined) =>
      applyNow(withLogSearchFilter(text, key, value, namespaces)),
    [applyNow, text, namespaces],
  )

  const query = useCallback(
    (extra?: { since?: string; before?: string }) => {
      const params = logSearchApiParams(search)
      if (extra?.since) params.set('since', extra.since)
      if (extra?.before) {
        params.set('before', extra.before)
        params.set('limit', String(OLDER_PAGE_SIZE))
      }
      return `/api/logs?${params}`
    },
    [search],
  )
  // Filter change: full refetch, reset to tail.
  useEffect(() => {
    let cancelled = false
    fetch(query())
      .then((res) => res.json())
      .then((data: { entries: LogSummaryView[] }) => {
        if (cancelled) return
        setEntries(data.entries)
        setPending([])
        setBrowsing(false)
        setAtFloor(false)
        setCapped(false)
        scrollRef.current?.scrollTo({ top: 0 })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [query])

  // Live poll: prepend in tail mode, buffer in browse mode.
  useEffect(() => {
    if (paused) return
    let cancelled = false
    const timer = setInterval(() => {
      const newest = entriesRef.current[0]?.logId
      fetch(query({ since: newest }))
        .then((res) => res.json())
        .then((data: { entries: LogSummaryView[] }) => {
          if (cancelled) return
          if (data.entries.length === 0) return
          if (browsingRef.current) {
            const known = new Set(entriesRef.current.map((e) => e.logId))
            setPending((current) => bufferPending(current, data.entries, known))
          } else {
            setEntries((current) => mergeTail(current, data.entries))
          }
        })
        .catch(() => {})
    }, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [query, paused])

  const loadOlder = useCallback(() => {
    if (loadingOlderRef.current || atFloor || capped) return
    const oldest = entriesRef.current[entriesRef.current.length - 1]?.logId
    if (!oldest) return
    loadingOlderRef.current = true
    fetch(query({ before: oldest }))
      .then((res) => res.json())
      .then((data: { entries: LogSummaryView[] }) => {
        if (!browsingRef.current) return
        if (data.entries.length < OLDER_PAGE_SIZE) setAtFloor(true)
        if (data.entries.length > 0) {
          setEntries((current) => {
            const { rows, capped: hitCap } = appendOlder(current, data.entries)
            if (hitCap) setCapped(true)
            return rows
          })
        }
      })
      .catch(() => {})
      .finally(() => {
        loadingOlderRef.current = false
      })
  }, [query, atFloor, capped])

  // Infinite scroll: load older when the sentinel enters view.
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || atFloor || capped) return
    const observer = new IntersectionObserver(
      (records) => {
        if (records[0]?.isIntersecting) loadOlder()
      },
      { root: scrollRef.current, rootMargin: '200px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadOlder, atFloor, capped, entries.length])

  const onScroll = useCallback(() => {
    const top = scrollRef.current?.scrollTop ?? 0
    const nowBrowsing = !atTop(top)
    setBrowsing(nowBrowsing)
    // Returning to the top snaps back to the bounded tail (the next poll trims
    // via mergeTail). Clear the floor/cap markers so the sentinel re-arms —
    // otherwise a stale "Beginning of logs"/"Showing latest 500" sticks and
    // infinite scroll stays dead for the session.
    if (!nowBrowsing) {
      setAtFloor(false)
      setCapped(false)
    }
  }, [])

  const jumpToLatest = useCallback(() => {
    setEntries((current) => flushToTail(current, pendingRef.current))
    setPending([])
    setBrowsing(false)
    setAtFloor(false)
    setCapped(false)
    scrollRef.current?.scrollTo({ top: 0 })
  }, [])

  const showSystem = Object.keys(options.systemLabels ?? {}).length > 1

  return (
    <Page
      title="Request logs"
      count={<span data-logs-timezone>Times in {zone.label}</span>}
      actions={
        <>
          <Button
            type="button"
            aria-pressed={!paused}
            onClick={() => setPaused(!paused)}
            title={paused ? 'Resume live updates' : 'Pause live updates'}
          >
            <ButtonDot on={!paused} />
            {paused ? 'Paused' : 'Live'}
          </Button>
          <ClearLogsMenu
            query={applied}
            onCleared={() => {
              setEntries([])
              setPending([])
              setBrowsing(false)
              setAtFloor(false)
              setCapped(false)
            }}
          />
        </>
      }
    >
      <div className="flex min-w-0 flex-col gap-space-4">
        <LogSearchBox value={text} onChange={setText} onSubmit={applyNow} options={options} />

        {invalidLogFilters(search).map((problem) => (
          <InlineAlert key={problem} role="status">
            {problem}
          </InlineAlert>
        ))}

        {pending.length > 0 && (
          <Button type="button" size="sm" className="self-center" onClick={jumpToLatest}>
            <ArrowUp aria-hidden="true" />
            {pending.length >= PENDING_CAP ? `${PENDING_CAP}+` : pending.length} new
          </Button>
        )}

        {entries.length === 0 ? (
          applied ? (
            <EmptyState title="No log entries match this search." />
          ) : (
            <EmptyState title="No log entries yet">
              Send a request to the mock server and it shows up here.{' '}
              <DocsLink topic="firstRequest">Send your first request</DocsLink>
            </EmptyState>
          )
        ) : (
          <div
            className="max-h-[calc(100vh-260px)] min-w-0 overflow-y-auto"
            data-logs-scroll
            ref={scrollRef}
            onScroll={onScroll}
          >
            <Table stack className="table-fixed">
              <LogTableHeader showSystem={showSystem} zoneLabel={zone.label} />
              <tbody>
                {entries.map((entry, index) => (
                  <Fragment key={entry.logId}>
                    <LogDayDivider
                      entry={entry}
                      previous={entries[index - 1]}
                      timeZone={zone.id}
                      showSystem={showSystem}
                    />
                    <LogRow
                      entry={entry}
                      systemLabels={options.systemLabels}
                      systemPorts={options.systemPorts}
                      scenarioLabels={options.scenarioLabels}
                      endpointLabels={options.endpointLabels}
                      endpointRoutes={options.endpointRoutes}
                      resolverScenarios={options.resolverScenarios}
                      captureSelectorLabels={options.captureSelectorLabels}
                      showSystem={showSystem}
                      onFilter={addFilter}
                      timeZone={zone.id}
                    />
                  </Fragment>
                ))}
              </tbody>
            </Table>
            {capped ? (
              <TableEnd>Showing latest 500. Narrow your search to see older entries.</TableEnd>
            ) : atFloor ? (
              <TableEnd>Beginning of logs.</TableEnd>
            ) : (
              <div data-logs-sentinel ref={sentinelRef} className="h-px" aria-hidden="true" />
            )}
          </div>
        )}
      </div>
    </Page>
  )
}

interface Suggestion {
  label: string
  hint?: string
  insert: string
}

/** Whether the query uses filter syntax, which the box then sets in mono. */
function usesFilters(value: string, namespaces: readonly string[]): boolean {
  const parsed = parseLogSearch(value, namespaces)
  return Object.keys(parsed.filters).length > 0 || parsed.scopedKey !== undefined
}

function suggestionsFor(value: string, options: LogFilterOptions): Suggestion[] {
  const tokenStart = value.search(/\S*$/)
  const token = value.slice(tokenStart)
  const before = value.slice(0, tokenStart)
  const colon = token.indexOf(':')
  if (colon === -1) {
    const partial = token.toLowerCase()
    const filterKeys = LOG_SEARCH_KEYS.filter((key) => key.startsWith(partial)).map((key) => ({
      label: `${key}:`,
      hint: KEY_HINTS[key],
      insert: `${before}${key}:`,
    }))
    const namespaceKeys = (options.keyNamespaces ?? [])
      .filter((namespace) => namespace.toLowerCase().startsWith(partial))
      .map((namespace) => ({
        label: `${namespace}:`,
        hint: `a captured ${namespace} key`,
        insert: `${before}${namespace}:`,
      }))
    return [...filterKeys, ...namespaceKeys]
  }
  const key = token.slice(0, colon).toLowerCase()
  const partial = token.slice(colon + 1).toLowerCase()
  const values = valueSuggestions(key, options, before)
  return values
    .filter(
      (v) => v.value.toLowerCase().includes(partial) || (v.hint?.toLowerCase().includes(partial) ?? false),
    )
    .slice(0, MAX_SUGGESTIONS)
    .map((v) => ({
      label: v.value,
      hint: v.hint,
      insert: `${before}${key}:${v.value} `,
    }))
}

/** Known values for one filter, for the suggestion list. */
function valueSuggestions(
  key: string,
  options: LogFilterOptions,
  before: string,
): Array<{ value: string; hint?: string }> {
  switch (key) {
    case 'status':
      return ['2xx', '3xx', '4xx', '5xx'].map((value) => ({ value }))
    case 'method':
      return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((value) => ({ value }))
    case 'is':
      return LOG_SEARCH_IS_VALUES.map((value) => ({ value }))
    case 'scenario':
      return scenarioSuggestions(options.scenarioLabels ?? {}, parseLogSearch(before).filters.endpoint)
    case 'endpoint':
      return options.endpoints.map((e) => ({ value: e.name, hint: `${e.method} ${e.path}` }))
    case 'profile':
      return options.profiles.map((p) => ({ value: p.profileId, hint: p.displayName }))
    case 'system':
      return Object.entries(options.systemLabels ?? {}).map(([value, hint]) => ({ value, hint }))
    default:
      return []
  }
}

/**
 * Scenario slugs with the names they go by, narrowed to one endpoint's when the
 * search already names one. A slug like `default` repeats across endpoints.
 */
function scenarioSuggestions(
  scenarioLabels: Record<string, string>,
  endpoint: string | undefined,
): Array<{ value: string; hint?: string }> {
  const names = new Map<string, Set<string>>([['passthrough', new Set(['Passthrough'])]])
  for (const [key, label] of Object.entries(scenarioLabels)) {
    const [, endpointSlug, slug] = key.split('/')
    if (endpoint && endpointSlug !== endpoint) continue
    names.set(slug, (names.get(slug) ?? new Set()).add(label))
  }
  return [...names].map(([value, labels]) => ({ value, hint: [...labels].join(', ') }))
}

const KEY_HINTS: Record<LogSearchKey, string> = {
  status: '404, 4xx',
  method: 'GET, POST',
  endpoint: 'an endpoint',
  scenario: 'the scenario that served it',
  profile: 'a profile ID',
  key: 'a captured or looked-up key, like ord-42',
  system: 'a system',
  is: 'error, unmatched, admin',
  log: 'a log ID',
  trace: 'a trace ID',
}

function LogSearchBox({
  value,
  onChange,
  onSubmit,
  options,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  options: LogFilterOptions
}) {
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [navigated, setNavigated] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const suggestions = open ? suggestionsFor(value, options) : []

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const pick = (s: Suggestion) => {
    onChange(s.insert)
    if (s.insert.endsWith(' ')) onSubmit(s.insert)
    setHighlight(0)
    setNavigated(false)
    inputRef.current?.focus()
  }

  return (
    <div ref={wrapRef} className="min-w-0">
      <Search
        ref={inputRef}
        aria-label="Search logs"
        placeholder="Search path, profile, log ID… or status:4xx"
        mono={value.trim() === '' || usesFilters(value, options.keyNamespaces ?? NO_NAMESPACES)}
        value={value}
        onClear={() => {
          onSubmit('')
          setOpen(false)
        }}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setHighlight(0)
          setNavigated(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && suggestions.length > 0) {
            e.preventDefault()
            setNavigated(true)
            setHighlight((h) => (h + 1) % suggestions.length)
          } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
            e.preventDefault()
            setNavigated(true)
            setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length)
          } else if (e.key === 'Tab' && suggestions.length > 0) {
            e.preventDefault()
            pick(suggestions[highlight] ?? suggestions[0])
          } else if (e.key === 'Enter') {
            e.preventDefault()
            if (navigated && suggestions[highlight]) {
              pick(suggestions[highlight])
            } else {
              onSubmit(value)
              setOpen(false)
            }
          } else if (e.key === 'Escape' && open && suggestions.length > 0) {
            e.preventDefault()
            setOpen(false)
          }
        }}
      >
        {suggestions.length > 0 && (
          <div className={cn(menuListClass, 'absolute top-[calc(100%+6px)] left-0 z-30 flex max-h-[340px] w-max max-w-[380px] flex-col')} role="listbox">
            {suggestions.map((s, i) => (
              <button
                key={s.insert}
                type="button"
                role="option"
                aria-selected={i === highlight}
                className={cn(menuItemClass, 'grid grid-cols-1 gap-px border-0', i === highlight ? 'bg-chip' : 'bg-transparent hover:bg-chip')}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
              >
                <span className="min-w-0 font-mono text-small [overflow-wrap:anywhere]">{s.label}</span>
                {s.hint && <span className="min-w-0 font-mono text-label text-ink-muted [overflow-wrap:anywhere]">{s.hint}</span>}
              </button>
            ))}
          </div>
        )}
      </Search>
    </div>
  )
}

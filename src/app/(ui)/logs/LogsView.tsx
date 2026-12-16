'use client'

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, Ellipsis, Search, Trash2, TriangleAlert } from 'lucide-react'
import { clearLogsAction } from './actions'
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
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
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

const comboMenuClass =
  'absolute left-0 top-[calc(100%+6px)] z-30 flex max-h-[340px] w-max min-w-full max-w-[380px] flex-col gap-0.5 overflow-y-auto rounded-lg border border-border bg-card p-1.5 shadow-[var(--shadow-card),0_12px_28px_-10px_rgba(0,0,0,0.7)]'
const comboOptionClass =
  'grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-px rounded-sm border border-transparent bg-transparent px-[9px] py-1.5 text-left hover:border-border hover:bg-background'
const comboOptionLabelClass = 'min-w-0 text-[0.85rem] font-medium text-foreground [overflow-wrap:anywhere]'
const comboOptionSubClass =
  'col-start-1 min-w-0 font-mono text-[0.72rem] text-muted-foreground [overflow-wrap:anywhere]'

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
  const clearFormRef = useRef<HTMLFormElement>(null)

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
  const clearScope = search.filters.profile

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <LogSearchBox value={text} onChange={setText} onSubmit={applyNow} options={options} />
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-[0.8rem] text-secondary-foreground hover:text-foreground before:size-2 before:rounded-full before:content-[''] ${paused ? 'before:bg-muted-foreground' : 'before:bg-[var(--success)] before:animate-pulse'}`}
            title={paused ? 'Resume live updates' : 'Pause live updates'}
          >
            {paused ? 'Paused' : 'Live'}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="More log actions"
                className="size-8"
              >
                <Ellipsis className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => {
                  const what = clearScope ? `every log entry for ${clearScope}` : 'every log entry'
                  if (window.confirm(`Delete ${what}? This can't be undone.`))
                    clearFormRef.current?.requestSubmit()
                }}
              >
                <Trash2 className="size-[13px]" aria-hidden="true" />
                {clearScope ? `Clear logs for ${clearScope}` : 'Clear all logs'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <form
            ref={clearFormRef}
            action={clearLogsAction}
            className="hidden"
            onSubmit={() => {
              setEntries([])
              setPending([])
              setBrowsing(false)
              setAtFloor(false)
              setCapped(false)
            }}
          >
            {clearScope && <input type="hidden" name="profileId" value={clearScope} />}
          </form>
        </div>
      </div>

      {invalidLogFilters(search).map((problem) => (
        <p
          key={problem}
          className="m-0 flex items-center gap-1.5 text-[0.82rem] text-[var(--warning-text)]"
          role="status"
        >
          <TriangleAlert className="size-3.5 flex-none" aria-hidden="true" />
          {problem}
        </p>
      ))}

      {pending.length > 0 && (
        <Button
          type="button"
          size="sm"
          className="self-center my-1 rounded-full border border-transparent bg-primary text-primary-foreground text-xs font-semibold hover:bg-[var(--primary-hover)]"
          onClick={jumpToLatest}
        >
          <ArrowUp className="size-[13px]" aria-hidden="true" />
          {pending.length >= PENDING_CAP ? `${PENDING_CAP}+` : pending.length} new
        </Button>
      )}

      {entries.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-6 py-6 text-center text-muted-foreground">
          {applied
            ? 'No log entries match this search.'
            : 'No log entries yet — send a request to the mock server.'}
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <LogTableHeader showSystem={showSystem} zoneLabel={zone.label} />
          <div
            className="flex max-h-[calc(100vh-210px)] flex-col overflow-y-auto [&>*]:shrink-0"
            data-logs-scroll
            ref={scrollRef}
            onScroll={onScroll}
          >
            {entries.map((entry, index) => (
              <Fragment key={entry.logId}>
                <LogDayDivider entry={entry} previous={entries[index - 1]} timeZone={zone.id} />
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
            {capped ? (
              <p className="px-3.5 py-3 text-center text-xs text-muted-foreground">
                Showing latest 500 — narrow your search to see older entries.
              </p>
            ) : atFloor ? (
              <p className="px-3.5 py-3 text-center text-xs text-muted-foreground">Beginning of logs.</p>
            ) : (
              <div data-logs-sentinel ref={sentinelRef} className="h-px" aria-hidden="true" />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

interface Suggestion {
  label: string
  hint?: string
  insert: string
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
    <div ref={wrapRef} className="relative min-w-[280px] flex-1 basis-[420px]">
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        type="search"
        aria-label="Search logs"
        placeholder="Search path, profile, log ID… or filter: status:4xx profile:a"
        autoComplete="off"
        spellCheck={false}
        value={value}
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
        className="h-9 bg-card pl-8 font-mono text-[0.82rem] dark:bg-card"
      />
      {suggestions.length > 0 && (
        <div className={comboMenuClass} role="listbox">
          {suggestions.map((s, i) => (
            <button
              key={s.insert}
              type="button"
              role="option"
              aria-selected={i === highlight}
              className={`${comboOptionClass} ${i === highlight ? 'border-border bg-background' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
            >
              <span className={`${comboOptionLabelClass} font-mono`}>{s.label}</span>
              {s.hint && <span className={comboOptionSubClass}>{s.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

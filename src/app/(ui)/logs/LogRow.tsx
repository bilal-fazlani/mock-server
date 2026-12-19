'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronRight, CircleCheck, CircleX, Copy, TriangleAlert, UserRound } from 'lucide-react'
import Link from 'next/link'
import { formatTimestamp } from '../../../lib/format'
import type { ValidationIssues, ValidationResult } from '../../../lib/logs/store'
import type { ProfileChange } from '../../../lib/profiles/changes'
import { Tag, type TagTone } from '../../components/ui/tag'
import { Button } from '../../components/ui/button'
import { CodeBlock, CodeBlockLoading } from '../../components/ui/code-block'
import { KeyValue, KeyValueRow } from '../../components/ui/key-value'
import { Pair } from '../../components/ui/pair'
import { quietLinkClass } from '../../components/EndpointBlock'
import { TableCell, TableDivider, TableHead, TableRow } from '../../components/ui/table'
import { cn } from '../../../lib/utils'
import { systemOrigin } from '../system-origin'
import { profileWasMissing } from './profile-presence'
import { ProfileChanges } from './ProfileChanges'
import type { LogSearchKey } from './search'
import type { LogBodyHtml, LogDetailResponse, LogEntryView, LogSummaryView } from './types'

/** How many columns the log table has, for the rows that span all of them. */
export function logColumnCount(showSystem: boolean, showProfile = true): number {
  return 6 + (showSystem ? 1 : 0) + (showProfile ? 1 : 0)
}

/** The table's column header row; the table itself is the list's, so it can own the scroll. */
export function LogTableHeader({
  showSystem,
  showProfile = true,
  zoneLabel,
}: {
  showSystem: boolean
  showProfile?: boolean
  zoneLabel: string
}) {
  const head = 'sticky top-0 z-10 bg-card'
  return (
    <thead>
      <tr>
        <TableHead className={cn(head, 'w-[34px]')}>
          <span className="sr-only">Open</span>
        </TableHead>
        <TableHead className={cn(head, 'w-[112px]')} title={`Times in ${zoneLabel}`}>
          Time
        </TableHead>
        <TableHead className={cn(head, 'w-[64px]')}>Status</TableHead>
        <TableHead className={cn(head, 'w-[84px]')}>Method</TableHead>
        <TableHead className={cn(head, showSystem ? 'w-[22%]' : 'w-[26%]')}>Path</TableHead>
        {showSystem && <TableHead className={cn(head, 'w-[11%]')}>System</TableHead>}
        <TableHead className={cn(head, showProfile && 'w-[32%]')}>Endpoint · outcome</TableHead>
        {showProfile && <TableHead className={head}>Profile</TableHead>}
      </tr>
    </thead>
  )
}

/**
 * A divider row above the first entry of each day in `timeZone`. Rows show only
 * the time of day, and the log spans midnight even at its 24-hour default.
 */
export function LogDayDivider({
  entry,
  previous,
  timeZone,
  showSystem = false,
  showProfile = true,
}: {
  entry: LogSummaryView
  previous: LogSummaryView | undefined
  timeZone?: string
  showSystem?: boolean
  showProfile?: boolean
}) {
  const day = formatTimestamp(new Date(entry.ts), timeZone).slice(0, 10)
  if (previous && formatTimestamp(new Date(previous.ts), timeZone).slice(0, 10) === day) return null
  return <TableDivider name={day} colSpan={logColumnCount(showSystem, showProfile)} />
}

const filterValueClass =
  'min-w-0 max-w-full truncate border-0 bg-transparent p-0 text-left text-inherit hover:underline hover:underline-offset-2'

const lineCell = 'overflow-hidden whitespace-nowrap'

export function LogRow({
  entry,
  systemLabels = {},
  systemPorts = {},
  scenarioLabels = {},
  endpointLabels = {},
  endpointRoutes = {},
  resolverScenarios = [],
  captureSelectorLabels = {},
  showSystem = false,
  showProfile = true,
  onFilter,
  defaultExpanded = false,
  initialDetail,
  initialBodyHtml,
  timeZone,
}: {
  entry: LogSummaryView
  systemLabels?: Record<string, string>
  /** Each system's port, by slug, so a copied cURL targets the port the request arrived on. */
  systemPorts?: Record<string, number>
  scenarioLabels?: Record<string, string>
  /** Keyed `system/endpoint`. */
  endpointLabels?: Record<string, string>
  endpointRoutes?: Record<string, { method: string; path: string }>
  resolverScenarios?: string[]
  captureSelectorLabels?: Record<string, string>
  showSystem?: boolean
  showProfile?: boolean
  /** Narrows the list to this row's value; omitted where the row isn't part of a filterable list. */
  onFilter?: (key: LogSearchKey, value: string) => void
  defaultExpanded?: boolean
  initialDetail?: LogEntryView
  initialBodyHtml?: LogBodyHtml
  /** Browser zone to render `ts` in. Omitted on the server render, which uses UTC. */
  timeZone?: string
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [sliding, setSliding] = useState<'out' | 'in' | null>(null)
  const drawer = useRef<HTMLDivElement>(null)
  const [typed, setTyped] = useState(false)
  const toggle = () => {
    setSliding(expanded ? 'in' : 'out')
    setTyped(false)
    setExpanded(!expanded)
  }
  const [copied, setCopied] = useState(false)
  const [detail, setDetail] = useState<LogEntryView | null>(initialDetail ?? null)
  const [bodyHtml, setBodyHtml] = useState<LogBodyHtml>(initialBodyHtml ?? {})
  const [detailError, setDetailError] = useState(false)

  // Not onAnimationEnd: with no animation to run it never fires, and a closed entry would stay on the page.
  useEffect(() => {
    if (!sliding) return
    let cancelled = false
    const running = drawer.current?.getAnimations() ?? []
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
      if (!cancelled) setSliding(null)
    })
    return () => {
      cancelled = true
    }
  }, [sliding])

  // Fetch the full entry (payloads) the first time the row opens.
  useEffect(() => {
    if (!expanded || detail || detailError) return
    let cancelled = false
    fetch(`/api/logs/${encodeURIComponent(entry.logId)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('not_found'))))
      .then((data: LogDetailResponse) => {
        if (cancelled) return
        setDetail(data.entry)
        setTyped(true)
        setBodyHtml(data.bodyHtml ?? {})
      })
      .catch(() => {
        if (!cancelled) setDetailError(true)
      })
    return () => {
      cancelled = true
    }
  }, [expanded, detail, detailError, entry.logId])

  const profileMissing = profileWasMissing(entry)
  const at = new Date(entry.ts)
  const time = formatTimestamp(at, timeZone).slice(11)
  // The UTC value stays reachable on hover so a row can be matched against the
  // JSON console logs, which emit `@timestamp` in UTC.
  const timeTitle = `${formatTimestamp(at)} UTC`
  const systemLabel = entry.system ? (systemLabels[entry.system] ?? entry.system) : undefined
  const scenarioLabel = (scenario: string) =>
    entry.system && entry.endpoint
      ? (scenarioLabels[scenarioLabelKey(entry.system, entry.endpoint, scenario)] ?? scenario)
      : scenario
  const endpointLabel = entry.endpoint
    ? (endpointLabels[`${entry.system}/${entry.endpoint}`] ?? entry.endpoint)
    : undefined
  const status = entry.response?.status
  const schemaTag = closedSchemaTag(entry.trace.validation, entry.error?.code)

  const filterButton = (
    key: LogSearchKey,
    value: string,
    children: ReactNode,
    className = '',
    title?: string,
  ) =>
    onFilter ? (
      <button
        type="button"
        className={cn(filterValueClass, className)}
        title={title ?? `Show only ${key}:${value}`}
        onClick={(e) => {
          e.stopPropagation()
          onFilter(key, value)
        }}
      >
        {children}
      </button>
    ) : (
      <span className={cn('min-w-0 truncate', className)} title={title}>
        {children}
      </span>
    )

  // An admin entry has nothing to expand to unless it recorded a profile save's changes.
  const expandable = entry.kind !== 'admin' || (entry.trace.profileChanges?.length ?? 0) > 0
  const columns = logColumnCount(showSystem, showProfile)

  return (
    <>
      <TableRow
        link={expandable}
        data-state={expanded ? 'open' : 'closed'}
        className={cn('group', expanded && 'bg-chip')}
        onClick={expandable ? toggle : undefined}
        title={expandable ? undefined : entry.logId}
      >
        <TableCell data-toggle className="pr-0 text-ink-muted">
          {expandable && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={expanded ? 'Close the entry' : 'Open the entry'}
              className="flex size-icon items-center justify-center border-0 bg-transparent p-0 text-ink-muted"
              onClick={(e) => {
                e.stopPropagation()
                toggle()
              }}
            >
              <ChevronRight className={cn('size-icon-small transition-[rotate] duration-180 ease-land', expanded && 'rotate-90')} aria-hidden="true" />
            </button>
          )}
        </TableCell>
        <TableCell mono className={cn(lineCell, 'text-ink-muted tabular-nums')} title={timeTitle}>
          {time}
        </TableCell>
        {entry.kind === 'admin' ? (
          <>
            <TableCell className="text-ink-muted">—</TableCell>
            <TableCell className={lineCell}>
              {filterButton('is', 'admin', <Tag tone="outline">admin</Tag>, 'flex')}
            </TableCell>
            <TableCell line className={cn(lineCell, 'truncate')}>
              {entry.trace.profileCreated ? 'profile created' : entry.trace.adminAction?.replaceAll('_', ' ')}
            </TableCell>
            {showSystem && <TableCell data-empty />}
            <TableCell line className={cn(lineCell, 'truncate text-ink-muted')}>
              {entry.trace.adminEndpoint
                ? endpointLabelBySlug(endpointLabels, entry.trace.adminEndpoint)
                : entry.trace.profileChanges && !entry.trace.profileCreated
                  ? changesSummary(entry.trace.profileChanges, endpointLabels)
                  : null}
            </TableCell>
          </>
        ) : (
          <>
            {status !== undefined ? (
              <TableCell className={lineCell}>
                {filterButton('status', String(status), <Tag tone={statusTone(status)}>{status}</Tag>, 'flex')}
              </TableCell>
            ) : (
              <TableCell empty />
            )}
            <TableCell className={lineCell}>
              {entry.method && filterButton('method', entry.method, <Tag>{entry.method}</Tag>, 'flex')}
            </TableCell>
            <TableCell
              mono
              line
              className={cn(lineCell, 'truncate')}
              title={`${entry.path ?? ''}${entry.query ?? ''}`}
            >
              {entry.path}
              <span className="text-ink-muted">{entry.query}</span>
            </TableCell>
            {showSystem && (
              <TableCell className={cn(lineCell, 'text-ink-muted')}>
                {entry.system && systemLabel && filterButton('system', entry.system, systemLabel, 'block')}
              </TableCell>
            )}
            <TableCell line className={lineCell}>
              <span className="flex min-w-0 items-center gap-1 phone:flex-wrap">
                {entry.endpoint &&
                  endpointLabel &&
                  filterButton('endpoint', entry.endpoint, endpointLabel, 'shrink-0 text-ink-muted')}
                {entry.endpoint && endpointLabel && (entry.error || entry.trace.scenario) && (
                  <span className="shrink-0 text-ink-muted" aria-hidden="true">
                    ·
                  </span>
                )}
                {!entry.error &&
                  entry.trace.scenario &&
                  filterButton(
                    'scenario',
                    entry.trace.scenario === 'real' ? 'passthrough' : entry.trace.scenario,
                    entry.trace.resolver
                      ? `${entry.trace.resolver.slug} → ${scenarioLabel(entry.trace.scenario)}`
                      : entry.trace.scenario === 'real'
                        ? 'passthrough'
                        : scenarioLabel(entry.trace.scenario),
                    'text-ink',
                  )}
                {entry.error && (
                  <Tag tone="alert" problem title={entry.error.code} className="ml-1">
                    {entry.error.code.replaceAll('_', ' ')}
                  </Tag>
                )}
                {schemaTag && <span className="ml-1 flex shrink-0">{schemaTag}</span>}
              </span>
            </TableCell>
          </>
        )}
        {showProfile && !entry.profileId && <TableCell empty end />}
        {showProfile && entry.profileId && (
          <TableCell mono end className={cn(lineCell, 'phone:max-w-[60%] phone:overflow-visible')}>
            <span className="flex min-w-0 items-center gap-1">
              {entry.profileId &&
                filterButton(
                  'profile',
                  entry.profileId,
                  entry.profileId,
                  profileMissing ? 'text-ink-muted line-through' : '',
                  profileMissing
                    ? `No profile "${entry.profileId}" exists — handled by the unmocked-user policy. Click to show only its requests.`
                    : undefined,
                )}
              {entry.profileId && !profileMissing && (
                <Link
                  href={`/profiles/${encodeURIComponent(entry.profileId)}`}
                  className="tap-target flex-none text-ink-muted opacity-0 group-hover:opacity-100 hover:text-link focus-visible:opacity-100 phone:opacity-100"
                  title={`Open profile ${entry.profileId}`}
                  aria-label={`Open profile ${entry.profileId}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ArrowUpRight className="size-icon-small" aria-hidden="true" />
                </Link>
              )}
            </span>
          </TableCell>
        )}
      </TableRow>
      {(expanded || sliding === 'in') && expandable && (
        <tr data-slot="table-detail">
          <td colSpan={columns} className="border-b border-solid border-edge p-0">
            <div
              ref={drawer}
              data-sliding={sliding ?? undefined}
              inert={!expanded}
              className={cn(
                'grid',
                sliding && 'content-end items-end overflow-clip',
                sliding === 'out' && 'animate-pull-out',
                sliding === 'in' && 'animate-push-in',
              )}
            >
              <div
                className={cn(
                  'min-w-0 pt-space-3 pr-space-2 pb-space-4 pl-[34px] phone:px-0',
                  sliding && 'min-h-0',
                )}
              >
                {detail ? (
                  <LogDetail
                    entry={detail}
                    bodyHtml={bodyHtml}
                    typed={typed}
                    copied={copied}
                    setCopied={setCopied}
                    captureSelectorLabels={captureSelectorLabels}
                    scenarioLabels={scenarioLabels}
                    endpointLabels={endpointLabels}
                    endpointRoutes={endpointRoutes}
                    resolverScenarios={resolverScenarios}
                    port={entry.system ? systemPorts[entry.system] : undefined}
                  />
                ) : detailError ? (
                  <p className="m-0 font-sans text-small text-ink-muted">Entry no longer available.</p>
                ) : (
                  <CodeBlockLoading lines={4} label="Loading the entry" />
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

/** A status code's Tag tone: what the caller received, whether a mock or a real failure sent it. */
function statusTone(status: number): TagTone {
  if (status >= 400) return 'alert'
  if (status >= 300) return 'pick'
  if (status >= 200) return 'ok'
  return 'neutral'
}

/**
 * The one schema Tag a closed row carries: the worst problem in short form, or
 * `schema ok` when every side that was checked matched, or nothing when no side
 * was checked. A side whose failure is already the row's error says nothing more.
 */
function closedSchemaTag(validation: ValidationTrace, errorCode?: string): ReactNode {
  const alerts = validationAlerts(validation, errorCode)
  if (alerts.length > 0) {
    const worst = alerts.find((alert) => alert.result === 'failed') ?? alerts[0]
    const title = alerts.map((alert) => validationSentence(alert.side, alert.result, alert.issues?.total)).join('\n')
    return worst.result === 'failed' ? (
      <Tag tone="alert" title={title}>
        <CircleX aria-hidden="true" />
        {worst.side} invalid
      </Tag>
    ) : (
      <Tag tone="pick" title={title}>
        <TriangleAlert aria-hidden="true" />
        {worst.side} drift
      </Tag>
    )
  }
  if (errorCode && SCHEMA_ERROR_SIDES[errorCode]) return null
  const matched = VALIDATION_SIDES.filter((side) => validation?.[side] === 'ok')
  if (matched.length === 0) return null
  const sides = matched.length === 2 ? 'Request and response match' : `${capitalize(matched[0])} matches`
  return (
    <Tag title={`${sides} the endpoint schema`}>
      <CircleCheck aria-hidden="true" />
      schema ok
    </Tag>
  )
}

function validationSentence(side: ValidationSide, result: 'failed' | 'drift_warning', total?: number): string {
  const count = total ? ` — ${total} issue${total === 1 ? '' : 's'}` : ''
  return result === 'failed'
    ? `${capitalize(side)} doesn't match the endpoint schema${count}`
    : `${capitalize(side)} drifted from the endpoint schema — a warning only, nothing was blocked${count}`
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

const labelClass = 'font-mono text-label text-ink-muted'

function LogDetail({
  entry,
  bodyHtml = {},
  typed,
  copied,
  setCopied,
  captureSelectorLabels,
  scenarioLabels,
  endpointLabels,
  endpointRoutes,
  resolverScenarios,
  port,
}: {
  entry: LogEntryView
  bodyHtml?: LogBodyHtml
  typed?: boolean
  copied: boolean
  setCopied: (v: boolean) => void
  captureSelectorLabels: Record<string, string>
  scenarioLabels: Record<string, string>
  endpointLabels: Record<string, string>
  endpointRoutes: Record<string, { method: string; path: string }>
  resolverScenarios: string[]
  port: number | undefined
}) {
  const trace = entry.trace
  const scenario = scenarioView(entry, scenarioLabels)
  const timing = timingView(entry)
  const metaTiming = entry.response ? null : timing
  const captureSelector = (namespace: string) =>
    entry.system && entry.endpoint
      ? captureSelectorLabels[captureSelectorLabelKey(entry.system, entry.endpoint, namespace)]
      : undefined
  const schemaErrorSide = entry.error ? SCHEMA_ERROR_SIDES[entry.error.code] : undefined
  const showError =
    entry.kind === 'request' && !!entry.error && !(schemaErrorSide && trace.validation?.[schemaErrorSide])
  const hasFacts =
    showError ||
    trace.profileResolution ||
    scenario ||
    trace.captures?.length ||
    trace.upstream ||
    metaTiming ||
    entry.traceId
  const hasBodies = entry.request || entry.response
  return (
    <div className="grid min-w-0 gap-space-3">
      {trace.profileChanges && trace.profileChanges.length > 0 && (
        <>
          <span className={labelClass}>{trace.profileCreated ? 'created with' : 'changed'}</span>
          <ProfileChanges
            changes={trace.profileChanges}
            created={trace.profileCreated}
            labels={{ endpointLabels, endpointRoutes, scenarioLabels, resolverScenarios }}
          />
        </>
      )}

      <div className="@container min-w-0">
        <div
          className={cn(
            'grid min-w-0 items-start gap-x-space-6 gap-y-space-3',
            hasFacts && hasBodies && '@min-[1200px]:grid-cols-[minmax(0,380px)_minmax(0,1fr)]',
          )}
        >
          {hasFacts && (
            <KeyValue>
              {showError && entry.error && (
                <KeyValueRow label="Error">
                  <span title={entry.error.code}>{entry.error.message}</span>
                </KeyValueRow>
              )}
              {trace.profileResolution && (
                <KeyValueRow label="Profile ID" icon={<UserRound aria-hidden="true" />}>
                  <ProfileResolutionValue
                    resolution={trace.profileResolution}
                    profileId={entry.profileId}
                    missing={profileWasMissing(entry)}
                  />
                </KeyValueRow>
              )}
              {scenario && (
                <KeyValueRow label="Scenario">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {scenario.name}{' '}
                    <span className="text-ink-muted" title={scenario.explanation}>
                      · {scenario.reason}
                    </span>
                  </span>
                  {scenario.change && (
                    <Link href={scenario.change.href} className={quietLinkClass}>
                      {scenario.change.label}
                      <ArrowUpRight className="size-icon-small" aria-hidden="true" />
                    </Link>
                  )}
                </KeyValueRow>
              )}
              {trace.captures && trace.captures.length > 0 && (
                <KeyValueRow label="Captured">
                  {trace.captures.map((c) => (
                    <Pair key={`${c.namespace}:${c.key}`} place={c.namespace} title={captureSelector(c.namespace)}>
                      {c.key}
                    </Pair>
                  ))}
                </KeyValueRow>
              )}
              {trace.upstream && (
                <KeyValueRow label="Upstream" mono>
                  {upstreamBaseUrl(trace.upstream.url)}
                </KeyValueRow>
              )}
              {metaTiming && (
                <KeyValueRow label={capitalize(metaTiming.label)} mono>
                  {metaTiming.value}
                </KeyValueRow>
              )}
              {entry.traceId && (
                <KeyValueRow label="Trace" mono>
                  <span title="Trace ID from the caller's traceparent / x-request-id header">{entry.traceId}</span>
                </KeyValueRow>
              )}
            </KeyValue>
          )}

          {hasBodies && (
            <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] items-start gap-x-space-4 gap-y-space-3">
              {entry.request && (
                <PayloadBlock
                  side="request"
                  payload={entry.request}
                  html={bodyHtml.request}
                  typed={typed}
                  validation={trace.validation?.request}
                  issues={trace.validation?.issues?.request}
                />
              )}
              {entry.response && (
                <PayloadBlock
                  side="response"
                  payload={entry.response}
                  meta={timing?.value}
                  html={bodyHtml.response}
                  typed={typed}
                  validation={trace.validation?.response}
                  issues={trace.validation?.issues?.response}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-x-space-3 gap-y-space-2">
        <code className="font-mono text-small text-ink-muted">{entry.logId}</code>
        {entry.kind === 'request' && (
          <Button
            type="button"
            size="sm"
            className="ml-auto"
            onClick={() => {
              void navigator.clipboard.writeText(buildCurl(entry, port)).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              })
            }}
          >
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy as cURL'}
          </Button>
        )}
      </div>
    </div>
  )
}

type ValidationTrace = LogEntryView['trace']['validation']

type ValidationSide = 'request' | 'response'

const VALIDATION_SIDES: ValidationSide[] = ['request', 'response']

/** Errors that only report a failed schema check, which that side's label line already shows in full. */
const SCHEMA_ERROR_SIDES: Record<string, ValidationSide> = {
  request_schema_invalid: 'request',
  response_schema_invalid: 'response',
}

interface ValidationAlert {
  side: ValidationSide
  result: 'failed' | 'drift_warning'
  issues?: ValidationIssues
}

/**
 * The sides worth flagging on a collapsed row: a check that ran and found
 * something. `ok` and unchecked stay silent — a row that says nothing about
 * validation is a row with nothing to say.
 */
function validationAlerts(validation: ValidationTrace, errorCode?: string): ValidationAlert[] {
  return VALIDATION_SIDES.flatMap((side) => {
    const result = validation?.[side]
    if (result !== 'failed' && result !== 'drift_warning') return []
    if (errorCode && SCHEMA_ERROR_SIDES[errorCode] === side) return []
    return [{ side, result, issues: validation?.issues?.[side] }]
  })
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/** A side's schema result on its label line: a Tag with an icon and a word, the sentence on hover. */
function SchemaTag({ side, result, total }: { side: ValidationSide; result: ValidationResult; total?: number }) {
  if (result === 'ok') {
    return (
      <Tag title={`${capitalize(side)} matches the endpoint schema`}>
        <CircleCheck aria-hidden="true" />
        matches schema
      </Tag>
    )
  }
  const title = validationSentence(side, result, total)
  if (result === 'failed') {
    return (
      <Tag tone="alert" title={title}>
        <CircleX aria-hidden="true" />
        {total ? plural(total, 'schema issue') : 'fails schema'}
      </Tag>
    )
  }
  return (
    <Tag tone="pick" title={title}>
      <TriangleAlert aria-hidden="true" />
      {total ? `drift · ${plural(total, 'issue')}` : 'drift'}
    </Tag>
  )
}

const issueLine =
  'flex min-w-0 flex-wrap items-center gap-x-space-2 gap-y-space-1 border-b border-solid border-rule pt-[5px] pb-1 font-sans text-small text-ink'

function ValidationIssueList({ side, issues }: { side: ValidationSide; issues: ValidationIssues }) {
  const list = issues.list ?? []
  const hidden = issues.total - list.length
  if (list.length === 0 && hidden <= 0) return null
  return (
    <ul
      aria-label={`${capitalize(side)} schema issues`}
      className="m-0 grid min-w-0 list-none border-t border-solid border-rule p-0"
    >
      {list.map((issue, i) => (
        <li key={`${side}:${issue.path}:${issue.message}:${i}`} className={issueLine}>
          <IssuePath path={issue.path} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{issue.message}</span>
        </li>
      ))}
      {hidden > 0 && (
        <li className={cn(issueLine, 'font-mono text-label leading-5 text-ink-muted')}>
          +{hidden} more {hidden === 1 ? 'issue' : 'issues'}
        </li>
      )}
    </ul>
  )
}

/**
 * An issue path is either a body path (`$.amount`), one segment, or a parameter
 * path prefixed with its place (`query/limit`), two. A body path always leads
 * with `$`, so the two never collide.
 */
function IssuePath({ path }: { path: string }) {
  const param = /^(path|query|header)\/(.+)$/.exec(path)
  return param ? <Pair place={param[1]}>{param[2]}</Pair> : <Pair>{path}</Pair>
}

/** The profile a request resolved to, linked while it exists; crossed out when it named nothing. */
function ProfileName({ id, missing, title }: { id: string; missing: boolean; title?: string }) {
  if (missing) {
    return (
      <span className="font-mono text-small text-ink-muted line-through" title={title}>
        {id}
      </span>
    )
  }
  return (
    <Link href={`/profiles/${encodeURIComponent(id)}`} className="tap-target font-mono text-small" title={title}>
      {id}
    </Link>
  )
}

function ProfileResolutionValue({
  resolution,
  profileId,
  missing = false,
}: {
  resolution: NonNullable<LogEntryView['trace']['profileResolution']>
  profileId?: string
  /** The resolved ID matched no stored profile, so it names nothing. */
  missing?: boolean
}) {
  const id = profileId ?? resolution.value
  const missingTitle = missing ? `No profile "${id}" exists` : undefined

  if (resolution.via === 'direct') {
    return (
      <ProfileName
        id={id}
        missing={missing}
        title={missingTitle ? `${resolution.selector}\n${missingTitle}` : resolution.selector}
      />
    )
  }

  return (
    <>
      <Pair place={resolution.via.namespace} title={resolution.selector}>
        {resolution.value}
      </Pair>
      <span role="img" aria-label="resolved to" className="inline-flex flex-none text-ink-muted">
        <ArrowRight className="size-icon-small" aria-hidden="true" />
      </span>
      <ProfileName id={id} missing={missing} title={missingTitle} />
    </>
  )
}

function PayloadBlock({
  side,
  payload,
  meta,
  html,
  typed,
  validation,
  issues,
}: {
  side: ValidationSide
  payload: { body: unknown; truncated: boolean; status?: number }
  meta?: string
  /** Highlighted markup from the detail route; absent until it arrives, or for string bodies. */
  html?: string
  /** Types the body on: it has just loaded. */
  typed?: boolean
  /** This side's schema check; absent when none ran. */
  validation?: ValidationResult
  issues?: ValidationIssues
}) {
  const label = capitalize(side)
  const hasBody = payload.body !== null && payload.body !== undefined
  // A bodiless side still has something to show: a failed check on its query or
  // headers, or the response's duration, which the closed row doesn't carry.
  if (!hasBody && !validation && !meta) return null
  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="flex min-w-0 flex-wrap items-center gap-x-space-3 gap-y-space-2">
        <span className={labelClass}>{meta ? `${label} · ${meta}` : label}</span>
        {validation && <SchemaTag side={side} result={validation} total={issues?.total} />}
        {validation === 'drift_warning' && (
          <span className="font-sans text-small text-ink-muted">A warning only. Nothing was blocked.</span>
        )}
        {payload.truncated && <Tag tone="outline">truncated</Tag>}
      </span>
      {issues && <ValidationIssueList side={side} issues={issues} />}
      {hasBody ? (
        <CodeBlock
          code={typeof payload.body === 'string' ? payload.body : JSON.stringify(payload.body, null, 2)}
          html={html}
          placeholders={false}
          typed={typed}
        />
      ) : (
        <p className="m-0 font-sans text-small text-ink-muted">No body.</p>
      )}
    </div>
  )
}

function buildCurl(entry: LogEntryView, port: number | undefined): string {
  const query = entry.query ?? ''
  // A redacted parameter is stored as `[REDACTED]`; without -g curl reads the
  // brackets as a URL glob and refuses the command.
  const globOff = query.includes('[') ? ' -g' : ''
  const parts = [`curl${globOff} -X ${entry.method ?? 'GET'} '${systemOrigin(port)}${entry.path}${query}'`]
  const contentType = entry.request?.headers['content-type']
  if (contentType) parts.push(`-H 'content-type: ${contentType}'`)
  if (entry.request?.body != null) {
    const body =
      typeof entry.request.body === 'string'
        ? entry.request.body
        : JSON.stringify(entry.request.body)
    parts.push(`-d '${body.replaceAll("'", "'\\''")}'`)
  }
  return parts.join(' \\\n  ')
}

function scenarioLabelKey(system: string, endpoint: string, scenario: string): string {
  return `${system}/${endpoint}/${scenario}`
}

function captureSelectorLabelKey(system: string, endpoint: string, namespace: string): string {
  return `${system}/${endpoint}/${namespace}`
}

function upstreamBaseUrl(url: string): string {
  try {
    return new URL(url).origin
  } catch {
    return url
  }
}

/** An endpoint's name from its slug alone, as admin entries carry no system. */
function endpointLabelBySlug(endpointLabels: Record<string, string>, slug: string): string {
  const key = Object.keys(endpointLabels).find((k) => k.endsWith(`/${slug}`))
  return key ? endpointLabels[key] : slug
}

/** What a change is to, in the words the profile page uses. */
function changeSubject(change: ProfileChange, endpointLabels: Record<string, string>): string {
  if (change.field === 'displayName') return 'Display name'
  if (change.field === 'ttl') return 'Expiry'
  return change.endpoint ? endpointLabelBySlug(endpointLabels, change.endpoint) : 'Scenario'
}

/**
 * Which things a save changed, by name, for the collapsed row: the same shape
 * however many there are. The values themselves are in the expanded entry.
 */
function changesSummary(
  changes: ProfileChange[],
  endpointLabels: Record<string, string>,
): string {
  return changes.map((change) => changeSubject(change, endpointLabels)).join(', ')
}

interface ScenarioView {
  name: string
  /** Why this scenario, in a few words. */
  reason: string
  /** The same, as a full sentence for the tooltip. */
  explanation: string
  /** Where the pick that chose it can be changed or read. */
  change?: { href: string; label: string }
}

/** What the request served and why, or null when no scenario was chosen. */
function scenarioView(entry: LogEntryView, scenarioLabels: Record<string, string>): ScenarioView | null {
  const { trace } = entry
  if (!trace.scenarioSource) return null
  // An unmatched request is forwarded without a scenario ever being chosen.
  if (!trace.scenario && trace.scenarioSource !== 'unmatched_policy') return null
  const label =
    !trace.scenario || trace.scenario === 'real'
      ? 'Passthrough'
      : entry.system && entry.endpoint
        ? (scenarioLabels[scenarioLabelKey(entry.system, entry.endpoint, trace.scenario)] ?? trace.scenario)
        : trace.scenario
  const name = trace.resolver ? `${trace.resolver.slug} → ${label}` : label
  const profilePage =
    entry.profileId && !profileWasMissing(entry)
      ? { href: `/profiles/${encodeURIComponent(entry.profileId)}`, label: 'Change' }
      : undefined
  const globalMocks = { href: '/global-mocks', label: 'Change' }
  const environment = { href: '/environment', label: 'See setting' }
  switch (trace.scenarioSource) {
    case 'pin':
      return {
        name,
        reason: "profile's pick",
        explanation: 'This profile explicitly selects this scenario for the endpoint.',
        change: profilePage,
      }
    case 'sequence': {
      const step = trace.sequence
      return {
        name,
        reason: step ? `sequence step ${step.step} of ${step.of}, call ${step.served}` : 'sequence',
        explanation:
          'This profile uses a scenario sequence: each call serves the next step, and the last step repeats.',
        change: profilePage,
      }
    }
    case 'implicit':
      return trace.profileResolution
        ? {
            name,
            reason: 'default, nothing picked',
            explanation: "This profile doesn't pick a scenario for this endpoint, so the default served.",
            change: profilePage,
          }
        : {
            name,
            reason: 'default, no global pick',
            explanation: 'No global mock is set for this endpoint, so the default served.',
            change: globalMocks,
          }
    case 'global':
      return {
        name,
        reason: 'global mock',
        explanation: 'The global mock set for this endpoint chose this scenario.',
        change: globalMocks,
      }
    case 'unmocked_policy':
      return {
        name,
        reason: 'no such profile, UNMOCKED_USERS',
        explanation: 'No profile has this ID, so the UNMOCKED_USERS setting chose what to serve.',
        change: environment,
      }
    case 'unmatched_policy':
      return {
        name,
        reason: 'no endpoint matched, UNMATCHED_ENDPOINTS',
        explanation: 'No endpoint matched, so the UNMATCHED_ENDPOINTS setting forwarded the request to the real system.',
        change: environment,
      }
  }
}

function timingView(entry: LogEntryView): { label: 'duration' | 'timing'; value: string } | null {
  if (entry.durationMs === undefined) return null
  if (entry.trace.upstream) {
    return {
      label: 'timing',
      value: `total ${entry.durationMs} ms · upstream ${entry.trace.upstream.durationMs} ms`,
    }
  }
  return { label: 'duration', value: `${entry.durationMs} ms` }
}


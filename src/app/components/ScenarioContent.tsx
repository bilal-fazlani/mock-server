import type { ScenarioView } from '../(ui)/catalog/scenario-view'
import { CodeBlock, CodeBlockLoading } from './ui/code-block'
import { KeyValue, KeyValueRow } from './ui/key-value'
import { InlineAlert } from './ui/note'

/** Stands in for {@link ScenarioContent} while the view is still being fetched. */
export function ScenarioContentSkeleton({ fileName }: { fileName?: string }) {
  return <CodeBlockLoading label="Loading response" fileName={fileName} />
}

export function ScenarioContent({
  scenario,
  typed,
}: {
  scenario: ScenarioView
  /** Types the code on, where this replaces the skeleton. */
  typed?: boolean
}) {
  if (scenario.kind === 'passthrough') {
    return (
      <div className="grid gap-space-2">
        <p className="m-0 font-sans text-small text-ink-muted">
          Forwards each request to the base URL in <code className="font-mono">{scenario.baseUrlEnv}</code>.
        </p>
        {[...(scenario.url == null ? [scenario.baseUrlEnv] : []), ...(scenario.clientIdentityUnset ?? [])].map((name) => (
          <InlineAlert key={name}>
            <code className="font-mono">{name}</code> is not set. Requests will fail.
          </InlineAlert>
        ))}
      </div>
    )
  }

  if (scenario.kind === 'resolver') {
    return (
      <div className="grid gap-space-2">
        <p className="m-0 font-sans text-small text-ink-muted">
          Resolved at request time by <code className="font-mono">{scenario.slug}.mjs</code>.
        </p>
        <CodeBlock code={scenario.code} html={scenario.html} fileName={`${scenario.slug}.mjs`} typed={typed} />
      </div>
    )
  }

  if (scenario.kind === 'error') {
    return <InlineAlert>{scenario.message}</InlineAlert>
  }

  return <FixtureContent fileName={`${scenario.slug}.json`} json={scenario.json} html={scenario.html} typed={typed} />
}

function FixtureContent({
  fileName,
  json,
  html,
  typed,
}: {
  fileName: string
  json: string
  html: string
  typed?: boolean
}) {
  const fixture = parseFixtureJson(json)
  const body = (fixture && JSON.stringify(fixture.body, null, 2)) ?? ''
  const headers = fixture && isRecord(fixture.headers) ? Object.entries(fixture.headers) : []

  return (
    <div className="grid gap-space-3">
      {headers.length > 0 && (
        <KeyValue aria-label="Response headers">
          {headers.map(([name, value]) => (
            <KeyValueRow key={name} label={name} mono>
              {formatHeaderValue(value)}
            </KeyValueRow>
          ))}
        </KeyValue>
      )}
      <CodeBlock code={body} html={html} fileName={fileName} typed={typed} />
    </div>
  )
}

export function parseFixtureJson(json: string): Record<string, unknown> | null {
  try {
    const fixture = JSON.parse(json) as unknown
    return isRecord(fixture) ? fixture : null
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function formatHeaderValue(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

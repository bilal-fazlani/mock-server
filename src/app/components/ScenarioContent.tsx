import type { ScenarioView } from '../(ui)/catalog/scenario-view'
import { CodeBlock, CodeBlockLoading } from './ui/code-block'
import { InlineAlert } from './ui/note'

/** Stands in for {@link ScenarioContent} while the view is still being fetched. */
export function ScenarioContentSkeleton({ fileName }: { fileName?: string }) {
  return <CodeBlockLoading label="Loading response" fileName={fileName} />
}

export function ScenarioContent({ scenario }: { scenario: ScenarioView }) {
  if (scenario.kind === 'passthrough') {
    return (
      <div className="grid gap-1">
        <p className="m-0 font-mono text-small">
          Passthrough - {scenario.url ?? `(env ${scenario.baseUrlEnv} not set)`}
        </p>
        {(scenario.clientIdentityUnset ?? []).map((name) => (
          <InlineAlert key={name} className="font-mono">
            {name} is not set — requests will fail.
          </InlineAlert>
        ))}
      </div>
    )
  }

  if (scenario.kind === 'resolver') {
    return (
      <div className="grid gap-2">
        <p className="m-0 font-mono text-small text-ink-muted">
          Resolved at request time by <code>{scenario.slug}.mjs</code>
        </p>
        <CodeBlock code={scenario.code} html={scenario.html} fileName={`${scenario.slug}.mjs`} />
      </div>
    )
  }

  if (scenario.kind === 'error') {
    return <InlineAlert>{scenario.message}</InlineAlert>
  }

  return <FixtureContent json={scenario.json} html={scenario.html} />
}

function FixtureContent({ json, html }: { json: string; html: string }) {
  const fixture = parseFixtureJson(json)
  const body = (fixture && JSON.stringify(fixture.body, null, 2)) ?? ''

  const headers = fixture && isRecord(fixture.headers) ? Object.entries(fixture.headers).map(([name, value]) => [name, formatHeaderValue(value)] as const) : []

  return (
    <div className="grid gap-3">
      {headers.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <dl className="flex flex-wrap gap-1.5">
              {headers.map(([name, value]) => (
                <div
                  key={name}
                  className="inline-flex min-w-0 items-center overflow-hidden rounded-card border border-edge bg-card font-mono text-small"
                >
                  <dt className="inline-flex min-h-[28px] min-w-0 items-center border-r border-edge bg-chip px-2.5 py-1">
                    <code className="font-semibold text-ink">{name}</code>
                  </dt>
                  <dd className="inline-flex min-h-[28px] min-w-0 items-center px-2.5 py-1">
                    <code className="text-ink [overflow-wrap:anywhere]">{value}</code>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
      <CodeBlock code={body} html={html} />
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

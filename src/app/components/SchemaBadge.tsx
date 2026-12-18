import { ShieldCheck } from 'lucide-react'
import { Tag } from '@/app/components/ui/tag'

/**
 * Tag shown for endpoints that carry a schema (`_schema.json` or a system
 * `_spec` operation), i.e. whose requests — declared parameters and body —
 * and response bodies are validated at runtime.
 */
export function SchemaBadge() {
  return (
    <Tag
      tone="info"
      title="Requests (parameters and body) and response bodies are validated against a schema"
    >
      <ShieldCheck aria-hidden="true" />
      schema verified
    </Tag>
  )
}

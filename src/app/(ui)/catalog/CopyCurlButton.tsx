'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import type { EndpointRequestExample } from '../../../lib/catalog/request-example'
import { Button } from '../../components/ui/button'
import { systemOrigin } from '../system-origin'

export function CopyCurlButton({ example, port }: { example: EndpointRequestExample; port: number }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(buildCurl(example, port)).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy as cURL'}
    </Button>
  )
}

function buildCurl(example: EndpointRequestExample, port: number): string {
  const parts = [
    `curl -X ${example.method} '${systemOrigin(port)}${example.path}${example.search}'`,
  ]
  for (const [name, value] of Object.entries(example.headers)) {
    parts.push(`-H '${name}: ${value}'`)
  }
  if (example.body) {
    parts.push(`-H 'content-type: application/json'`)
    parts.push(`-d '${JSON.stringify(example.body, null, 2)}'`)
  }
  return parts.join(' \\\n  ')
}

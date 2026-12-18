"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { pullCarbon } from "../../motion"
import { splitPlaceholders } from "./code-placeholders"

const codeBlockClass =
  "min-w-0 rounded-card border border-solid border-edge bg-card text-ink"

const preClass =
  "[&_pre]:m-0 [&_pre]:overflow-x-auto [&_pre]:rounded-card [&_pre]:px-space-3 [&_pre]:font-mono [&_pre]:text-code [&_pre]:whitespace-pre [&_pre]:text-ink [&_pre]:ruled-lines [&_pre]:code-scroll"

function CodeBlockHead({ name, children }: { name: string; children?: React.ReactNode }) {
  return (
    <div
      data-slot="code-block-head"
      className="flex items-center gap-space-2 border-b-2 border-solid border-red px-space-3 pt-[9px] pb-[7px] font-mono text-label leading-none font-semibold text-ink"
    >
      <span className="min-w-0 truncate">{name}</span>
      {children}
    </div>
  )
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable")
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    const textarea = document.createElement("textarea")
    textarea.value = value
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    document.body.append(textarea)
    textarea.select()
    const copied = document.execCommand("copy")
    textarea.remove()
    return copied
  }
}

function CopyCodeButton({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = React.useState(false)
  React.useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={copied ? `Copied ${name}` : `Copy ${name}`}
      title={copied ? "Copied" : "Copy"}
      className="-mt-[6px] -mr-2 -mb-[5px] ml-auto"
      onClick={async (e) => {
        const block = e.currentTarget.closest('[data-slot="code-block"]')
        if (!(await copyText(code))) return
        setCopied(true)
        void pullCarbon(block)
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </Button>
  )
}

function PlainCode({ code, placeholders }: { code: string; placeholders: boolean }) {
  if (!placeholders) {
    return (
      <pre>
        <code>{code}</code>
      </pre>
    )
  }
  return (
    <pre>
      <code>
        {splitPlaceholders(code).map((part, i) =>
          part.placeholder ? (
            <span key={i} data-placeholder="" className="bg-manila text-tab-ink">
              {part.text}
            </span>
          ) : (
            part.text
          )
        )}
      </code>
    </pre>
  )
}

/**
 * Code typed on a ruled card. `html` is `highlight()`'s markup for `code`;
 * without it the code is shown plain. A block with a `fileName` has a header
 * with a copy button, which copies `code` as written. `placeholders={false}`
 * leaves `{{…}}` unmarked, for code that is not a template, such as a logged body.
 * `typed` types the code on a line at a time, where it replaces a `CodeBlockLoading`.
 */
function CodeBlock({
  code,
  html,
  fileName,
  placeholders = true,
  typed = false,
  className,
  style,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  code: string
  html?: string
  fileName?: string
  placeholders?: boolean
  typed?: boolean
}) {
  const lines = { "--lines": code.split("\n").length, ...style } as React.CSSProperties
  const body = cn(preClass, typed && "[&_code]:block [&_code]:animate-type-on")
  return (
    <div
      data-slot="code-block"
      className={cn(codeBlockClass, className)}
      style={typed ? lines : style}
      {...props}
    >
      {fileName != null && (
        <CodeBlockHead name={fileName}>
          <CopyCodeButton code={code} name={fileName} />
        </CodeBlockHead>
      )}
      {html != null ? (
        <div className={body} dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className={body}>
          <PlainCode code={code} placeholders={placeholders} />
        </div>
      )}
    </div>
  )
}

/** The ruled card before its code is typed on: it breathes, and holds still under reduced motion. */
function CodeBlockLoading({
  fileName,
  lines = 6,
  label = "Loading",
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  fileName?: string
  lines?: number
  label?: string
}) {
  return (
    <div
      data-slot="code-block"
      data-state="loading"
      role="status"
      aria-label={label}
      className={cn(codeBlockClass, className)}
      {...props}
    >
      {fileName != null && <CodeBlockHead name={fileName} />}
      <div
        aria-hidden="true"
        className={cn(
          preClass,
          "[&_pre]:animate-breathe [&_pre]:text-transparent [&_pre]:select-none motion-reduce:[&_pre]:animate-none"
        )}
      >
        <pre>{Array.from({ length: lines }, () => ".").join("\n")}</pre>
      </div>
    </div>
  )
}

export { CodeBlock, CodeBlockLoading }

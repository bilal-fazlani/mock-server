import * as React from "react"
import { TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

/** A labelled control: label, optional hint, the control, then an error sentence when invalid. */
function Field({
  label,
  optional = false,
  hint,
  error,
  errorId,
  htmlFor,
  className,
  children,
}: {
  label: React.ReactNode
  optional?: boolean
  hint?: React.ReactNode
  error?: React.ReactNode
  errorId?: string
  htmlFor?: string
  className?: string
  children: React.ReactNode
}) {
  const Root = htmlFor ? "div" : "label"
  return (
    <Root data-slot="field" className={cn("grid min-w-0 gap-1.5", className)}>
      <FieldLabel htmlFor={htmlFor}>
        {label}
        {optional && <span className="text-ink-muted"> (optional)</span>}
      </FieldLabel>
      {hint && <FieldHint>{hint}</FieldHint>}
      {children}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Root>
  )
}

function FieldLabel({
  htmlFor,
  className,
  children,
}: {
  htmlFor?: string
  className?: string
  children: React.ReactNode
}) {
  const classes = cn("font-mono text-[12px] leading-[12px] font-medium text-ink", className)
  return htmlFor ? (
    <label htmlFor={htmlFor} data-slot="field-label" className={classes}>
      {children}
    </label>
  ) : (
    <span data-slot="field-label" className={classes}>
      {children}
    </span>
  )
}

function FieldHint({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="field-hint"
      className={cn("font-sans text-small text-ink-muted", className)}
      {...props}
    />
  )
}

function FieldError({ className, children, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="field-error"
      className={cn("flex items-start gap-1.5 font-sans text-small text-ink", className)}
      {...props}
    >
      <TriangleAlert className="mt-[3px] size-icon-small shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </span>
  )
}

export { Field, FieldLabel, FieldHint, FieldError }

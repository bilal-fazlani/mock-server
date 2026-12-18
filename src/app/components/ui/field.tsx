import * as React from "react"
import { TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { Label } from "./label"

type FieldControlProps = {
  id: string
  "aria-describedby"?: string
  "aria-invalid"?: true
}

function Field({
  id,
  label,
  optional = false,
  hint,
  error,
  className,
  children,
}: {
  id: string
  label: React.ReactNode
  optional?: boolean
  hint?: React.ReactNode
  error?: React.ReactNode
  className?: string
  children: React.ReactElement<FieldControlProps> | ((control: FieldControlProps) => React.ReactNode)
}) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined
  const control: FieldControlProps = {
    id,
    ...(describedBy && { "aria-describedby": describedBy }),
    ...(error ? { "aria-invalid": true as const } : {}),
  }
  return (
    <div data-slot="field" className={cn("grid min-w-0 gap-1.5", className)}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && <span className="text-ink-muted"> (optional)</span>}
      </FieldLabel>
      {hint && <FieldHint id={hintId}>{hint}</FieldHint>}
      {typeof children === "function" ? children(control) : React.cloneElement(children, control)}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  return <Label data-slot="field-label" className={cn("inline", className)} {...props} />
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

export { Field, FieldLabel, FieldHint, FieldError, type FieldControlProps }

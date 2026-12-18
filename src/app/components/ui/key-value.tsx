import * as React from "react"

import { cn } from "@/lib/utils"

function KeyValue({ className, ...props }: React.ComponentProps<"dl">) {
  return (
    <dl
      data-slot="key-value"
      className={cn("m-0 grid grid-cols-[max-content_minmax(0,1fr)]", className)}
      {...props}
    />
  )
}

function KeyValueRow({
  label,
  icon,
  mono = false,
  className,
  children,
}: {
  label: React.ReactNode
  /** A Lucide icon leading a key that names a catalog object. */
  icon?: React.ReactNode
  /** Identifiers, URLs and code are mono. */
  mono?: boolean
  className?: string
  children: React.ReactNode
}) {
  const line = "m-0 min-h-line border-b border-solid border-rule pt-[5px] pb-1"
  return (
    <>
      <dt
        className={cn(
          line,
          "flex items-center gap-1.5 pr-space-6 font-mono text-label text-ink-muted [&>svg]:size-icon-small [&>svg]:shrink-0",
          className
        )}
      >
        {icon}
        {label}
      </dt>
      <dd
        className={cn(
          line,
          "flex flex-wrap items-center gap-space-2 font-sans text-ui wrap-anywhere",
          mono && "font-mono text-small",
          className
        )}
      >
        {children}
      </dd>
    </>
  )
}

export { KeyValue, KeyValueRow }

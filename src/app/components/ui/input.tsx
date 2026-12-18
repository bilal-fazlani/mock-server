import * as React from "react"

import { cn } from "@/lib/utils"

const inputClass =
  "h-control w-full min-w-0 rounded-card border border-solid border-edge bg-card px-2.5 py-0 font-sans text-ui text-ink placeholder:text-ink-muted placeholder:opacity-100 [&[readonly]]:bg-chip [&[readonly]]:text-ink-muted disabled:cursor-not-allowed disabled:border-dashed disabled:text-ink-muted aria-invalid:border-2 aria-invalid:px-[9px]"

const monoClass = "font-mono text-code"

function Input({
  className,
  type,
  mono = false,
  ...props
}: React.ComponentProps<"input"> & { mono?: boolean }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(inputClass, mono && monoClass, className)}
      {...props}
    />
  )
}

export { Input, inputClass }

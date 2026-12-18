"use client"

import * as React from "react"
import { Label as LabelPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Label({
  className,
  quiet = false,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> & { quiet?: boolean }) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "flex items-center gap-space-2 font-mono text-label font-medium select-none peer-disabled:cursor-not-allowed",
        quiet ? "text-ink-muted" : "text-[12px] leading-[12px] text-ink",
        className
      )}
      {...props}
    />
  )
}

export { Label }

/** The label beside a checkbox, radio or switch; the whole of it is the hit target. */
function OptionLabel({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="option-label"
      className={cn(
        "inline-flex cursor-pointer items-center gap-space-2 font-sans text-ui text-ink has-disabled:cursor-not-allowed has-disabled:text-ink-muted",
        className
      )}
      {...props}
    />
  )
}

export { OptionLabel }

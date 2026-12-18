"use client"

import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/** Picks one of two or three values in place. Arrow keys move the choice. */
function Segmented({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="segmented"
      orientation="horizontal"
      className={cn(
        "inline-flex overflow-hidden rounded-card border border-solid border-edge bg-card",
        className
      )}
      {...props}
    />
  )
}

function SegmentedItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="segmented-item"
      className={cn(
        "cursor-pointer rounded-none border-0 border-l border-solid border-edge bg-transparent px-2.5 py-[7px] font-mono text-button-small text-ink-muted first:border-l-0 hover:text-ink focus-visible:-outline-offset-2 disabled:cursor-not-allowed data-[state=checked]:bg-manila data-[state=checked]:text-tab-ink",
        className
      )}
      {...props}
    />
  )
}

export { Segmented, SegmentedItem }

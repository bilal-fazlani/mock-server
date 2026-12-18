"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("min-w-0", className)} {...props} />
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("flex min-h-[28px] items-end gap-space-1 border-b border-solid border-edge", className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "tap-target cursor-pointer transition-[color,background-color,padding-bottom] ease-land rounded-none rounded-t-tab border border-b-0 border-solid border-edge bg-card px-[9px] pt-1.5 pb-[5px] font-mono text-[11px] leading-none font-medium text-ink-muted hover:text-ink disabled:cursor-not-allowed hover:pb-[7px] data-[state=active]:pb-[9px] data-[state=active]:bg-manila data-[state=active]:text-tab-ink",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn(className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }

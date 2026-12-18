import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-space-2 rounded-card border border-solid font-mono whitespace-nowrap no-underline hover:no-underline disabled:cursor-not-allowed disabled:border-dashed disabled:border-edge disabled:bg-transparent disabled:text-ink-muted aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-edge aria-disabled:bg-transparent aria-disabled:text-ink-muted [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-icon-small",
  {
    variants: {
      variant: {
        primary:
          "border-ink bg-ink text-desk hover:border-ink-muted hover:bg-ink-muted",
        default: "border-edge bg-card text-ink hover:bg-chip",
        ghost:
          "border-transparent bg-transparent text-ink-muted hover:text-ink",
      },
      size: {
        default: "h-control px-[15px] text-button",
        sm: "h-control-small gap-1.5 px-2.5 text-button-small [&_svg:not([class*='size-'])]:size-[13px]",
        icon: "size-control p-0 text-button [&_svg:not([class*='size-'])]:size-icon",
        "icon-sm":
          "size-control-small p-0 text-button-small [&_svg:not([class*='size-'])]:size-[13px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

/** The state dot a button that holds a state shows before its word (`Live`, `Paused`). */
function ButtonDot({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-state={on ? "on" : "off"}
      className={cn(
        "size-2 shrink-0 rounded-[50%] border border-edge",
        on ? "bg-tab-tip" : "bg-transparent",
        className
      )}
    />
  )
}

export { Button, ButtonDot, buttonVariants }

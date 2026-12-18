import * as React from "react"

import { cn } from "@/lib/utils"

function Stamp({
  className,
  color = "red",
  landing = false,
  ...props
}: React.ComponentProps<"span"> & {
  color?: "red" | "blue"
  /** It comes down as it appears: the user's own action just put it there. */
  landing?: boolean
}) {
  return (
    <span
      data-slot="stamp"
      data-color={color}
      className={cn(
        "inline-block rounded-card border-2 border-solid pt-1 pr-[5px] pb-[3px] pl-[7px] font-mono text-stamp whitespace-nowrap uppercase",
        color === "red" ? "-rotate-4 border-red text-red" : "rotate-3 border-link text-link",
        landing && "animate-stamp-down",
        className
      )}
      {...props}
    />
  )
}

export { Stamp }

"use client"

import * as React from "react"
import { Search as SearchIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { SearchClearButton } from "../SearchClearButton"
import { Input } from "./input"

function typingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

/**
 * A search box: icon, the shortcut hint while empty and unfocused, and its own clear button once
 * it holds text. Pressing `shortcut` anywhere outside a field focuses it.
 */
function Search({
  value,
  onClear,
  shortcut = "/",
  mono = false,
  className,
  inputClassName,
  children,
  ref,
  ...props
}: Omit<React.ComponentProps<"input">, "value" | "type"> & {
  value: string
  onClear: () => void
  shortcut?: string | null
  mono?: boolean
  inputClassName?: string
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  React.useEffect(() => {
    if (!shortcut) return
    const focusOnShortcut = (event: KeyboardEvent) => {
      if (event.key !== shortcut || event.metaKey || event.ctrlKey || event.altKey) return
      if (typingInField(event.target)) return
      event.preventDefault()
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    document.addEventListener("keydown", focusOnShortcut)
    return () => document.removeEventListener("keydown", focusOnShortcut)
  }, [shortcut])

  return (
    <div data-slot="search" className={cn("relative flex min-w-0 items-center", className)}>
      <SearchIcon
        className="pointer-events-none absolute left-[11px] size-icon text-ink-muted"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        type="search"
        value={value}
        mono={mono}
        autoComplete="off"
        spellCheck={false}
        className={cn("peer pr-10 pl-[35px] aria-invalid:pl-[34px]", inputClassName)}
        {...props}
      />
      {value ? (
        <SearchClearButton
          onClear={() => {
            onClear()
            inputRef.current?.focus()
          }}
        />
      ) : (
        shortcut && (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2 min-w-5 rounded-card bg-chip px-1.5 pt-[5px] pb-1 text-center font-mono text-label leading-none font-medium text-ink-muted peer-focus:hidden"
          >
            {shortcut}
          </kbd>
        )
      )}
      {children}
    </div>
  )
}

export { Search }

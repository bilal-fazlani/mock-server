'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Input } from '@/app/components/ui/input'
import { SearchClearButton } from '@/app/components/SearchClearButton'
import { findProfileByIdAction } from './actions'
import { PROFILE_QUERY_MAX_LENGTH, profileSearchHref } from './search-query'

export const PROFILE_SEARCH_DEBOUNCE_MS = 250

function typingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

export function ProfileSearch({ query }: { query: string }) {
  const router = useRouter()
  const [value, setValue] = useState(query)
  const [pending, startTransition] = useTransition()
  const inputRef = useRef<HTMLInputElement>(null)
  const sentRef = useRef(query.trim())

  // Back/forward moves the URL without touching the box: follow it.
  useEffect(() => {
    if (query.trim() === sentRef.current) return
    sentRef.current = query.trim()
    setValue(query)
  }, [query])

  const search = (next: string) => {
    if (next.trim() === sentRef.current) return
    sentRef.current = next.trim()
    startTransition(() => router.replace(profileSearchHref(next), { scroll: false }))
  }

  useEffect(() => {
    const timer = setTimeout(() => search(value), PROFILE_SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new value restarts the wait
  }, [value])

  useEffect(() => {
    const focusOnSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      if (typingInField(event.target)) return
      event.preventDefault()
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    document.addEventListener('keydown', focusOnSlash)
    return () => document.removeEventListener('keydown', focusOnSlash)
  }, [])

  return (
    <div className="relative w-full max-w-[420px]">
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        type="search"
        aria-label="Search profiles"
        placeholder="Search by profile ID or display name"
        autoComplete="off"
        spellCheck={false}
        maxLength={PROFILE_QUERY_MAX_LENGTH}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            setValue('')
            search('')
          } else if (e.key === 'Enter') {
            e.preventDefault()
            const typed = value
            findProfileByIdAction(typed)
              .then((href) => (href ? router.push(href) : search(typed)))
              .catch(() => search(typed))
          }
        }}
        aria-busy={pending}
        className="bg-card pr-9 pl-8 dark:bg-card"
      />
      {value ? (
        <SearchClearButton
          onClear={() => {
            setValue('')
            search('')
            inputRef.current?.focus()
          }}
        />
      ) : (
        <kbd
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-border px-1.5 font-mono text-[0.7rem] text-muted-foreground"
          aria-hidden="true"
        >
          /
        </kbd>
      )}
    </div>
  )
}

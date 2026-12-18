'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from '@/app/components/ui/search'
import { findProfileByIdAction } from './actions'
import { PROFILE_QUERY_MAX_LENGTH, profileSearchHref } from './search-query'

export const PROFILE_SEARCH_DEBOUNCE_MS = 250

export function ProfileSearch({ query }: { query: string }) {
  const router = useRouter()
  const [value, setValue] = useState(query)
  const [pending, startTransition] = useTransition()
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

  return (
    <Search
      className="w-full max-w-[520px]"
      aria-label="Search profiles"
      placeholder="Search by profile ID or display name"
      maxLength={PROFILE_QUERY_MAX_LENGTH}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onClear={() => {
        setValue('')
        search('')
      }}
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
    />
  )
}

'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { PROFILE_FLASH_COOKIE, profileFlashMessage, type ProfileFlash } from '../../../lib/profiles/flash'

const SHOWN_KEY = 'mock-profile-flash-shown'

const ProfileFlashContext = createContext<ProfileFlash | null>(null)

export function useProfileFlash(): ProfileFlash | null {
  return useContext(ProfileFlashContext)
}

/**
 * Shows a save or delete flash once. The cookie is cleared as soon as the list
 * mounts, so a refresh drops it; Back can still replay the cached page, so the
 * flash's stamp is remembered for the tab and a replay shows nothing.
 */
export function ProfileFlashProvider({
  flash,
  children,
}: {
  flash: ProfileFlash | null
  children: React.ReactNode
}) {
  const [replayed, setReplayed] = useState(false)
  const handled = useRef(false)

  useEffect(() => {
    if (!flash || handled.current) return
    handled.current = true
    document.cookie = `${PROFILE_FLASH_COOKIE}=; Max-Age=0; path=/`
    const stamp = String(flash.at)
    try {
      if (sessionStorage.getItem(SHOWN_KEY) === stamp) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists after mount
        setReplayed(true)
        return
      }
      sessionStorage.setItem(SHOWN_KEY, stamp)
    } catch {}
  }, [flash])

  return (
    <ProfileFlashContext.Provider value={replayed ? null : flash}>
      {children}
    </ProfileFlashContext.Provider>
  )
}

export function ProfileFlashBanner() {
  const flash = useProfileFlash()
  const [dismissed, setDismissed] = useState(false)
  if (!flash || dismissed) return null
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-md border border-[color-mix(in_srgb,var(--success)_45%,transparent)] bg-[var(--success-tint)] px-3 py-2.5 text-[0.9rem] leading-[1.45]"
    >
      <Check className="size-4 flex-none text-[var(--success)]" aria-hidden="true" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{profileFlashMessage(flash)}</span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setDismissed(true)}
        className="ml-auto inline-flex border-0 bg-transparent p-0.5 text-muted-foreground hover:text-foreground"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}

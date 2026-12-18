'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Note } from '@/app/components/ui/note'
import { inlineCodeClass } from './inline-code'
import { PROFILE_FLASH_COOKIE, profileFlashMessage, type ProfileFlash } from '../../../lib/profiles/flash'

const SHOWN_KEY = 'mock-profile-flash-shown'

const ProfileFlashContext = createContext<ProfileFlash | null>(null)

export function useProfileFlash(): ProfileFlash | null {
  return useContext(ProfileFlashContext)
}

/** Whether this tab has yet to show the flash. False once the provider's effect has run. */
export function isFlashNew(flash: ProfileFlash): boolean {
  try {
    return sessionStorage.getItem(SHOWN_KEY) !== String(flash.at)
  } catch {
    return false
  }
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
    <Note
      kind={flash.kind === 'deleted' ? 'note' : 'saved'}
      role="status"
      landing
      action={
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss"
          onClick={() => setDismissed(true)}
        >
          <X aria-hidden="true" />
        </Button>
      }
    >
      <FlashMessage flash={flash} />
    </Note>
  )
}

function FlashMessage({ flash }: { flash: ProfileFlash }) {
  if (flash.kind === 'bulk') return <>{profileFlashMessage(flash)}</>
  const verb = flash.kind === 'deleted' ? 'Deleted' : flash.created ? 'Created' : 'Saved'
  return (
    <>
      {verb} <code className={inlineCodeClass}>{flash.profileId}</code>.
    </>
  )
}

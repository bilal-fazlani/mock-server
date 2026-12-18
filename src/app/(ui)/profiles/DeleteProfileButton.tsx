'use client'

import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from '../../components/ui/dialog'
import { deleteProfileAction } from './actions'

function ConfirmDelete() {
  const { pending } = useFormStatus()
  return (
    <>
      <DialogClose asChild>
        <Button type="button" variant="ghost" disabled={pending}>
          Cancel
        </Button>
      </DialogClose>
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? 'Deleting…' : 'Delete profile'}
      </Button>
    </>
  )
}

/** The profile page's delete button, which asks before deleting anything. */
export function DeleteProfileButton({ profileId }: { profileId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="default"
        size="icon"
        aria-label="Delete profile"
        title="Delete profile"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
      <DialogContent
        aria-describedby={undefined}
        tab="warning"
        title={
          <span>
            Delete profile <code className="[overflow-wrap:anywhere]">{profileId}</code>?
          </span>
        }
      >
        <DialogBody>
          <p className="m-0">
            This deletes the profile and everything tied to it: its scenario picks, its log entries, the
            profile keys captured for it, its sequence progress and its resolver history. Requests for{' '}
            <code className="rounded-card bg-chip px-[5px] font-mono text-[0.9em] [overflow-wrap:anywhere]">{profileId}</code>{' '}
            are then handled as an unknown caller. This can&rsquo;t be undone.
          </p>
        </DialogBody>
        <form action={deleteProfileAction}>
          <input type="hidden" name="profileId" value={profileId} />
          <DialogFooter>
            <ConfirmDelete />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

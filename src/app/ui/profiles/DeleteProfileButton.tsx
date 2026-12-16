'use client'

import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../../components/ui/dialog'
import { deleteProfileAction } from './actions'

function ConfirmDelete() {
  const { pending } = useFormStatus()
  return (
    <>
      <DialogClose asChild>
        <Button type="button" variant="outline" disabled={pending}>
          Cancel
        </Button>
      </DialogClose>
      <Button type="submit" variant="destructive" disabled={pending}>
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
        variant="outline"
        size="icon"
        aria-label="Delete profile"
        title="Delete profile"
        onClick={() => setOpen(true)}
        className="border-[rgba(217,45,32,0.45)] bg-card text-[#d92d20] hover:border-[#d92d20] hover:bg-[#d92d20] hover:text-white dark:border-[rgba(217,45,32,0.45)] dark:bg-card dark:hover:border-[#d92d20] dark:hover:bg-[#d92d20]"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>
          Delete profile <code className="font-mono text-[0.9rem] [overflow-wrap:anywhere]">{profileId}</code>?
        </DialogTitle>
        <p className="m-0 text-[0.88rem] text-secondary-foreground">
          This deletes the profile and everything tied to it: its scenario picks, its log entries, the
          profile keys captured for it, its sequence progress and its resolver history. Requests for{' '}
          <code className="font-mono text-[0.82rem] text-foreground [overflow-wrap:anywhere]">{profileId}</code>{' '}
          are then handled as an unknown caller. This can&rsquo;t be undone.
        </p>
        <form action={deleteProfileAction} className="mt-1 flex justify-end gap-2">
          <input type="hidden" name="profileId" value={profileId} />
          <ConfirmDelete />
        </form>
      </DialogContent>
    </Dialog>
  )
}

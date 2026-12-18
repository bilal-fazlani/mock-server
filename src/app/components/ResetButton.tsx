import { RotateCcw } from 'lucide-react'
import { Button } from './ui/button'

/**
 * The "reset this endpoint's state" submit button, shared by the profile form
 * and the global-mocks form so the two never drift apart.
 *
 * It is a plain submit button so `formAction` can route the enclosing form to a
 * reset server action instead of its own save action.
 */
export function ResetButton({
  formAction,
  children,
}: {
  /** Server action for this reset, pre-bound to the endpoint it resets. */
  formAction: (formData: FormData) => void | Promise<void>
  children: React.ReactNode
}) {
  return (
    <Button size="sm" formAction={formAction}>
      <RotateCcw aria-hidden="true" />
      {children}
    </Button>
  )
}

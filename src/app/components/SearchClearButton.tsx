import { X } from 'lucide-react'
import { Button } from './ui/button'

/** The clear button inside a search box, in place of the browser's own (hidden in globals.css). */
export function SearchClearButton({ onClear }: { onClear: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Clear search"
      title="Clear search"
      onClick={onClear}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute top-1/2 right-[5px] -translate-y-1/2"
    >
      <X aria-hidden="true" />
    </Button>
  )
}

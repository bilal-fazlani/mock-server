import { X } from 'lucide-react'

/** The clear button inside a search box, in place of the browser's own (hidden in globals.css). */
export function SearchClearButton({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      aria-label="Clear search"
      title="Clear search"
      onClick={onClear}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:bg-[var(--accent-tint)] hover:text-foreground focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
    >
      <X className="size-3.5" aria-hidden="true" />
    </button>
  )
}

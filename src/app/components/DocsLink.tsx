import { ArrowUpRight, BookOpen } from 'lucide-react'
import { DOCS_PATHS, DOCS_URL, type DocsTopic } from '../../lib/docs-links'
import { Button } from './ui/button'

const newTab = { target: '_blank', rel: 'noreferrer', title: 'Opens the documentation in a new tab' }

/** A link to the guide inside a message: what it explains, in the reader's words. */
export function DocsLink({ topic, children }: { topic: DocsTopic; children: React.ReactNode }) {
  return (
    <a href={DOCS_URL + DOCS_PATHS[topic]} className="underline" {...newTab}>
      {children}
    </a>
  )
}

/** The app bar's link to the guide: a word with an arrow, or a book on a phone. */
export function DocsButton() {
  return (
    <Button asChild variant="ghost" size="sm" className="phone:size-control-small phone:p-0">
      <a href={DOCS_URL + DOCS_PATHS.home} aria-label="Docs, opens in a new tab" {...newTab}>
        <BookOpen className="hidden phone:block" aria-hidden="true" />
        <span className="phone:hidden">Docs</span>
        <ArrowUpRight className="phone:hidden" aria-hidden="true" />
      </a>
    </Button>
  )
}

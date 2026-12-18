import { Note } from './ui/note'

export function Alert({ children }: { children: React.ReactNode }) {
  return (
    <Note kind="warning" role="alert">
      {children}
    </Note>
  )
}

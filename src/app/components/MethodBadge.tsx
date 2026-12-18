import { Tag } from '@/app/components/ui/tag'

export function MethodBadge({ method }: { method: string }) {
  return <Tag>{method.toUpperCase()}</Tag>
}

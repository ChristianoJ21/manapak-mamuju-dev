import type { Status } from '@/lib/content/public.ts'
import { STATUS_LABEL } from '@/lib/teks.ts'

export const StatusTag = ({ status }: { status: Status }) => (
  <span className="status" data-status={status}>
    {STATUS_LABEL[status]}
  </span>
)

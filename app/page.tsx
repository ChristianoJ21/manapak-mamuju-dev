import { Story } from '@/components/Story'
import { loadContent } from '@/lib/content/load.ts'

export default function Page() {
  return <Story content={loadContent()} />
}

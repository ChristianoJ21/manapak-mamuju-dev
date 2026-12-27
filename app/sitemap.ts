import type { MetadataRoute } from 'next'
import { loadContent } from '@/lib/content/load.ts'
import { siteUrl } from '@/lib/situs.ts'

export const dynamic = 'force-static'

/** Hanya rekaman yang memang terbit. Pratinjau tidak punya sitemap yang berguna, jadi isinya beranda saja. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { mode, programs, members } = loadContent()
  const paths = mode === 'publik' ? ['/program', '/kalender', ...programs.map((p) => `/program/${p.id}`), ...members.map((m) => `/tim/${m.id}`)] : []
  return ['/', ...paths].map((path) => ({ url: new URL(path, siteUrl).href }))
}

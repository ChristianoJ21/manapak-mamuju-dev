import type { MetadataRoute } from 'next'
import { mode } from '@/lib/content/load.ts'
import { siteUrl } from '@/lib/situs.ts'

export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  return mode === 'publik' ? { rules: { userAgent: '*', allow: '/' }, sitemap: new URL('/sitemap.xml', siteUrl).href } : { rules: { userAgent: '*', disallow: '/' } }
}

import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { Header } from '@/components/Header'
import { loadContent } from '@/lib/content/load.ts'
import { siteUrl } from '@/lib/situs.ts'
import './globals.css'

const serif = localFont({
  src: [
    { path: './huruf/brygada-1918.woff2', style: 'normal', weight: '400 700' },
    { path: './huruf/brygada-1918-miring.woff2', style: 'italic', weight: '400 700' },
  ],
  variable: '--serif',
  display: 'swap',
})
const sans = localFont({ src: './huruf/source-sans-3.woff2', variable: '--sans', weight: '200 900', display: 'swap' })

export function generateMetadata(): Metadata {
  const { brand, period, mode } = loadContent()
  const description = `${period} bersama warga Tapandullu dan Sumare, Kecamatan Simboro, Kabupaten Mamuju, Sulawesi Barat.`
  const image = { url: '/bagikan.jpg', width: 1200, height: 630, alt: 'Ilustrasi Pinisi mendekati pesisir Mamuju.' }
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${brand}. Dua desa, satu perjalanan.`, template: `%s. ${brand}` },
    description,
    openGraph: { type: 'website', locale: 'id_ID', siteName: brand, title: `${brand}. Dua desa, satu perjalanan.`, description, images: [image] },
    twitter: { card: 'summary_large_image' },
    robots: mode === 'pratinjau' ? { index: false, follow: false } : undefined,
  }
}
export const viewport: Viewport = { themeColor: '#fff9ec' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <a className="lewati" href="#isi">
          Langsung ke isi
        </a>
        <Header content={loadContent()} />
        {children}
      </body>
    </html>
  )
}

import type { Metadata } from 'next'
import { Calendar } from '@/components/Calendar'
import { loadContent } from '@/lib/content/load.ts'

export const metadata: Metadata = {
  title: 'Kalender',
  description: 'Jadwal kegiatan bersama warga Tapandullu dan Sumare.',
  alternates: { canonical: '/kalender' },
}

export default function Page() {
  const { events, plan } = loadContent()
  return (
    <main id="isi" className="halaman">
      <a className="kembali" href="/">
        Kembali ke beranda
      </a>
      <h1>Kalender kegiatan</h1>
      <Calendar events={events} plan={plan} />
    </main>
  )
}

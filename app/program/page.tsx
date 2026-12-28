import type { Metadata } from 'next'
import { ProgramExplorer } from '@/components/ProgramExplorer'
import { loadContent } from '@/lib/content/load.ts'

export const metadata: Metadata = {
  title: 'Program',
  description: 'Rencana kegiatan bersama warga Tapandullu dan Sumare menurut desa, tema, klaster dan status.',
  alternates: { canonical: '/program' },
}

export default function Page() {
  return (
    <main id="isi" className="halaman">
      <a className="kembali" href="/#peta">
        Kembali ke peta
      </a>
      <h1>Program</h1>
      <p className="kalimat">Rencana kegiatan bersama warga Tapandullu dan Sumare. Pilih desa untuk melihat yang ada di sana.</p>
      <a className="tautan" href="/kalender">
        Lihat kalender kegiatan
      </a>
      <ProgramExplorer content={loadContent()} />
    </main>
  )
}

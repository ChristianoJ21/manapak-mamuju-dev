import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Halaman tidak ditemukan' }

/** Dipakai bersama oleh alamat asing dan rekaman yang belum terbit, jadi tidak memberi petunjuk mana yang mana. */
export default function NotFound() {
  return (
    <main id="isi" className="halaman halaman--sempit">
      <h1>Halaman tidak ditemukan</h1>
      <p className="kalimat">Alamat ini tidak ada atau belum diterbitkan. Mulai lagi dari daftar program, daftar tim, atau beranda.</p>
      <p className="aksi">
        <a className="tombol" href="/program">
          Lihat program
        </a>
        <a className="tautan" href="/#tim">
          Daftar tim
        </a>
        <a className="tautan" href="/">
          Beranda
        </a>
      </p>
    </main>
  )
}

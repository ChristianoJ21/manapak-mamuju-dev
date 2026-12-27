import type { PublicContent } from '@/lib/content/public.ts'
import { CloseMenu } from './Kendali'

export const LINKS = [
  ['tentang', '/#tentang', 'Tentang'],
  ['peta', '/#peta', 'Peta desa'],
  ['tapandullu', '/#tapandullu', 'Tapandullu'],
  ['sumare', '/#sumare', 'Sumare'],
  ['program', '/program', 'Program'],
  ['kalender', '/kalender', 'Kalender'],
  ['tim', '/#tim', 'Tim'],
  ['dokumentasi', '/#dokumentasi', 'Dokumentasi'],
  ['mitra', '/#mitra', 'Mitra'],
] as const

/** Lambang penyelenggara, di bar atas dan kaki halaman. */
export const Institutions = () => (
  <p className="lembaga">
    <img src="/aset/logo-ugm.webp" alt="Universitas Gadjah Mada" width={245} height={256} />
    <img src="/aset/logo-kkn.webp" alt="KKN-PPM UGM" width={256} height={256} />
  </p>
)

export function Header({ content }: { content: PublicContent }) {
  return (
    <header className="kepala">
      <a className="merek" href="/" data-nav="beranda">
        <img src="/aset/logo-gelap.svg" alt={content.brand} width={1812} height={482} />
      </a>
      <Institutions />
      {content.mode === 'pratinjau' && <p className="pratinjau">Pratinjau • usulan</p>}
      <button type="button" className="tombol-menu" popoverTarget="menu">
        Menu
        <span aria-hidden />
      </button>
      <span className="haluan" aria-hidden />
      <CloseMenu>
        <ul>
          {LINKS.map(([id, href, label]) => (
            <li key={id}>
              <a href={href} data-nav={id}>
                {label}
              </a>
            </li>
          ))}
          {content.documentUrl && (
            <li>
              <a href={content.documentUrl}>{content.releasePhase === 'pasca' ? 'Laporan' : 'Proposal'}</a>
            </li>
          )}
        </ul>
      </CloseMenu>
    </header>
  )
}

import type { PublicContent } from '@/lib/content/public.ts'
import { Contacts } from './Contacts'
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

const VILLAGE_LINKS = LINKS.filter(([id]) => id === 'tapandullu' || id === 'sumare')

const NavLink = ({ link: [id, href, label] }: { link: (typeof LINKS)[number] }) => (
  <a href={href} data-nav={id}>
    {label}
  </a>
)

/** Lambang penyelenggara, di bar atas dan kaki halaman. */
export const Institutions = () => (
  <p className="lembaga">
    <img src="/aset/logo-ugm.webp" alt="Universitas Gadjah Mada" width={245} height={256} />
    <img src="/aset/logo-kkn.webp" alt="KKN-PPM UGM" width={256} height={256} />
  </p>
)

export function Header({ content }: { content: PublicContent }) {
  const people = content.socials.filter((s) => s.kind === 'telepon')
  const others = content.socials.filter((s) => s.kind !== 'telepon')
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
          {LINKS.filter(([id]) => id !== 'sumare').map((link) => (
            <li key={link[0]}>
              {link[0] === 'tapandullu' ? (
                <details>
                  <summary>Desa</summary>
                  <div>
                    {VILLAGE_LINKS.map((v) => (
                      <NavLink key={v[0]} link={v} />
                    ))}
                  </div>
                </details>
              ) : (
                <NavLink link={link} />
              )}
            </li>
          ))}
          <li>
            <button type="button" className="tombol-kontak" popoverTarget="kontak">
              Kontak
            </button>
          </li>
        </ul>
      </CloseMenu>
      <div id="kontak" popover="auto" role="dialog" aria-labelledby="judul-kontak">
        <button type="button" className="tutup-bulat" popoverTarget="kontak" popoverTargetAction="hide" aria-label="Tutup">
          ×
        </button>
        <h2 id="judul-kontak">Hubungi kami</h2>
        {people.length > 0 && (
          <>
            <p>Ketuk nama untuk mengobrol lewat WhatsApp.</p>
            <Contacts socials={people} />
          </>
        )}
        {others.length > 0 && <Contacts socials={others} />}
        {content.contactUrl && (
          <a className="tautan" href={content.contactUrl}>
            Hubungi tim
          </a>
        )}
        {!content.contactUrl && content.socials.length === 0 && <p>Kontak resmi ditampilkan setelah disahkan.</p>}
      </div>
    </header>
  )
}

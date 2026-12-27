import { TIERS, type PublicContent } from '@/lib/content/public.ts'
import { Photo } from './Foto'

/** Ruang logo per ukuran, mengikuti paket sponsor. Mitra terkonfirmasi mengisinya lebih dahulu. */
const SLOTS = { besar: 2, sedang: 4, kecil: 6 }

/** Proposal dan kontak. Selama berkasnya belum ada, tombol unduhnya terlihat tetapi tidak aktif. */
export function Partners({ content }: { content: PublicContent }) {
  const { supports, documentUrl, releasePhase } = content
  const contactUrl = content.contactUrl ?? content.socials.find((s) => s.kind === 'surel')?.href
  const done = releasePhase === 'pasca'
  const name = done ? 'laporan kegiatan' : 'proposal kerja sama'
  return (
    <>
      <div className="proposal">
        <div className="proposal-sampul" aria-hidden>
          <img src="/aset/logo-gelap.svg" alt="" width={1812} height={482} loading="lazy" />
          <span>{done ? 'Laporan' : 'Proposal'}</span>
        </div>
        <div>
          <h3>{done ? 'Laporan kegiatan' : 'Proposal kerja sama'}</h3>
          <p>{documentUrl ? (done ? 'Hasil kegiatan di kedua desa.' : 'Rencana kegiatan dan bentuk dukungan bagi calon mitra.') : 'Berkasnya sedang disiapkan dan akan bisa diunduh di sini.'}</p>
          {documentUrl ? (
            <a className="tombol" href={documentUrl} download={documentUrl.startsWith('/') || undefined}>
              Unduh {name}
            </a>
          ) : (
            <button type="button" className="tombol" disabled>
              Segera tersedia
            </button>
          )}
        </div>
      </div>
      <p className="aksi">
        {contactUrl ? (
          <a className="tombol tombol--gelap" href={contactUrl}>
            Hubungi tim
          </a>
        ) : (
          <a className="tombol tombol--gelap" href="/program">
            Baca deskripsi program
          </a>
        )}
      </p>
      {!contactUrl && <p className="keterangan">Kontak resmi ditampilkan setelah disahkan.</p>}
      {!done && supports.length > 0 && (
        <ul className="dukungan">
          {supports.map((s) => (
            <li key={s.id}>
              <h3>{s.name}</h3>
              <p>{s.brief}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Penutup sebelum kaki halaman: ucapan terima kasih dan logo mitra. */
export function Sponsors({ content: { partners, releasePhase } }: { content: PublicContent }) {
  const rows = TIERS.map((tier) => {
    const filled = partners.filter((p) => p.tier === tier)
    return { tier, filled, free: releasePhase === 'pasca' ? 0 : Math.max(0, SLOTS[tier] - filled.length) }
  }).filter((r) => r.filled.length + r.free > 0)
  if (!rows.length) return null
  return (
    <section className="sponsor" aria-labelledby="judul-sponsor">
      <div className="lebar">
        <h2 id="judul-sponsor">Berlayar bersama</h2>
        <p className="kalimat">Terima kasih kepada para sponsor dan kolaborator yang ikut mengantar perjalanan ini.</p>
        {rows.map(({ tier, filled, free }) => (
          <ul key={tier} className="mitra-daftar" data-ukuran={tier} aria-label={`Logo mitra, ukuran ${tier}`}>
            {filled.map((p) => {
              const face = p.logo ? <Photo src={p.logo} alt={p.name} /> : p.name
              return <li key={p.id}>{p.url ? <a href={p.url}>{face}</a> : face}</li>
            })}
            {Array.from({ length: free }, (_, i) => (
              <li key={i} className="mitra-ruang">
                Logo mitra
              </li>
            ))}
          </ul>
        ))}
        {rows.some((r) => r.free > 0) && <p className="keterangan">Kotak bergaris putus disiapkan untuk mitra yang sudah dikonfirmasi.</p>}
      </div>
    </section>
  )
}

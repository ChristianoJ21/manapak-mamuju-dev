import type { PublicContent } from '@/lib/content/public.ts'
import { Photo } from './Foto'

/** Ruang yang disiapkan. Mitra terkonfirmasi mengisinya lebih dahulu, sisanya tampak jelas sebagai ruang kosong. */
const SLOTS = 8

/** Hanya mitra terkonfirmasi dan tautan yang ada. Tanpa aset resmi, arahkan ke deskripsi program. */
export function Partners({ content }: { content: PublicContent }) {
  const { supports, partners, documentUrl, releasePhase } = content
  const contactUrl = content.contactUrl ?? content.socials.find((s) => s.kind === 'surel')?.href
  const done = releasePhase === 'pasca'
  const free = done ? 0 : Math.max(0, SLOTS - partners.length)
  return (
    <>
      {partners.length + free > 0 && (
        <ul className="mitra-daftar" aria-label="Logo mitra">
          {partners.map((p) => {
            const face = p.logo ? <Photo src={p.logo} alt={p.name} /> : p.name
            return <li key={p.id}>{p.url ? <a href={p.url}>{face}</a> : face}</li>
          })}
          {Array.from({ length: free }, (_, i) => (
            <li key={i} className="mitra-ruang">
              Logo mitra
            </li>
          ))}
        </ul>
      )}
      {free > 0 && <p className="keterangan">Kotak bergaris putus adalah ruang untuk logo mitra yang sudah dikonfirmasi.</p>}
      <p className="aksi">
        {documentUrl && (
          <a className="tombol" href={documentUrl} download={documentUrl.startsWith('/') || undefined}>
            {done ? 'Unduh laporan kegiatan' : 'Unduh proposal kerja sama'}
          </a>
        )}
        {contactUrl && (
          <a className={documentUrl ? 'tombol tombol--gelap' : 'tombol'} href={contactUrl}>
            Hubungi tim
          </a>
        )}
        {!documentUrl && !contactUrl && (
          <a className="tombol" href="/program">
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

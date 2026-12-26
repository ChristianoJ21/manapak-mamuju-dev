import type { PublicContent } from '@/lib/content/public.ts'
import { Photo } from './Foto'

/** Hanya mitra terkonfirmasi dan tautan yang ada. Tanpa aset resmi, arahkan ke deskripsi program. */
export function Partners({ content }: { content: PublicContent }) {
  const { supports, partners, contactUrl, documentUrl, releasePhase } = content
  const done = releasePhase === 'pasca'
  return (
    <>
      {partners.length > 0 ? (
        <ul className="mitra-daftar" aria-label="Mitra terkonfirmasi">
          {partners.map((p) => {
            const face = p.logo ? <Photo src={p.logo} alt={p.name} /> : p.name
            return <li key={p.id}>{p.url ? <a href={p.url}>{face}</a> : face}</li>
          })}
        </ul>
      ) : (
        !done && <p className="keterangan">Logo mitra tampil di sini setelah kerja sama dikonfirmasi.</p>
      )}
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

'use client'
import { useRef, useState } from 'react'
import { CATEGORIES, VILLAGES, type Media, type PublicContent } from '@/lib/content/public.ts'
import { date, programHref } from '@/lib/teks.ts'
import { Photo } from './Foto'

const KIND_LABEL: Record<string, string> = { bersama: 'Foto bersama', kegiatan: 'Kegiatan', keseharian: 'Keseharian', persiapan: 'Persiapan', video: 'Video' }

export function Gallery({ content }: { content: PublicContent }) {
  const { media, programs } = content
  const [f, setF] = useState({ desa: '', program: '', jenis: '' })
  const [openId, setOpenId] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  if (media.length === 0) return null
  const shown = media.filter((m) => (!f.desa || m.village === f.desa) && (!f.program || m.programId === f.program) && (!f.jenis || (f.jenis === 'video' ? m.kind === 'video' : m.category === f.jenis)))
  const at = shown.findIndex((m) => m.id === openId)
  const current = shown[at] as Media | undefined
  const program = (m: Media) => programs.find((p) => p.id === m.programId)
  // Berputar di dalam hasil filter saja.
  const step = (n: number) => setOpenId(shown[(at + n + shown.length) % shown.length].id)
  const open = (id: string, button: HTMLElement) => {
    setOpenId(id)
    button.focus({ preventScroll: true }) // Safari tidak memfokuskan tombol yang diklik, jadi dialog tidak tahu ke mana harus kembali
    dialog.current!.showModal()
  }
  const kinds = [...CATEGORIES.filter((c) => media.some((m) => m.category === c)), ...(media.some((m) => m.kind === 'video') ? ['video'] : [])]

  return (
    <div className="galeri">
      <form className="saringan" aria-label="Saring galeri" onSubmit={(e) => e.preventDefault()}>
        <label>
          Desa
          <select id="galeri-desa" value={f.desa} onChange={(e) => setF({ ...f, desa: e.target.value })}>
            <option value="">Semua desa</option>
            {VILLAGES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Program
          <select id="galeri-program" value={f.program} onChange={(e) => setF({ ...f, program: e.target.value })}>
            <option value="">Semua program</option>
            {programs
              .filter((p) => media.some((m) => m.programId === p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Jenis
          <select id="galeri-jenis" value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })}>
            <option value="">Semua jenis</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </form>
      <div className="hasil-saring">
        <p role="status">{shown.length} dokumentasi</p>
        {(f.desa || f.program || f.jenis) && (
          <button type="button" className="tombol-teks" onClick={() => setF({ desa: '', program: '', jenis: '' })}>
            Hapus filter
          </button>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="kosong">
          Belum ada dokumentasi untuk pilihan ini. <a href={f.program ? programHref(f.program, f.desa) : `/program${f.desa ? `?desa=${f.desa.toLowerCase()}` : ''}`}>Lihat rencana program</a>
        </p>
      ) : (
        <ul className="galeri-isi">
          {shown.map((m) => (
            <li key={m.id}>
              <button type="button" id={`foto-${m.id}`} onClick={(e) => open(m.id, e.currentTarget)} aria-label={`Buka ${m.kind}: ${m.caption}`}>
                {m.kind === 'foto' ? <Photo src={m.src} alt="" /> : <span className="galeri-video">Video</span>}
              </button>
              <p>
                {m.caption}
                {m.draft && <span className="status" data-status="usulan">Belum disetujui</span>}
              </p>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        className="lightbox"
        aria-label="Dokumentasi"
        onClose={() => setOpenId(null)}
        onKeyDown={(e) => {
          if (shown.length > 1 && e.key === 'ArrowRight') step(1)
          if (shown.length > 1 && e.key === 'ArrowLeft') step(-1)
        }}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        {current && (
          <figure>
            {current.kind === 'foto' ? <Photo key={current.id} src={current.src} alt={current.alt} loading="eager" /> : <video key={current.id} src={current.src} controls preload="none" aria-label={current.alt} />}
            <figcaption>
              <p>{current.caption}</p>
              <p>
                {date(current.date)}. Kredit: {current.credit}.{' '}
                {program(current) && <a href={programHref(current.programId!, current.village)}>Program {program(current)!.name}</a>}
              </p>
            </figcaption>
          </figure>
        )}
        <div className="lightbox-alat">
          {shown.length > 1 && (
            <>
              <button type="button" onClick={() => step(-1)}>
                Sebelumnya
              </button>
              <span aria-live="polite">
                {at + 1} dari {shown.length}
              </span>
              <button type="button" onClick={() => step(1)}>
                Berikutnya
              </button>
            </>
          )}
          <button type="button" className="lightbox-tutup" onClick={() => dialog.current!.close()}>
            Tutup
          </button>
        </div>
      </dialog>
    </div>
  )
}

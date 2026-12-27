'use client'
// Panggung foto pilihan di atas, lalu mosaik yang barisnya selalu penuh. Keduanya mengikuti saringan yang sama.
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CATEGORIES, justify, VILLAGES, type Media, type PublicContent } from '@/lib/content/public.ts'
import { programHref, span } from '@/lib/teks.ts'
import { Photo } from './Foto'
import { PhotoStage } from './PhotoStage'

gsap.registerPlugin(ScrollTrigger, Flip)
const KIND_LABEL: Record<string, string> = { bersama: 'Foto bersama', kegiatan: 'Kegiatan', keseharian: 'Keseharian', persiapan: 'Persiapan', video: 'Video' }
const FIRST = 12
const NONE = { desa: '', program: '', jenis: '' }

function Chips({ label, value, options, onPick }: { label: string; value: string; options: [string, string][]; onPick: (v: string) => void }) {
  return (
    <div className="keping" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** Ubin di bawah tetikus miring mengikuti arahnya. */
function tilt(e: React.PointerEvent) {
  const tile = (e.target as Element).closest<HTMLElement>('.ubin')
  if (!tile || e.pointerType !== 'mouse') return
  const box = tile.parentElement!.getBoundingClientRect()
  tile.style.setProperty('--x', ((e.clientX - box.left) / box.width - 0.5).toFixed(3))
  tile.style.setProperty('--y', ((e.clientY - box.top) / box.height - 0.5).toFixed(3))
}

export function Gallery({ content, animated }: { content: PublicContent; animated: boolean }) {
  const { media, programs } = content
  const [view, setView] = useState({ ...NONE, all: false })
  const [openId, setOpenId] = useState<string | null>(null)
  const [turn, setTurn] = useState(0) // arah pindah foto terakhir di lightbox
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const before = useRef<Flip.FlipState | null>(null)
  const swipe = useRef(0)
  const tiles = () => [...(list.current?.children ?? [])] as HTMLElement[]

  useEffect(() => {
    if (!animated || !list.current) return
    const context = gsap.context(() => {
      const buttons = tiles().map((li) => li.firstElementChild!)
      gsap.set(buttons, { y: 70, scale: 0.92, opacity: 0 })
      ScrollTrigger.batch(buttons, { start: 'top 94%', once: true, onEnter: (row) => gsap.to(row, { y: 0, scale: 1, opacity: 1, duration: 0.7, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity' }) })
    })
    return () => context.revert()
  }, [animated])

  // Foto yang tetap tampil meluncur ke tempat barunya, yang baru datang membesar.
  useLayoutEffect(() => {
    const state = before.current
    before.current = null
    if (!state) return
    Flip.from(state, {
      targets: tiles(),
      duration: 0.6,
      ease: 'power2.inOut',
      scale: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.45, delay: 0.2, stagger: 0.03, clearProps: 'transform,opacity' }),
      onComplete: () => void gsap.set(tiles(), { clearProps: 'transform' }),
    })
  }, [view])
  const f = view
  const setF = (next: Partial<typeof view>) => {
    if (animated && list.current) before.current = Flip.getState(tiles())
    setView({ ...view, ...next })
  }

  if (media.length === 0) return null
  const shown = media.filter((m) => (!f.desa || m.village === f.desa) && (!f.program || m.programId === f.program) && (!f.jenis || (f.jenis === 'video' ? m.kind === 'video' : m.category === f.jenis)))
  const featured = shown.filter((m) => m.kind === 'foto').slice(0, 10)
  const tiled = view.all ? shown : shown.slice(0, FIRST)
  const ratios = tiled.map((m) => m.ratio ?? 4 / 3)
  const [wide, narrow] = [justify(ratios, 5.4), justify(ratios, 2.4)]
  const at = shown.findIndex((m) => m.id === openId)
  const current = shown[at] as Media | undefined
  const program = (m: Media) => programs.find((p) => p.id === m.programId)
  // Berputar di dalam hasil filter saja.
  const step = (n: number) => {
    setTurn(n)
    setOpenId(shown[(at + n + shown.length) % shown.length].id)
  }
  const open = (id: string, button: HTMLElement) => {
    button.focus({ preventScroll: true }) // Safari tidak memfokuskan tombol yang diklik, jadi dialog tidak tahu ke mana harus kembali
    const show = () => {
      flushSync(() => {
        setTurn(0)
        setOpenId(id)
      })
      dialog.current!.showModal()
    }
    const image = button.querySelector('img')
    if (!animated || !image || !document.startViewTransition) return show()
    // Foto yang diketuk membesar menjadi foto di lightbox, yang memakai nama transisi yang sama.
    image.style.viewTransitionName = 'foto-buka'
    document.startViewTransition(() => {
      image.style.viewTransitionName = ''
      show()
    })
  }
  const withPhotos = programs.filter((p) => media.some((m) => m.programId === p.id))
  const kinds = [...CATEGORIES.filter((c) => media.some((m) => m.category === c)), ...(media.some((m) => m.kind === 'video') ? ['video'] : [])]

  return (
    <div className="galeri">
      <div className="galeri-saring">
        <Chips label="Desa" value={f.desa} onPick={(desa) => setF({ desa })} options={[['', 'Semua desa'], ...VILLAGES.map((v): [string, string] => [v, v])]} />
        {kinds.length > 1 && <Chips label="Jenis" value={f.jenis} onPick={(jenis) => setF({ jenis })} options={[['', 'Semua jenis'], ...kinds.map((k): [string, string] => [k, KIND_LABEL[k]])]} />}
        {withPhotos.length > 0 && (
          <form className="saringan" onSubmit={(e) => e.preventDefault()}>
            <label>
              Program
              <select id="galeri-program" value={f.program} onChange={(e) => setF({ program: e.target.value })}>
                <option value="">Semua program</option>
                {withPhotos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </form>
        )}
      </div>
      <div className="hasil-saring">
        <p role="status">{shown.length} dokumentasi</p>
        {(f.desa || f.program || f.jenis) && (
          <button type="button" className="tombol-teks" onClick={() => setF(NONE)}>
            Hapus filter
          </button>
        )}
      </div>
      {featured.length >= 5 && <PhotoStage key={f.desa + f.program + f.jenis} photos={featured} animated={animated} onOpen={open} />}
      {shown.length === 0 ? (
        <p className="kosong">
          Belum ada dokumentasi untuk pilihan ini. <a href={f.program ? programHref(f.program, f.desa) : `/program${f.desa ? `?desa=${f.desa.toLowerCase()}` : ''}`}>Lihat rencana program</a>
        </p>
      ) : (
        <>
          <ul className="galeri-isi" ref={list} onPointerMove={animated ? tilt : undefined}>
            {tiled.map((m, i) => (
              <li key={m.id} style={{ '--rasio': ratios[i], '--l': wide[i].share, '--ln': wide[i].n, '--k': narrow[i].share, '--kn': narrow[i].n } as React.CSSProperties}>
                <button type="button" id={`foto-${m.id}`} onClick={(e) => open(m.id, e.currentTarget)} aria-label={`Buka ${m.kind}: ${m.caption}`}>
                  <span className="ubin">
                    {m.kind === 'foto' ? <Photo src={m.src} alt="" /> : <span className="galeri-video">Video</span>}
                    <span className="ubin-kata">{m.caption}</span>
                  </span>
                </button>
                {m.draft && <span className="status" data-status="usulan">Belum disetujui</span>}
              </li>
            ))}
          </ul>
          {shown.length > FIRST && (
            <p className="aksi">
              <button type="button" className="tombol tombol--gelap" aria-expanded={view.all} onClick={() => setF({ all: !view.all })}>
                {view.all ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${shown.length} dokumentasi`}
              </button>
            </p>
          )}
        </>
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
          <figure
            data-arah={turn || undefined}
            onPointerDown={(e) => void (swipe.current = e.clientX)}
            onPointerUp={(e) => {
              const d = e.clientX - swipe.current
              if (e.pointerType === 'touch' && shown.length > 1 && Math.abs(d) > 50) step(d < 0 ? 1 : -1)
            }}
          >
            {current.kind === 'foto' ? <Photo key={current.id} src={current.src} alt={current.alt} loading="eager" /> : <video key={current.id} src={current.src} controls preload="none" aria-label={current.alt} />}
            <figcaption>
              <p>{current.caption}</p>
              <p>
                {span(current.date, current.until)}. Kredit: {current.credit}.{' '}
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

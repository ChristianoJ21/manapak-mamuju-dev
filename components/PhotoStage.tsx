'use client'
// Panggung foto pilihan: deret yang digulir ke samping, foto di tengah menghadap pembaca dan sisanya miring ke dalam.
// Dasarnya gulir bawaan peramban, jadi sentuhan, trackpad dan papan ketik tetap bekerja tanpa animasi.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import type { Media } from '@/lib/content/public.ts'
import { span } from '@/lib/teks.ts'
import { Photo } from './Foto'

gsap.registerPlugin(ScrollTrigger)

export function PhotoStage({ photos, animated, onOpen }: { photos: Media[]; animated: boolean; onOpen: (id: string, button: HTMLElement) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLUListElement>(null)
  const drag = useRef({ on: false, moved: false, x: 0, left: 0 })
  const [at, setAt] = useState(0)

  const cards = () => [...track.current!.children] as HTMLElement[]
  const centre = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2 - track.current!.clientWidth / 2
  const go = (i: number) => track.current!.scrollTo({ left: centre(cards()[(i + photos.length) % photos.length]), behavior: animated ? 'smooth' : 'instant' })

  useEffect(() => {
    const el = track.current!
    const all = cards() // disimpan, sebab saat dilepas track sudah kosong
    let frame = 0
    const place = () => {
      frame = 0
      let near = 0
      const away = cards().map((card) => (el.scrollLeft - centre(card)) / -card.offsetWidth)
      away.forEach((d, i) => Math.abs(d) < Math.abs(away[near]) && (near = i))
      if (animated)
        cards().forEach((card, i) => {
          const d = Math.max(-2.5, Math.min(2.5, away[i]))
          card.style.setProperty('--d', d.toFixed(3))
          card.style.setProperty('--a', Math.abs(d).toFixed(3))
          card.style.zIndex = String(10 - Math.round(Math.abs(d) * 2))
        })
      setAt(near)
    }
    const later = () => void (frame ||= requestAnimationFrame(place))
    // Mulai dari foto kedua: kedua sisinya terisi, dan foto pertama sudah menjadi sampul di atas.
    el.scrollTo({ left: centre(cards()[1]), behavior: 'instant' })
    place()
    el.addEventListener('scroll', later, { passive: true })
    const observer = new ResizeObserver(later)
    observer.observe(el)
    const context = gsap.context(() => {
      if (animated) gsap.from(cards(), { y: 110, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.09, scrollTrigger: { trigger: root.current, start: 'top 72%', once: true } })
    })
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('scroll', later)
      observer.disconnect()
      context.revert()
      for (const card of all) card.removeAttribute('style')
    }
  }, [animated])

  const current = photos[at]
  return (
    <div className="sorot" ref={root} role="group" aria-label="Foto pilihan">
      <img key={current.id} className="sorot-latar" src={current.src} alt="" decoding="async" />
      <ul
        ref={track}
        className="sorot-deret"
        data-tiga={animated || undefined}
        onPointerDown={(e) => {
          drag.current = { on: e.pointerType === 'mouse' && e.button === 0, moved: false, x: e.clientX, left: track.current!.scrollLeft }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d.on || (!d.moved && Math.abs(e.clientX - d.x) < 6)) return
          if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId)
          d.moved = true
          e.currentTarget.dataset.tarik = ''
          e.currentTarget.scrollLeft = d.left - (e.clientX - d.x)
        }}
        onPointerUp={(e) => {
          const d = drag.current
          d.on = false
          if (!d.moved) return
          const fling = Math.abs(e.clientX - d.x) > 60 ? Math.sign(d.x - e.clientX) : 0
          const start = cards().findIndex((c) => Math.abs(centre(c) - d.left) < c.offsetWidth / 2)
          go(Math.max(0, Math.min(photos.length - 1, at === start ? at + fling : at)))
        }}
        onPointerCancel={() => void (drag.current.on = false)}
        // Jepitan gulir baru dipasang lagi setelah berhenti, supaya geserannya tidak meloncat.
        onScrollEnd={(e) => void (drag.current.on || delete e.currentTarget.dataset.tarik)}
        onDragStart={(e) => e.preventDefault()}
      >
        {photos.map((m, i) => (
          <li key={m.id}>
            <button
              type="button"
              id={`sorot-${m.id}`}
              aria-label={`Buka foto: ${m.caption}`}
              aria-current={i === at || undefined}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && go(i)}
              onClick={(e) => {
                if (drag.current.moved) return void (drag.current.moved = false)
                // Papan ketik dan pembaca layar (detail 0) langsung membuka; ketukan pada foto samping membawanya ke tengah.
                if (i === at || e.detail === 0) onOpen(m.id, e.currentTarget)
                else go(i)
              }}
            >
              <Photo src={m.src} alt="" />
            </button>
          </li>
        ))}
      </ul>
      <div className="sorot-kaki">
        <p className="sorot-kata" key={current.id}>
          <strong>{current.caption}</strong> <span>{span(current.date, current.until)}</span>
        </p>
        <div className="sorot-alat">
          <button type="button" aria-label="Foto sebelumnya" onClick={() => go(at - 1)}>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <span>
            {at + 1} / {photos.length}
          </span>
          <button type="button" aria-label="Foto berikutnya" onClick={() => go(at + 1)}>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
        <span className="sorot-maju" aria-hidden style={{ scale: `${(at + 1) / photos.length} 1` }} />
      </div>
    </div>
  )
}

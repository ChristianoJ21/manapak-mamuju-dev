'use client'
// Peta desa yang disusun lapis demi lapis: citra, kontur, jalan, bangunan, lalu foto kegiatan di desa itu.
// Tanpa animasi, susunan akhirnya langsung terlihat.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef } from 'react'
import type { Media, Village } from '@/lib/content/public.ts'
import { WIDE } from '@/lib/story/path.ts'
import { Photo } from './Foto'

gsap.registerPlugin(ScrollTrigger)
const LAYERS = [
  ['citra', 'webp', 'Citra satelit'],
  ['kontur', 'svg', 'Kontur 25 m'],
  ['jaringan', 'svg', 'Jalan'],
  ['atap', 'svg', 'Bangunan'],
] as const

export function VillageLayers({ village, media, animated }: { village: Village; media: Media[]; animated: boolean }) {
  const root = useRef<HTMLElement>(null)
  const low = village.toLowerCase()
  const photos = media.filter((m) => m.village === village && m.kind === 'foto').slice(0, 3)

  useEffect(() => {
    if (!animated) return
    const screens = gsap.matchMedia(root)
    screens.add({ wide: WIDE, narrow: `not all and ${WIDE}` }, (context) => {
      const wide = context.conditions!.wide
      const gap = root.current!.offsetWidth * (wide ? 0.13 : 0.16)
      const sheets = gsap.utils.toArray<HTMLElement>('.lapis-lembar')
      const scrollTrigger = wide
        ? { trigger: root.current!.closest('.bab'), start: 'top 70%', end: 'top -80%', scrub: 0.4 }
        : { trigger: root.current, start: 'top 95%', end: 'top 12%', scrub: 0.4 }
      const line = gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger })
      line.fromTo('.lapis-tumpuk', { rotationX: 58, rotationZ: -36, scale: 0.74 }, { rotationX: 0, rotationZ: 0, scale: 1, duration: 0.24, ease: 'power2.inOut' }, 0.52)
      sheets.forEach((sheet, i) => {
        if (i) line.fromTo(sheet, { z: gap * i + 140, autoAlpha: 0 }, { z: gap * i, autoAlpha: 1, duration: 0.14 }, 0.04 + i * 0.11)
        if (i) line.to(sheet, { z: 0, duration: 0.24, ease: 'power2.inOut' }, 0.52)
      })
      line.from('.lapis-foto', { x: (i) => (i % 2 ? -140 : 180), y: 120, rotation: (i) => (i % 2 ? -24 : 22), autoAlpha: 0, stagger: 0.07, duration: 0.14 }, 0.72)
    })
    return () => screens.revert()
  }, [animated])

  return (
    <figure className="lapis" ref={root}>
      <div className="lapis-bidang">
        <div className="lapis-tumpuk" role="img" aria-label={`Peta ${village} selebar 2,8 kilometer dari citra satelit, garis kontur, jalan dan bangunan.`}>
          {LAYERS.map(([layer, type]) => (
            <img key={layer} className="lapis-lembar" data-lapis={layer} src={`/geo/${low}-${layer}.${type}`} alt="" width={1000} height={1000} loading="lazy" decoding="async" />
          ))}
        </div>
        {photos.length > 0 && (
          <ul className="lapis-foto-foto">
            {photos.map((m) => (
              <li key={m.id} className="lapis-foto">
                <Photo src={m.src} alt={m.alt} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <figcaption>
        <ul className="lapis-kunci">
          {LAYERS.map(([layer, , label]) => (
            <li key={layer} data-lapis={layer}>
              {label}
            </li>
          ))}
        </ul>
        <p>
          Contains modified Copernicus Sentinel data 2026. Jalan dan bangunan © OpenStreetMap contributors.
          {photos.length > 0 && ` Foto: ${[...new Set(photos.map((m) => m.credit))].join(', ')}.`}
        </p>
      </figcaption>
    </figure>
  )
}

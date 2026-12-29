'use client'
// Sampul dokumentasi. Fotografer mengangkat kamera, bingkai bidik menyempit, lalu larut ke foto bersama atau sampul.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef } from 'react'
import type { Media } from '@/lib/content/public.ts'
import { span } from '@/lib/teks.ts'
import { Photo } from './Foto'

gsap.registerPlugin(ScrollTrigger)

export function Album({ together, animated }: { together?: Media; animated: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!animated) return
    const context = gsap.context(() => {
      gsap
        // Selesai tepat sebelum bab tiba di tepi atas, supaya tautan langsung tidak berhenti di tengah larutan.
        .timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root.current!.closest('section'), start: 'top bottom', end: 'top 3%', scrub: true } })
        .from('.fotografer', { yPercent: 60, duration: 0.45 }, 0)
        // Membesar hanya sampai jarak ke judul di sampingnya, ke kanan dan ke bawah, supaya tidak menutupi tim atau teks.
        .from('.sampul', { transformOrigin: '0 0', scale: 1.12, duration: 0.8 }, 0.1)
        // Larutnya singkat, supaya gulir yang berhenti di tengah jarang memperlihatkan dua gambar bertumpuk.
        .to('.fotografer', { autoAlpha: 0, yPercent: 20, duration: 0.1 }, 0.8)
        .to('.bidikan', { autoAlpha: 0, duration: 0.1 }, 0.9)
    }, root)
    return () => context.revert()
  }, [animated])

  return (
    <div className="album" ref={root}>
      <figure className="sampul">
        {together ? (
          <>
            <Photo src={together.src} alt={together.alt} />
            <figcaption>
              {together.caption} {span(together.date, together.until)}. Kredit: {together.credit}.
            </figcaption>
          </>
        ) : (
          <img src="/poster/peta-lebar.webp" alt="" loading="lazy" decoding="async" />
        )}
        {animated && (
          <div className="bidikan" aria-hidden>
            <img src="/poster/tim-lebar.webp" alt="" loading="lazy" decoding="async" />
          </div>
        )}
      </figure>
      {animated && <img className="fotografer" src="/aset/orang-kamera.webp" alt="" width={581} height={1780} loading="lazy" decoding="async" />}
    </div>
  )
}

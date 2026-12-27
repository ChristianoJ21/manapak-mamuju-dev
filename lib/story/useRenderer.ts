'use client'
// Poster → memuat → interaktif, atau ringan. URL tidak pernah ikut berubah.
import { useCallback, useEffect, useState } from 'react'
import { publishRenderer, usePreference } from '../preferensi.ts'
import type { Quality } from '../scene/stage.ts'

export type Renderer = 'poster' | 'memuat' | 'interaktif' | 'ringan'
type Connection = { connection?: { saveData?: boolean } }
/** Gerbang rilis: 3D ditahan saat build selama lintasan, kendali peta atau kinerja di ponsel belum lulus. */
const HELD = process.env.NEXT_PUBLIC_TAHAN_3D === '1'

const supportsWebGL = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
const weakDevice = () => {
  // iPhone tidak melaporkan memori dan membatasi angka intinya, jadi mulai penuh lalu turun sendiri bila lambat.
  const memory = (navigator as { deviceMemory?: number }).deviceMemory
  return matchMedia('(pointer: coarse)').matches && memory !== undefined && (memory <= 4 || navigator.hardwareConcurrency <= 4)
}

export function useRenderer() {
  const preference = usePreference()
  const [renderer, setRenderer] = useState<Renderer>('poster')
  const [quality, setQuality] = useState<Quality>('tinggi')
  const [failed, setFailed] = useState(HELD)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (failed) return setRenderer('ringan')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let idle = 0
    // 3D menunggu halaman selesai dimuat, supaya teks dan poster tidak berebut jaringan.
    const start = () => void (idle = window.setTimeout(() => setRenderer((r) => (r === 'interaktif' ? r : 'memuat')), 200))
    const cancel = () => {
      clearTimeout(idle)
      window.removeEventListener('load', start) // pilihan pengunjung bisa terbaca sebelum halaman selesai dimuat
    }
    const decide = () => {
      cancel()
      const light = preference === 'ringan' || (preference !== 'penuh' && (reduced.matches || !!(navigator as Connection).connection?.saveData))
      if (light) return setRenderer('ringan')
      if (!supportsWebGL()) return setFailed(true)
      setQuality(weakDevice() ? 'rendah' : 'tinggi')
      document.readyState === 'complete' ? start() : window.addEventListener('load', start, { once: true })
    }
    decide()
    reduced.addEventListener('change', decide)
    return () => {
      cancel()
      reduced.removeEventListener('change', decide)
    }
  }, [preference, failed])

  useEffect(() => publishRenderer({ renderer, canUse3D: !failed }), [renderer, failed])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 8000)
    return () => clearTimeout(timer)
  }, [message])

  const ready = useCallback(() => setRenderer((r) => (r === 'memuat' ? 'interaktif' : r)), [])
  const fail = useCallback(() => {
    setFailed(true)
    setMessage('Adegan 3D tidak dapat ditampilkan. Semua isi tetap bisa dibuka dengan gambar diam.')
  }, [])
  const slow = useCallback(() => {
    if (quality === 'tinggi') return setQuality('rendah')
    setFailed(true)
    setMessage('Animasi 3D dimatikan supaya halaman tetap lancar di perangkat ini.')
  }, [quality])

  return { renderer, quality, message, ready, fail, slow }
}

'use client'
import { useEffect } from 'react'
import { setPreference, usePreference, useRendererStatus } from '@/lib/preferensi.ts'

/** Pengunjung memilih sendiri antara adegan 3D dan gambar diam. */
export function RendererToggle() {
  const { renderer, canUse3D } = useRendererStatus()
  usePreference()
  const light = renderer === 'ringan'
  if (!canUse3D) return null
  return (
    <button type="button" className="tombol-teks" onClick={() => setPreference(light ? 'penuh' : 'ringan')}>
      {light ? 'Nyalakan animasi 3D' : 'Matikan animasi 3D'}
    </button>
  )
}

export function CloseMenu({ children }: { children: React.ReactNode }) {
  // Di beranda penanda ini mengikuti bab; di halaman lain mengikuti alamatnya.
  useEffect(() => {
    const page = location.pathname.match(/^\/(program|kalender|tim)\b/)?.[1]
    if (page) document.querySelector(`[data-nav="${page}"]`)?.setAttribute('aria-current', 'page')
  }, [])
  return (
    <nav id="menu" popover="auto" aria-label="Utama" onClick={(e) => (e.target as Element).closest('a') && e.currentTarget.matches(':popover-open') && e.currentTarget.hidePopover()}>
      {children}
    </nav>
  )
}

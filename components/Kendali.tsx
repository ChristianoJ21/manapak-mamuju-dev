'use client'
import { useEffect } from 'react'
import { setPreference, usePreference, useRendererStatus } from '@/lib/preferensi.ts'

/** Pengunjung memilih sendiri antara adegan 3D dan gambar diam. */
export function RendererToggle() {
  const { renderer, canUse3D } = useRendererStatus()
  usePreference()
  const light = renderer === 'ringan'
  if (light && !canUse3D) return <span className="tampilan tampilan--tetap">Mode ringan</span>
  return (
    <button type="button" className="tampilan" aria-pressed={light} onClick={() => setPreference(light ? 'penuh' : 'ringan')}>
      Mode ringan
    </button>
  )
}

export function CloseMenu({ children }: { children: React.ReactNode }) {
  // Di beranda penanda ini mengikuti bab; di katalog dan rinciannya selalu Program.
  useEffect(() => {
    if (location.pathname.startsWith('/program')) document.querySelector('[data-nav="program"]')?.setAttribute('aria-current', 'page')
  }, [])
  return (
    <nav id="menu" popover="auto" aria-label="Utama" onClick={(e) => (e.target as Element).closest('a') && e.currentTarget.matches(':popover-open') && e.currentTarget.hidePopover()}>
      {children}
    </nav>
  )
}

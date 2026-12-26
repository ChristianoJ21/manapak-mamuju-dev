'use client'
// Panel rincian di atas halaman. URL-nya sama dengan halaman mandiri, jadi muat ulang tetap berhasil.
import { useEffect, useRef, useState } from 'react'
import type { PublicContent } from '@/lib/content/public.ts'
import { isPlainClick, openPanel, replaceUrl, saved, usePanelAddress } from '@/lib/riwayat.ts'
import { MemberProfile } from './MemberProfile'
import { ProgramDetail } from './ProgramDetail'

const close = () => history.back()

export function PanelHost({ content }: { content: PublicContent }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [tall, setTall] = useState(false)
  const address = usePanelAddress()
  const url = address ? new URL(address, 'https://situs.invalid') : null
  const [, kind, id] = url?.pathname.split('/') ?? []
  const program = kind === 'program' ? content.programs.find((p) => p.id === id) : undefined
  const member = kind === 'tim' ? content.members.find((m) => m.id === id) : undefined
  const key = program?.id ?? member?.id ?? ''

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element).closest?.<HTMLElement>('[data-panel], [data-tab]')
      const href = el?.getAttribute('href') ?? el?.dataset.href
      if (!el || !href || !isPlainClick(e)) return
      e.preventDefault()
      // Ganti desa di panel yang sama tidak menambah riwayat.
      if (el.dataset.tab !== undefined) replaceUrl(href, { panel: true })
      else openPanel(el, href)
    }
    const restoreFocus = () => {
      const { triggerId } = saved()
      if (triggerId) requestAnimationFrame(() => document.getElementById(triggerId)?.focus({ preventScroll: true }))
    }
    document.addEventListener('click', onClick)
    window.addEventListener('popstate', restoreFocus)
    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('popstate', restoreFocus)
    }
  }, [])

  useEffect(() => {
    const el = dialog.current!
    if (!key) {
      setTall(false)
      return el.close()
    }
    if (!el.open) el.showModal()
    el.scrollTop = 0
    document.getElementById('judul-panel')?.focus({ preventScroll: true })
  }, [key])

  return (
    <dialog
      ref={dialog}
      className="panel"
      aria-labelledby="judul-panel"
      data-penuh={tall || undefined}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {key && (
        <div className="panel-isi">
          <div className="panel-alat">
            <button type="button" className="panel-luas" aria-expanded={tall} onClick={() => setTall(!tall)}>
              {tall ? 'Ciutkan' : 'Perluas'}
            </button>
            <button type="button" className="panel-tutup" onClick={close}>
              Tutup
            </button>
          </div>
          {program && <ProgramDetail program={program} desa={url!.searchParams.get('desa')} content={content} titleId="judul-panel" level={2} inPanel />}
          {member && <MemberProfile member={member} content={content} titleId="judul-panel" level={2} />}
        </div>
      )}
    </dialog>
  )
}

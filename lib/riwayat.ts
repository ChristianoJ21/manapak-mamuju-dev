'use client'
// Satu pintu untuk riwayat peramban. pushState untuk pilihan sadar, replaceState untuk penanda pasif.
import { useSyncExternalStore } from 'react'

export type Saved = { sceneId?: string; progress?: number; scrollY?: number; filters?: unknown; triggerId?: string; panel?: boolean }
const CHANGE = 'alamat-berubah'
let place: () => Saved = () => ({ scrollY: Math.round(window.scrollY) })
/** Halaman memberi tahu apa yang perlu diingat sebelum pindah: bab, kemajuan, filter. */
export const rememberPlace = (fn: () => Saved) => void (place = () => ({ scrollY: Math.round(window.scrollY), ...fn() }))

export const saved = (): Saved => {
  // Hanya kunci milik sendiri; Next menambahkan kuncinya kembali di pushState dan replaceState.
  const { sceneId, progress, scrollY, filters, triggerId, panel } = history.state ?? {}
  return { sceneId, progress, scrollY, filters, triggerId, panel }
}
const changed = () => window.dispatchEvent(new Event(CHANGE))
export function replaceUrl(url?: string, extra: Saved = {}) {
  history.replaceState({ ...saved(), ...place(), ...extra }, '', url)
  changed()
}
/** Penanda pasif, hanya mengganti hash. Kunci milik Next ikut dibawa: tanpa itu Next merender ulang,
 *  lalu menulis alamat lama lagi puluhan milidetik kemudian, saat pengguna mungkin sudah berpindah. */
export const markUrl = (url: string, nextState: object | null) => history.replaceState({ ...nextState, ...history.state, ...place() }, '', url)
export function pushUrl(url: string, extra: Saved = {}) {
  history.pushState({ ...place(), ...extra }, '', url)
  changed()
}

const subscribe = (fn: () => void) => {
  window.addEventListener('popstate', fn)
  window.addEventListener(CHANGE, fn)
  return () => {
    window.removeEventListener('popstate', fn)
    window.removeEventListener(CHANGE, fn)
  }
}
const address = () => location.pathname + location.search
/** Alamat sekarang; kosong saat HTML dibangun, jadi isi awal selalu tanpa filter. */
export const useAddress = () => useSyncExternalStore(subscribe, address, () => '')
/** Alamat panel yang dibuka dari dalam halaman, atau kosong. */
export const usePanelAddress = () => useSyncExternalStore(subscribe, () => (history.state?.panel ? address() : ''), () => '')

/** Klik biasa saja: tab baru dan unduhan tetap urusan peramban. */
export const isPlainClick = (e: MouseEvent) => e.button === 0 && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

export function openPanel(trigger: HTMLElement, href: string) {
  trigger.id ||= `pemicu-${Math.random().toString(36).slice(2, 8)}`
  replaceUrl(undefined, { triggerId: trigger.id })
  pushUrl(href, { panel: true })
}

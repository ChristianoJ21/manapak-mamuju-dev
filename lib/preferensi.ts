'use client'
// Pilihan tampilan milik pengunjung, disimpan di peramban saja.
import { useSyncExternalStore } from 'react'

export type Preference = 'ringan' | 'penuh' | null
const KEY = 'manapak-tampilan'
const listeners = new Set<() => void>()
let memory: Preference = null
const read = (): Preference => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'ringan' || v === 'penuh' ? v : null
  } catch {
    return memory // Penyimpanan diblokir: pilihan berlaku sampai halaman ditutup.
  }
}
export function setPreference(value: Preference) {
  memory = value
  try {
    value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY)
  } catch {}
  listeners.forEach((fn) => fn())
}
export const usePreference = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    read,
    () => null,
  )

type Status = { renderer: 'poster' | 'memuat' | 'interaktif' | 'ringan'; canUse3D: boolean }
let status: Status = { renderer: 'poster', canUse3D: true }
/** Keadaan perender cerita, dibaca tombol di kaki halaman. */
export const publishRenderer = (next: Status) => {
  status = next
  listeners.forEach((fn) => fn())
}
export const useRendererStatus = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    () => status,
    () => status,
  )

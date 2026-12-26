// Urutan bab dan pemetaan gulir ↔ kemajuan. Murni, tanpa DOM, supaya bisa diuji.
export const CHAPTERS = [
  { id: 'beranda', label: 'Beranda', from: 0 },
  { id: 'tentang', label: 'Tentang', from: 0.12 },
  { id: 'peta', label: 'Peta', from: 0.23 },
  { id: 'tapandullu', label: 'Tapandullu', from: 0.34 },
  { id: 'sumare', label: 'Sumare', from: 0.48 },
  { id: 'tim', label: 'Tim', from: 0.62 },
  { id: 'dokumentasi', label: 'Dokumentasi', from: 0.78 },
  { id: 'mitra', label: 'Mitra', from: 0.89 },
  { id: 'senja', label: 'Senja', from: 0.96 },
] as const
export type ChapterId = (typeof CHAPTERS)[number]['id']

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const chapterIndex = (id: string) => CHAPTERS.findIndex((c) => c.id === id)
export const chapterAt = (p: number) => {
  let i = CHAPTERS.length - 1
  while (i > 0 && p < CHAPTERS[i].from - 1e-6) i--
  return i
}

/** `tops`: posisi atas tiap bab dalam piksel. `end`: gulir terjauh. Linear di dalam tiap bab. */
export function scrollToProgress(y: number, tops: number[], end: number) {
  let i = tops.length - 1
  // Awal bab bisa pecahan piksel, sedangkan peramban membulatkan posisi gulir.
  while (i > 0 && y <= tops[i] - 1) i--
  const [a, b] = [tops[i], tops[i + 1] ?? end]
  const [from, to] = [CHAPTERS[i].from, CHAPTERS[i + 1]?.from ?? 1]
  return from + (to - from) * clamp((y - a) / Math.max(1, b - a))
}
export function progressToScroll(p: number, tops: number[], end: number) {
  const i = chapterAt(p)
  const [a, b] = [tops[i], tops[i + 1] ?? end]
  const [from, to] = [CHAPTERS[i].from, CHAPTERS[i + 1]?.from ?? 1]
  return a + Math.max(0, b - a) * clamp((p - from) / (to - from))
}

import type { Village } from '../content/public.ts'

/** Keadaan perjalanan yang dibaca SceneDirector tiap bingkai tanpa merender ulang React. */
export const journey: { p: number; marks: Partial<Record<Village, HTMLElement | null>> } = { p: 0, marks: {} }

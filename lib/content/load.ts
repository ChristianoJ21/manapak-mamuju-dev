import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { toPublic, validateContent } from './ContentValidator.ts'
import type { Mode } from './public.ts'

// Tanpa pengaturan, hasilnya selalu publik: lupa menyetel mode tidak boleh membocorkan data.
export const mode: Mode = process.env.MANAPAK_MODE === 'pratinjau' ? 'pratinjau' : 'publik'
export const contentDir = process.env.MANAPAK_DATA || (existsSync('content/private/data.json') ? 'content/private' : 'content/contoh')

export function loadPrivate() {
  const read = (name: string) => JSON.parse(readFileSync(join(contentDir, name), 'utf8'))
  const { data, errors, held } = validateContent(read('data.json'), read('register.json'))
  if (!data) throw new Error(`Data di ${contentDir} ditolak:\n- ${errors.join('\n- ')}`)
  return { data, held }
}

/** Ekspor statis menolak rute tanpa isi. Tanpa rekaman terbit, satu halaman semu dibuat lalu dihapus skrip/situs.ts. */
export const EMPTY_ID = '_'
export const pageIds = (rows: { id: string }[]) => (rows.length ? rows : [{ id: EMPTY_ID }]).map(({ id }) => ({ id }))

let cached: ReturnType<typeof toPublic> | undefined
export const loadContent = () => (cached ??= toPublic(loadPrivate().data, mode))

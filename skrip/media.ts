// Menyiapkan gambar, video dan dokumen yang berhak tampil. Berkas asli tetap di folder data privat.
// Gambar ditulis ulang tanpa EXIF dan GPS. Berkas yang izinnya dicabut ikut dihapus dari public/.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import sharp, { type ResizeOptions } from 'sharp'
import { contentDir, loadContent, loadPrivate } from '../lib/content/load.ts'

/** Penanda lokasi di berkas MP4 dan QuickTime. */
export const hasVideoLocation = (file: Buffer) => file.includes(Buffer.from([0xa9, 0x78, 0x79, 0x7a])) || file.includes('com.apple.quicktime.location')

export async function prepareMedia() {
  const { data } = loadPrivate()
  const content = loadContent()
  const jobs = new Map<string, () => unknown>()
  const original = (folder: string, name: string) => {
    const root = resolve(contentDir, folder)
    const path = resolve(root, name)
    if (relative(root, path).startsWith('..')) throw new Error(`Berkas di luar ${root}: ${name}`)
    if (!existsSync(path)) throw new Error(`Berkas asli tidak ditemukan: ${path}`)
    return path
  }
  const image = (url: string, src: string, box: ResizeOptions) => {
    const path = original('media', src)
    // rotate() memakai arah dari EXIF sebelum EXIF dibuang.
    jobs.set(url, () => sharp(path).rotate().resize({ withoutEnlargement: true, ...box }).webp({ quality: 78 }).toFile(join('public', url)))
  }

  for (const m of content.members) if (m.portrait) image(m.portrait, data.members.find((x) => x.id === m.id)!.portrait!.src, { width: 512, height: 512, fit: 'cover' })
  for (const p of content.partners) if (p.logo) image(p.logo, data.partners.find((x) => x.id === p.id)!.logo!.src, { height: 240 })
  for (const m of content.media) {
    if (m.src.startsWith('https:')) continue
    const { src } = data.media.find((x) => x.id === m.id)!
    if (m.kind === 'foto') image(m.src, src, { width: 1600, height: 1600, fit: 'inside' })
    else {
      const path = original('media', src)
      if (hasVideoLocation(readFileSync(path))) throw new Error(`${path} memuat lokasi. Bersihkan dahulu: ffmpeg -i masuk.mp4 -map_metadata -1 -c copy keluar.mp4`)
      jobs.set(m.src, () => copyFileSync(path, join('public', m.src)))
    }
  }
  if (content.documentUrl?.startsWith('/dokumen/')) {
    const url = content.documentUrl
    const path = original('dokumen', url.split('/').pop()!)
    jobs.set(url, () => copyFileSync(path, join('public', url)))
  }

  for (const folder of ['media', 'dokumen']) {
    mkdirSync(join('public', folder), { recursive: true })
    for (const name of readdirSync(join('public', folder))) if (!jobs.has(`/${folder}/${name}`)) rmSync(join('public', folder, name))
  }
  await Promise.all([...jobs.values()].map((job) => job()))
  return [...jobs.keys()]
}

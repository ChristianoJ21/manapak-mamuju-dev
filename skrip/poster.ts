// Merekam poster tiap bab dan gambar berbagi langsung dari adegan 3D.
// Jalankan `npm run dev`, lalu: npm run aset:poster [alamat]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { CHAPTERS, progressToScroll } from '../lib/story/chapters.ts'

const url = process.argv[2] ?? 'http://127.0.0.1:3000'
// Tim direkam di awal bab, sebelum layar kapal menutup kanvas dan render berhenti.
const STILLS = { beranda: 0, tentang: 0.125, peta: 0.24, tapandullu: 0.345, sumare: 0.51, tim: 0.622, mitra: 0.9, senja: 0.965 }
const SIZES = { lebar: { width: 1440, height: 900, scale: 1.25, quality: 72 }, tinggi: { width: 390, height: 745, scale: 2, quality: 70 } }
const NO_SCROLLBAR = 'html { scrollbar-gutter: auto; scrollbar-width: none }'
const ONLY_SCENE = '.bab, .kertas, .kaki, .kepala, .kabar, .penanda, .lewati { visibility: hidden !important } .bab *, .kertas *, .penanda * { visibility: hidden !important }'
const ONLY_TITLE = '.kepala, #beranda .aksi { visibility: hidden } #beranda .isi { padding-top: 0; margin-top: -8px }'

mkdirSync('public/poster', { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const open = async (width: number, height: number, scale: number, css: string) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
  await page.addInitScript(() => localStorage.setItem('manapak-tampilan', 'penuh'))
  await page.goto(url)
  await page.waitForSelector('.cerita[data-renderer="interaktif"]', { timeout: 60_000 })
  await page.addStyleTag({ content: NO_SCROLLBAR + css })
  return page
}

await Promise.all([
  ...Object.entries(SIZES).map(async ([shape, { width, height, scale, quality }]) => {
    const page = await open(width, height, scale, ONLY_SCENE)
    const { tops, end } = await page.evaluate(
      (ids) => ({ tops: ids.map((id) => document.getElementById(id)!.getBoundingClientRect().top + window.scrollY), end: document.documentElement.scrollHeight - window.innerHeight }),
      CHAPTERS.map((c) => c.id as string),
    )
    for (const [id, p] of Object.entries(STILLS)) {
      const y = progressToScroll(p, tops, end)
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
      await page.waitForTimeout(1200) // zona dimuat dan kamera tiba
      const { size } = await sharp(await page.screenshot()).webp({ quality, effort: 6 }).toFile(`public/poster/${id}-${shape}.webp`)
      console.log(`${id}-${shape}.webp ${(size / 1024).toFixed(0)} KB`)
    }
    await page.close()
  }),
  (async () => {
    const page = await open(1200, 630, 1, ONLY_TITLE)
    await page.waitForTimeout(1500)
    await sharp(await page.screenshot()).jpeg({ quality: 82, mozjpeg: true }).toFile('public/bagikan.jpg')
    await page.close()
  })(),
])
await browser.close()

// Adegan 3D di Chromium dengan GPU. Uji lain memakai jalur ringan.
import { expect, test, type Page } from '@playwright/test'
import { url } from '../bahan.ts'
import { measureContrast, ready } from './alat.ts'

const open = async (page: Page, path = '/') => {
  await page.goto(url('lengkap', path))
  await expect(page.locator('.cerita')).toHaveAttribute('data-renderer', 'interaktif', { timeout: 20_000 })
}
/** Apakah GPU masih diminta menggambar selama 0,4 detik ke depan. */
const drawing = async (page: Page) => {
  const read = () => page.evaluate(() => (window as unknown as { gambar: number }).gambar)
  const before = await read()
  await page.waitForTimeout(400)
  return (await read()) > before
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const [count, draw] = [window as unknown as { gambar: number }, WebGL2RenderingContext.prototype.drawElements]
    count.gambar = 0
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      count.gambar++
      draw.apply(this, args)
    }
  })
})

test('poster → memuat → interaktif tanpa mengubah alamat, hanya zona kini dan berikutnya yang dimuat', async ({ page }) => {
  const files = new Set<string>()
  page.on('request', (r) => void (r.url().endsWith('.glb') && files.add(r.url().split('/').pop()!.replace('.glb', ''))))
  await page.addInitScript(() => {
    const seen = ((window as unknown as { keadaan: string[] }).keadaan = [] as string[])
    new MutationObserver(() => {
      const now = document.querySelector('.cerita')?.getAttribute('data-renderer')
      if (now && seen.at(-1) !== now) seen.push(now)
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-renderer'] })
  })
  await open(page)
  expect(await page.evaluate(() => (window as unknown as { keadaan: string[] }).keadaan)).toEqual(['poster', 'memuat', 'interaktif'])
  await expect(page).toHaveURL(url('lengkap'))
  await expect(page.locator('canvas')).toHaveCount(1)
  expect([...files].sort()).toEqual(['horizon', 'orang', 'pinisi', 'sumare-medan-1', 'tapandullu-medan-1'])
  await page.locator('#menu a[data-nav="tentang"]').click()
  await expect.poll(() => files.has('tapandullu-vegetasi')).toBe(true)
  expect(files.has('sumare-vegetasi')).toBe(false)
})

test('membuka Dokumentasi langsung tidak mengunduh lapisan desa dan tidak menggambar di balik kertas', async ({ page }) => {
  const files: string[] = []
  page.on('request', (r) => void (/(tapandullu|sumare)-.*\.glb$/.test(r.url()) && files.push(r.url())))
  await open(page, '/#dokumentasi')
  expect(files).toEqual([])
  await expect.poll(() => drawing(page)).toBe(false)
})

test('AT08 render berhenti saat panel terbuka dan saat tab tersembunyi', async ({ page }) => {
  await open(page, '/#tapandullu')
  expect(await drawing(page)).toBe(true)
  await page.locator('#wajah-M15').evaluate((el: HTMLElement) => el.click()) // tanpa menggulir ke bab Tim
  await expect(page.locator('dialog.panel')).toBeVisible()
  await expect.poll(() => drawing(page)).toBe(false)
  await page.keyboard.press('Escape')
  await expect.poll(() => drawing(page)).toBe(true)
  const hide = (value: boolean) =>
    page.evaluate((v) => {
      Object.defineProperty(document, 'hidden', { value: v, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, value)
  await hide(true)
  await expect.poll(() => drawing(page)).toBe(false)
  await hide(false)
  await expect.poll(() => drawing(page)).toBe(true)
})

test('aset 3D gagal dimuat: kedua tombol utama tetap bekerja lewat jalur ringan', async ({ page }) => {
  await page.route('**/*.glb', (route) => route.abort())
  await page.goto(url('lengkap'))
  await ready(page)
  await expect(page.locator('.kabar')).toContainText('gambar diam')
  await page.getByRole('link', { name: 'Mulai pelayaran' }).click()
  await expect(page.locator('#judul-tentang')).toBeInViewport()
  await page.goBack()
  await page.getByRole('link', { name: 'Lihat program' }).click()
  await expect(page).toHaveURL(/\/program$/)
})

test('3D ditahan saat build: jalur ringan tanpa aset 3D, tombol pilihan tidak ditawarkan', async ({ page }) => {
  const heavy: string[] = []
  page.on('request', (r) => void (r.url().endsWith('.glb') && heavy.push(r.url())))
  await page.goto(url('ditarik', '/#sumare'))
  await ready(page)
  await page.waitForLoadState('networkidle')
  expect(heavy).toEqual([])
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /animasi 3D/ })).toHaveCount(0)
  await expect(page.locator('#judul-sumare')).toBeInViewport()
})

test('konteks GPU hilang: beralih ke jalur ringan di bab dan alamat yang sama', async ({ page }) => {
  await open(page, '/#sumare')
  await page.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await ready(page)
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page).toHaveURL(/#sumare$/)
  await expect(page.locator('#judul-sumare')).toBeInViewport()
  await expect(page.locator('#sumare .latar img')).toBeInViewport()
})

test('Matikan animasi 3D melepas kanvas, menyalakannya lagi memasang tepat satu', async ({ page }) => {
  await open(page, '/#peta')
  // Tombolnya di kaki halaman; ditekan tanpa menggulir supaya bab yang sama tetap diuji.
  const press = (name: string) => page.getByRole('button', { name }).evaluate((el: HTMLElement) => el.click())
  await press('Matikan animasi 3D')
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page).toHaveURL(/#peta$/)
  await press('Nyalakan animasi 3D')
  await expect(page.locator('.cerita')).toHaveAttribute('data-renderer', 'interaktif', { timeout: 20_000 })
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(page).toHaveURL(/#peta$/)
})

test('AT07 penanda kedua desa utuh di jendela peta 3D, tidak bertumpuk dan bisa diketuk, di semua bentuk layar', async ({ page }) => {
  await open(page)
  const faults: string[] = []
  for (const [width, height] of [[1440, 900], [1024, 768], [900, 900], [768, 900], [390, 844], [360, 640], [844, 390], [667, 375]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => void (location.hash = 'peta'))
    const marks = page.locator('.penanda a')
    await expect(marks.first()).toBeVisible()
    await page.waitForTimeout(1200)
    const [a, b] = [(await marks.nth(0).boundingBox())!, (await marks.nth(1).boundingBox())!]
    // Di antara navigasi dan lembar teks. Pada layar lebar teks berdiri di samping, jadi batasnya tepi layar.
    const [top, bottom] = await page.evaluate(() => {
      const text = document.querySelector('#peta > .isi')!
      return [document.querySelector('.kepala')!.getBoundingClientRect().bottom, getComputedStyle(text).position === 'sticky' ? innerHeight : text.getBoundingClientRect().top]
    })
    for (const [name, m] of [['Tapandullu', a], ['Sumare', b]] as const) {
      if (m.x < 0 || m.x + m.width > width || m.y < top || m.y + m.height > bottom) faults.push(`${width}×${height} ${name}: ${Math.round(m.y)}–${Math.round(m.y + m.height)}, jendela ${Math.round(top)}–${Math.round(bottom)}`)
      expect(m.height).toBeGreaterThanOrEqual(43.5)
    }
    expect(a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y, `${width}×${height}`).toBe(true)
    // Tapandullu di selatan, jadi di layar lebih bawah daripada Sumare.
    expect(a.y).toBeGreaterThan(b.y)
    if (faults.length) continue
    await marks.nth(1).click()
    await expect(page).toHaveURL(/#sumare$/)
  }
  expect(faults).toEqual([])
})

test('pindah desa lalu segera Kembali: bab dan alamat tetap cocok', async ({ page }) => {
  await open(page, '/#peta')
  await page.locator('#peta .pilihan-desa a[href="/#sumare"]').click()
  await page.goBack()
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/#peta$/)
  await expect(page.locator('#judul-peta')).toBeInViewport()
  await expect(page.locator('.cerita')).not.toHaveAttribute('data-beralih')
})

test('AT08 ukuran layar berganti: bab dan kemajuan relatif tetap', async ({ page }) => {
  const place = () =>
    page.evaluate(() => {
      const [here, next] = ['sumare', 'tim'].map((id) => document.getElementById(id)!.getBoundingClientRect().top)
      return -here / (next - here)
    })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '/#sumare')
  await page.evaluate(() => window.scrollBy(0, document.getElementById('sumare')!.offsetHeight * 0.4))
  await page.waitForTimeout(500)
  const before = await place()
  expect(before).toBeGreaterThan(0.35)
  for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size)
    await expect.poll(async () => Math.abs((await place()) - before), { message: JSON.stringify(size) }).toBeLessThan(0.02)
    await expect(page).toHaveURL(/#sumare$/)
  }
})

test('Dokumentasi dibuka langsung: larutnya bingkai kamera sudah selesai di semua ukuran', async ({ page }) => {
  await open(page, '/#dokumentasi')
  for (const [width, height] of [[1440, 900], [1366, 650], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => void (location.hash = 'tim'))
    await expect(page.locator('#judul-tim')).toBeFocused()
    await page.waitForTimeout(400)
    await page.evaluate(() => void (location.hash = 'dokumentasi'))
    await expect(page.locator('#judul-dokumentasi')).toBeInViewport()
    for (const part of ['.bidikan', '.fotografer']) await expect(page.locator(part), `${width}×${height}`).toBeHidden()
  }
})

for (const [width, height, chapters] of [
  [1440, 900, ['beranda', 'peta', 'tapandullu', 'sumare', 'senja']],
  [1366, 650, ['beranda', 'peta', 'tapandullu', 'sumare', 'senja']],
  [1080, 900, ['beranda', 'peta', 'tapandullu', 'sumare', 'senja']],
  [390, 664, ['beranda', 'senja']],
  [844, 390, ['beranda', 'senja']],
  [932, 430, ['beranda', 'peta', 'tapandullu', 'sumare', 'senja']],
] as const)
  test(`AT08 kontras teks di atas adegan 3D, ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    for (const id of chapters) {
      await page.evaluate((hash) => void (location.hash = hash), id)
      await expect(page.locator(`#judul-${id}`)).toBeFocused()
      await page.waitForTimeout(800)
      const lines = await measureContrast(page, `#${id} .isi`)
      expect(lines.length, id).toBeGreaterThan(2)
      expect(lines.filter((l) => l.ratio < l.need), id).toEqual([])
    }
  })

test('AT08 perangkat lambat: kualitas turun dahulu, lalu jalur ringan', async ({ browser }) => {
  const page = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage()
  // 10 bingkai per detik, jauh di bawah batas 24.
  await page.addInitScript(() => {
    window.requestAnimationFrame = (fn) => window.setTimeout(() => fn(performance.now()), 100)
    window.cancelAnimationFrame = (id) => clearTimeout(id)
  })
  await open(page)
  const density = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth)
  expect(await density()).toBeCloseTo(2, 1)
  await expect.poll(density, { timeout: 8000 }).toBeCloseTo(Math.sqrt(1.5e6 / (1280 * 720)), 1)
  await expect(page.locator('.cerita')).toHaveAttribute('data-renderer', 'ringan', { timeout: 8000 })
  await expect(page.locator('.kabar')).toContainText('tetap lancar')
  await expect(page).toHaveURL(url('lengkap'))
})

test('perangkat pas-pasan: ketajaman turun bertahap saat menggulir, animasi tetap menyala', async ({ browser }) => {
  const page = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage()
  // Sekitar 30 bingkai per detik: di atas batas 24, di bawah 50.
  await page.addInitScript(() => {
    window.requestAnimationFrame = (fn) => window.setTimeout(() => fn(performance.now()), 32)
    window.cancelAnimationFrame = (id) => clearTimeout(id)
  })
  await open(page)
  const density = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth)
  const before = await density()
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 120)
      return density()
    }, { timeout: 15_000, intervals: [60] })
    .toBeLessThan(before * 0.85)
  await expect(page.locator('.cerita')).toHaveAttribute('data-renderer', 'interaktif')
})

test('halaman tidak bisa digeser ke samping saat 3D aktif', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('galeri bergerak: menyaring sampai panggung foto dilepas tidak merusak halaman, foto terbuka dari ubin', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url('tigapuluh', '/'))
  await expect(page.locator('.cerita')).toHaveAttribute('data-renderer', 'interaktif', { timeout: 20_000 })
  await page.locator('.galeri').scrollIntoViewIfNeeded()
  await expect(page.locator('.sorot li')).toHaveCount(10)
  await page.locator('.keping button', { hasText: 'Sumare' }).click()
  await expect(page.locator('.galeri [role="status"]')).toHaveText('7 dokumentasi')
  await expect(page.locator('.sorot li')).toHaveCount(7)
  await page.locator('#foto-G02').click()
  await expect(page.locator('dialog.lightbox img')).toHaveAttribute('alt', 'Teks alternatif G02')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('dialog.lightbox img')).toHaveAttribute('alt', 'Teks alternatif G04')
  await page.keyboard.press('Escape')
  await expect(page.locator('#foto-G02')).toBeFocused()
  expect(errors).toEqual([])
})

test('sampul Dokumentasi yang membesar tidak menutupi tim atau judul', async ({ page }) => {
  await open(page)
  for (const at of [0.9, 0.6, 0.3]) {
    await page.evaluate((k) => scrollTo({ top: document.querySelector('#dokumentasi')!.getBoundingClientRect().top + scrollY - innerHeight * k, behavior: 'instant' }), at)
    await page.waitForTimeout(300)
    const [cover, chapter, title] = await page.evaluate(() => ['.sampul', '#dokumentasi', '#judul-dokumentasi'].map((q) => document.querySelector(q)!.getBoundingClientRect().toJSON()))
    expect(cover.top, `bab di ${at} tinggi layar`).toBeGreaterThanOrEqual(chapter.top)
    expect(cover.right <= title.left || cover.bottom <= title.top, `judul tertutup di ${at}`).toBe(true)
  }
})

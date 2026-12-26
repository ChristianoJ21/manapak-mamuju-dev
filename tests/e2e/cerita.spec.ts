import { expect, test } from '@playwright/test'
import { CHAPTERS, progressToScroll } from '../../lib/story/chapters.ts'
import { SHIP_CUT } from '../../lib/story/path.ts'
import { url } from '../bahan.ts'
import { ready, scrollY, tabTo } from './alat.ts'

test('AT01 tanpa WebGL: beranda → peta → Sumare hanya dengan papan ketik', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto(url('lengkap'))
  await ready(page)
  await tabTo(page, '#menu a[data-nav="peta"]')
  await page.keyboard.press('Enter')
  await expect(page.locator('#judul-peta')).toBeFocused()
  await expect(page).toHaveURL(url('lengkap', '/#peta'))
  await tabTo(page, '.pilihan-desa a[href="/#sumare"]')
  await page.keyboard.press('Enter')
  await expect(page.locator('#judul-sumare')).toBeFocused()
  await expect(page.locator('#judul-sumare')).toBeInViewport()
  await expect(page.locator('#sumare .profil-desa dt')).toHaveText(['Letak', 'Luas dan warga', 'Yang menarik'])
  await expect(page.getByRole('link', { name: 'Semua program Sumare' })).toBeVisible()
})

test('bab desa berisi letak, deskripsi dan sumbernya, bukan daftar program', async ({ page }) => {
  await page.goto(url('lengkap', '/#tapandullu'))
  await ready(page)
  for (const [id, near] of [['tapandullu', 'Sumare'], ['sumare', 'Tapandullu']]) {
    const chapter = page.locator(`#${id}`)
    await expect(chapter.locator('.profil-desa')).toContainText(near)
    await expect(chapter.getByRole('link', { name: /Monografi/ })).toHaveAttribute('href', /^https:\/\/repository\.ipb\.ac\.id\//)
    await expect(chapter).not.toContainText('Program Contoh')
  }
})

test('AT01 peta datar: titik desa dan daftar menuju bab yang sama, sumber dan ketelitian terbaca', async ({ page }) => {
  await page.goto(url('lengkap', '/#peta'))
  await ready(page)
  const info = page.locator('.tentang-peta')
  await expect(info).toHaveAttribute('open', '')
  for (const word of ['OpenStreetMap', 'Copernicus', 'ESA', 'Tahun', 'Ketelitian', 'Lisensi', 'Batas desa tidak digambar', '1:1', 'bukan rute navigasi']) await expect(info).toContainText(word)
  await page.locator('.peta-titik', { hasText: 'Sumare' }).click()
  await expect(page.locator('#judul-sumare')).toBeFocused()
  await page.locator('#sumare').getByRole('link', { name: 'Kembali ke peta' }).click()
  await expect(page.locator('#judul-peta')).toBeFocused()
})

test('riwayat: memilih bab menambah satu entri, menggulir tidak menambah, Kembali memulihkan bab', async ({ page }) => {
  await page.goto(url('lengkap'))
  await ready(page)
  await page.locator('#menu a[data-nav="tapandullu"]').click()
  await expect(page.locator('#judul-tapandullu')).toBeFocused()
  const before = await page.evaluate(() => history.length)
  const place = await scrollY(page)
  await page.locator('#menu a[data-nav="tim"]').click()
  await expect(page).toHaveURL(/#tim$/)
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 700)
  await expect.poll(() => scrollY(page)).toBeGreaterThan(place + 3000)
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
  await page.goBack()
  await expect(page).toHaveURL(/#tapandullu$/)
  await expect.poll(async () => Math.abs((await scrollY(page)) - place)).toBeLessThan(3)
})

test('penanda pasif: alamat dan menu mengikuti bab yang sedang dibaca', async ({ page }) => {
  await page.goto(url('lengkap'))
  await ready(page)
  await page.evaluate(() => window.scrollTo(0, document.getElementById('sumare')!.getBoundingClientRect().top + window.scrollY + 40))
  await expect(page.locator('#menu a[data-nav="sumare"]')).toHaveAttribute('aria-current', 'true')
  await expect(page).toHaveURL(/#sumare$/)
})

test('AT06 calon mitra dan proposal kosong tidak tertaut', async ({ page }) => {
  await page.goto(url('lengkap', '/#mitra'))
  await ready(page)
  await expect(page.locator('body')).not.toContainText('Calon Mitra Uji')
  await expect(page.getByRole('link', { name: /Unduh|Hubungi|Proposal/ })).toHaveCount(0)
  await expect(page.locator('#mitra .tombol')).toHaveAttribute('href', '/program')
  await expect(page.locator('#mitra')).toContainText('Logo mitra tampil di sini setelah kerja sama dikonfirmasi.')
  expect(await page.locator('a[href=""], a:not([href]), a[href="#"], a[href*="null"]').count()).toBe(0)
})

test('AT06 setelah disetujui: logo, proposal dan kontak tertaut dan benar-benar ada', async ({ page, request }) => {
  await page.goto(url('terbit', '/#mitra'))
  await ready(page)
  await expect(page.locator('.mitra-daftar a')).toHaveAttribute('href', 'https://mitra.example/')
  await expect(page.locator('.mitra-daftar img')).toHaveAttribute('alt', 'Mitra Terkonfirmasi')
  await expect(page.locator('#mitra')).not.toContainText('Logo mitra tampil di sini')
  const [logo, button] = await Promise.all(['.mitra-daftar', '#mitra .tombol'].map((q) => page.locator(q).first().boundingBox()))
  expect(logo!.y + logo!.height, 'logo adalah isi utama bab ini').toBeLessThanOrEqual(button!.y)
  await expect(page.locator('#mitra').getByRole('link', { name: 'Hubungi tim' })).toHaveAttribute('href', 'https://kontak.example/tim')
  await expect(page.locator('#mitra').getByRole('link', { name: 'Unduh proposal kerja sama' })).toHaveAttribute('href', '/dokumen/proposal-uji.pdf')
  expect((await request.get(url('terbit', '/dokumen/proposal-uji.pdf'))).status()).toBe(200)
  await expect(page.locator('.dukungan li')).toHaveCount(1)
})

test('AT06 ulangi perjalanan: fokus di judul, progres nol, filter bersih, pilihan tampilan tetap', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => localStorage.setItem('manapak-tampilan', 'ringan'))
  await page.goto(url('lengkap', '/#tim'))
  await ready(page)
  await page.locator('#cari-anggota').fill('15')
  await expect(page.locator('.tokoh')).toHaveCount(1)
  await page.locator('#galeri-desa').selectOption('Sumare')
  await page.getByRole('button', { name: 'Ulangi perjalanan' }).click()
  await expect(page.locator('#judul-beranda')).toBeFocused()
  await expect.poll(() => scrollY(page)).toBe(0)
  await expect(page).toHaveURL(url('lengkap'))
  await expect(page.locator('#cari-anggota')).toHaveValue('')
  await expect(page.locator('.tokoh')).toHaveCount(29)
  await expect(page.locator('#galeri-desa')).toHaveValue('')
  await ready(page)
  await expect(page.getByRole('button', { name: 'Mode ringan' })).toHaveAttribute('aria-pressed', 'true')
})

test('angka di bab Tentang dan judul tim mengikuti data', async ({ page }) => {
  await page.goto(url('tigapuluh'))
  await expect(page.locator('#judul-tim')).toHaveText('Dua subunit, 30 anggota')
  const counts = await page.locator('.klaster li').evaluateAll((rows) => rows.map((r) => parseInt(r.querySelector('span')!.textContent!)))
  expect(counts.reduce((a, b) => a + b)).toBe(30)
  await page.goto(url('kosong'))
  await expect(page.locator('#judul-tim')).toHaveText('Dua subunit')
  await expect(page.locator('.klaster span')).toHaveCount(0)
})

for (const site of ['kosong', 'tigapuluh', 'lengkap'] as const)
  test(`pergantian adegan tertutup kertas, juga tanpa foto dan anggota: ${site}`, async ({ page }) => {
    await page.goto(url(site))
    await ready(page)
    for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height })
      const { tops, end, from, to } = await page.evaluate((ids) => {
        const box = (el: Element) => el.getBoundingClientRect()
        return {
          tops: ids.map((id) => box(document.getElementById(id)!).top + window.scrollY),
          end: document.documentElement.scrollHeight - innerHeight,
          from: box(document.querySelector('[data-menutup]')!).top + window.scrollY,
          to: box(document.querySelector('.kertas')!).bottom + window.scrollY - innerHeight,
        }
      }, CHAPTERS.map((c) => c.id))
      const [cut, album] = [SHIP_CUT, CHAPTERS.find((c) => c.id === 'dokumentasi')!.from].map((p) => progressToScroll(p, tops, end))
      // Kamera menyusul gulir dengan sedikit jeda, jadi pergantiannya butuh ruang di kedua sisi.
      expect(cut - from, `${width}×${height}: kertas sudah menutup`).toBeGreaterThan(80)
      expect(to - cut, `${width}×${height}: kertas belum terangkat`).toBeGreaterThan(80)
      expect(to - album, `${width}×${height}: Dokumentasi setinggi layar`).toBeGreaterThanOrEqual(0)
    }
  })

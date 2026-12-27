import { expect, test } from '@playwright/test'
import { url } from '../bahan.ts'
import { ready, scrollY } from './alat.ts'

for (const id of ['tentang', 'peta', 'tapandullu', 'sumare', 'tim', 'dokumentasi', 'mitra', 'senja'])
  test(`AT10 /#${id} dibuka langsung dan setelah muat ulang`, async ({ page }) => {
    await page.goto(url('lengkap', `/#${id}`))
    for (let i = 0; i < 2; i++) {
      await ready(page)
      await expect(page.locator(`#judul-${id}`)).toBeInViewport()
      if (i === 0) await expect(page.locator(`#judul-${id}`)).toBeFocused()
      await page.waitForTimeout(700) // penanda pasif sudah ditulis sesudah gulir berhenti
      await expect(page).toHaveURL(url('lengkap', `/#${id}`))
      if (i === 0) await page.reload()
    }
  })

test('AT10 tautan langsung bertahan saat tata letak di atasnya berubah, sampai pembaca menggulir sendiri', async ({ page }) => {
  // Safari lama tidak menahan posisi gulir sendiri.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => (document.documentElement.style.overflowAnchor = 'none')))
  await page.goto(url('lengkap', '/#sumare'))
  await ready(page)
  await page.waitForTimeout(700)
  const offset = () => page.locator('#sumare').evaluate((el) => Math.abs(el.getBoundingClientRect().top))
  const taller = (px: number) => page.locator('#tentang').evaluate((el, value) => void (el.style.marginBottom = `${value}px`), px)
  await taller(180)
  await expect.poll(offset).toBeLessThanOrEqual(1)
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/#sumare$/)

  await page.evaluate(() => window.scrollBy(0, 300))
  await page.waitForTimeout(500)
  const before = await scrollY(page)
  await taller(260)
  await page.waitForTimeout(500)
  expect(await scrollY(page)).toBe(before)
})

test('AT10 bab yang dipilih tepat saat gulir berhenti tidak ditimpa penanda pasif', async ({ page }) => {
  await page.goto(url('lengkap'))
  await ready(page)
  const lost = await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
    const out: string[] = []
    for (const delay of [60, 130, 190, 210, 220, 230, 240, 250, 260, 300, 390]) {
      location.hash = 'mitra'
      await wait(delay)
      location.hash = 'senja'
      await wait(450)
      if (location.hash !== '#senja' || document.activeElement?.id !== 'judul-senja') out.push(`${delay} ms: ${location.hash}`)
    }
    return out
  })
  expect(lost).toEqual([])
})

test('AT10 hash asing diabaikan dan navigasi tetap berfungsi', async ({ page }) => {
  await page.goto(url('lengkap', '/#rangas'))
  await ready(page)
  expect(await scrollY(page)).toBe(0)
  await page.locator('#menu a[data-nav="sumare"]').click()
  await expect(page.locator('#judul-sumare')).toBeFocused()
})

test('AT10 halaman program mandiri: tanpa desa menawarkan pilihan, desa yang salah tidak dialihkan', async ({ page }) => {
  await page.goto(url('lengkap', '/program/P03'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Program Contoh 03')
  await expect(page.locator('.pilih-desa')).toContainText('Pilih desa untuk melihat rencananya.')
  await expect(page.locator('.pilih-desa a')).toHaveText(['Tapandullu', 'Sumare'])
  await page.locator('#desa-sumare').click()
  await expect(page).toHaveURL(url('lengkap', '/program/P03?desa=sumare'))
  await expect(page.locator('.catatan-desa')).toContainText('di Sumare')
  await page.reload()
  await expect(page.locator('.catatan-desa')).toContainText('di Sumare')
  await expect(page.getByRole('link', { name: 'Daftar program' })).toHaveAttribute('href', '/program')

  await page.goto(url('lengkap', '/program/P01?desa=tapandullu'))
  await expect(page.locator('.catatan')).toContainText('Program ini belum tersedia untuk desa tersebut')
  await expect(page.locator('.pilih-desa a')).toHaveText(['Sumare'])
  await expect(page.locator('.catatan-desa')).toHaveCount(0)
  await expect(page).toHaveURL(url('lengkap', '/program/P01?desa=tapandullu'))
})

test('tautan ke program satu desa langsung memuat desa dan statusnya, juga di HTML tanpa JavaScript', async ({ page, request }) => {
  const html = await (await request.get(url('lengkap', '/program/P01'))).text()
  expect(html.match(/<dl class="catatan-desa">/)?.length).toBe(1)
  await page.goto(url('lengkap', '/program/P01'))
  await expect(page.locator('.catatan-desa')).toContainText('di Sumare')
  await expect(page.locator('.catatan-desa .status')).toHaveText('Usulan')
  await expect(page.locator('.pilih-desa')).not.toContainText('Pilih desa')
  await expect(page.getByRole('link', { name: 'Semua program Sumare' })).toHaveAttribute('href', '/program?desa=sumare')
})

test('AT10 halaman anggota mandiri punya tautan ke daftar', async ({ page }) => {
  await page.goto(url('lengkap', '/tim/M15'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anggota 15')
  await page.locator('.kembali').click()
  await expect(page.locator('#judul-tim')).toBeInViewport()
})

test('AT10 rekaman privat dan ID asing memakai halaman 404 yang sama', async ({ request }) => {
  const bodies = new Set<string>()
  for (const path of ['/program/P02', '/program/P99', '/tim/M01', '/tim/M99', '/program/_', '/tim/_', '/apa-saja']) {
    const response = await request.get(url('terbit', path))
    expect(response.status(), path).toBe(404)
    bodies.add(await response.text())
  }
  expect(bodies.size).toBe(1)
  expect([...bodies][0]).toContain('Halaman tidak ditemukan')
})

test('AT10 P19 tertahan di publik dan ditandai di pratinjau', async ({ page, request }) => {
  expect((await request.get(url('terbit', '/program/P19'))).status()).toBe(404)
  await page.goto(url('terbit', '/program'))
  await expect(page.locator('.baris-program')).toHaveCount(2)
  await expect(page.locator('.pratinjau')).toHaveCount(0)
  await page.goto(url('lengkap', '/program/P19?desa=sumare'))
  await expect(page.locator('.catatan')).toContainText('Ditahan')
  await expect(page.locator('.pratinjau')).toHaveText('Pratinjau • usulan')
})

test('sitemap dan metadata berbagi hanya memuat rekaman publik', async ({ request }) => {
  const paths = async (site: 'terbit' | 'kosong') => [...(await (await request.get(url(site, '/sitemap.xml'))).text()).matchAll(/<loc>https:\/\/situs\.example(.*?)<\/loc>/g)].map((m) => m[1]).sort()
  expect(await paths('kosong')).toEqual(['/', '/kalender', '/program'])
  expect(await paths('terbit')).toEqual(['/', '/kalender', '/program', '/program/P01', '/program/P03', '/tim/M15', '/tim/M16'])
  const html = await (await request.get(url('terbit', '/program/P03'))).text()
  expect(html).toContain('property="og:image" content="https://situs.example/bagikan.jpg"')
  expect(html).toMatch(/<title>Program Contoh 03\. Manapak Mamuju<\/title>/)
  expect((await request.get(url('terbit', '/bagikan.jpg'))).status()).toBe(200)
  expect(await (await request.get(url('lengkap'))).text()).toContain('name="robots" content="noindex, nofollow"')
})

test('bar atas menandai halaman yang sedang dibuka', async ({ page }) => {
  for (const [path, id] of [['/program', 'program'], ['/kalender', 'kalender'], ['/tim/M15', 'tim']]) {
    await page.goto(url('lengkap', path))
    await expect(page.locator('#menu [aria-current="page"]')).toHaveCount(1)
    await expect(page.locator(`#menu a[data-nav="${id}"]`)).toHaveAttribute('aria-current', 'page')
  }
})

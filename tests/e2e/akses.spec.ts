import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { url } from '../bahan.ts'
import { measureContrast, ready, tabKey } from './alat.ts'

const PAGES = ['/', '/program', '/kalender', '/program/P03?desa=tapandullu', '/tim/M15', '/tidak-ada']

const size = (width: number) => ({ width, height: width < 800 ? 844 : 900 })

/** Teks yang keluar layar, termasuk di kepala halaman yang tidak menambah lebar gulir, label yang bertumpuk dan nama yang terpenggal. */
const layoutFaults = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const faults = document.documentElement.scrollWidth > width ? [`halaman ${document.documentElement.scrollWidth} px`] : []
    const name = (el: Element) => `${el.tagName}.${el.className} "${el.textContent!.trim().slice(0, 24)}"`
    for (const el of document.querySelectorAll('body *')) {
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      if (!hasText || el.closest('[aria-hidden], .lewati') || !el.checkVisibility({ visibilityProperty: true })) continue
      const box = el.getBoundingClientRect()
      if (box.width && (box.right > width + 1 || box.left < -1)) faults.push(`${name(el)} ${Math.round(box.left)}–${Math.round(box.right)}`)
    }
    for (const kind of ['.peta-titik', '.tokoh-nama']) {
      const all = [...document.querySelectorAll(kind)].filter((el) => el.checkVisibility()).map((el) => ({ el, b: el.getBoundingClientRect() }))
      all.forEach(({ el, b }, i) => {
        for (const o of all.slice(i + 1)) if (b.left < o.b.right - 1 && o.b.left < b.right - 1 && b.top < o.b.bottom - 1 && o.b.top < b.bottom - 1) faults.push(`${name(el)} bertumpuk dengan ${name(o.el)}`)
      })
    }
    for (const el of document.querySelectorAll('.tokoh-nama')) {
      const [text, range] = [el.firstChild as Text, document.createRange()]
      for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
        range.setStart(text, index)
        range.setEnd(text, index + word.length)
        if (range.getClientRects().length > 1) faults.push(`${name(el)} terpenggal di tengah kata`)
      }
    }
    return faults
  })

for (const width of [360, 390, 768, 1440]) {
  test(`AT08 lebar ${width}: tidak ada teks terpotong atau terpenggal, gulir mendatar atau label bertumpuk`, async ({ page }) => {
    await page.setViewportSize(size(width))
    for (const path of PAGES) {
      await page.goto(url('lengkap', path))
      if (path === '/') await ready(page)
      expect(await layoutFaults(page), path).toEqual([])
    }
  })
  test(`AT08 lebar ${width} dengan ukuran teks peramban 200%`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Setelan ukuran teks bawaan hanya bisa diatur lewat protokol Chromium')
    await page.setViewportSize(size(width))
    await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
    for (const path of PAGES) {
      await page.goto(url('lengkap', path))
      if (path === '/') await ready(page)
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize))).toBeGreaterThanOrEqual(32)
      expect(await layoutFaults(page), path).toEqual([])
    }
  })
}

for (const [width, height] of [[1440, 900], [1366, 650], [1024, 768], [390, 844], [844, 390], [667, 375]])
  test(`AT08 judul bab utuh di bawah navigasi, ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto(url('lengkap'))
    await ready(page)
    const hidden: string[] = []
    for (const id of ['tentang', 'peta', 'tapandullu', 'sumare', 'tim', 'dokumentasi', 'mitra', 'senja']) {
      await page.evaluate((hash) => void (location.hash = hash), id)
      await expect(page.locator(`#judul-${id}`)).toBeFocused()
      const { top, bottom, ring } = await page.locator(`#judul-${id}`).evaluate((el) => {
        const [box, nav] = [el.getBoundingClientRect(), document.querySelector('.kepala')!.getBoundingClientRect().bottom]
        return { top: box.top - nav, bottom: box.bottom - innerHeight, ring: getComputedStyle(el).boxShadow }
      })
      if (ring !== 'none') hidden.push(`${id}: kotak fokus di judul`)
      if (top < 0 || bottom > 0) hidden.push(`${id}: ${Math.round(top)} px dari navigasi, ${Math.round(bottom)} px dari tepi bawah`)
    }
    expect(hidden).toEqual([])
  })

for (const [width, height] of [[1440, 900], [390, 664], [844, 390]])
  test(`AT08 kontras teks di atas poster jalur ringan, ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto(url('lengkap'))
    await ready(page)
    for (const id of ['beranda', 'peta', 'tapandullu', 'sumare', 'senja']) {
      await page.evaluate((hash) => void (location.hash = hash), id)
      await expect(page.locator(`#judul-${id}`)).toBeFocused()
      await expect.poll(() => page.evaluate((s) => [...document.querySelectorAll<HTMLImageElement>(s)].every((i) => i.complete && i.naturalWidth > 0), `#${id} .latar img`)).toBe(true)
      await page.waitForTimeout(300)
      const lines = await measureContrast(page, `#${id} .isi`)
      expect(lines.length, id).toBeGreaterThan(2)
      expect(lines.filter((l) => l.ratio < l.need), id).toEqual([])
    }
  })

for (const [name, width] of [['ponsel', 390], ['desktop', 1440]] as const)
  test(`AT08 axe WCAG 2.2 AA tanpa pelanggaran, ${name}`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height: 900 })
    for (const path of PAGES) {
      await page.goto(url('lengkap', path))
      if (path === '/') await ready(page)
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([])
    }
    await page.goto(url('lengkap', '/program'))
    await page.locator('#buka-P03-Tapandullu').click()
    await expect(page.locator('dialog.panel')).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).include('dialog.panel').analyze()
    expect(violations.map((v) => `panel ${v.id}`)).toEqual([])
  })

for (const width of [390, 1440])
  test(`AT08 kontrol minimal 44 px, lebar ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const path of PAGES.slice(0, 5)) {
      await page.goto(url('lengkap', path))
      if (path === '/') await ready(page)
      if (width < 1280) await page.locator('.tombol-menu').click()
      const small = await page.evaluate(() => {
        // Tautan di dalam kalimat dikecualikan, sama seperti WCAG 2.5.8.
        const inline = (el: Element) => el.tagName === 'A' && getComputedStyle(el).display === 'inline'
        return [...document.querySelectorAll('button, select, input, summary, a[href]')]
          .filter((el) => !inline(el) && !el.matches('.lewati') && el.checkVisibility({ visibilityProperty: true }))
          .map((el) => ({ el, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && (box.height < 43.5 || box.width < 43.5))
          .map(({ el, box }) => `${el.tagName}.${el.className}#${el.id} ${el.textContent!.trim().slice(0, 24)} ${Math.round(box.width)}×${Math.round(box.height)}`)
      })
      expect(small, path).toEqual([])
    }
  })

test('AT08 tautan lewati, fokus terlihat dan urutan judul', async ({ page }) => {
  await page.goto(url('lengkap'))
  await ready(page)
  await page.keyboard.press(tabKey(page))
  await expect(page.locator('.lewati')).toBeFocused()
  await expect(page.locator('.lewati')).toBeInViewport()
  await page.keyboard.press('Enter')
  await page.keyboard.press(tabKey(page))
  await expect(page.locator('#beranda .tombol').first()).toBeFocused()
  expect(await page.locator('#beranda .tombol').first().evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
  const levels = await page.locator('h1, h2, h3').evaluateAll((all) => all.map((h) => +h.tagName[1]))
  expect(levels.filter((l) => l === 1)).toHaveLength(1)
  levels.slice(1).forEach((l, i) => expect(l - levels[i]).toBeLessThanOrEqual(1))
})

test('AT08 minim gerak dan hemat data: jalur ringan tanpa mengunduh aset 3D, URL tetap', async ({ browser }) => {
  for (const prepare of ['gerak', 'data']) {
    const context = await browser.newContext({ reducedMotion: prepare === 'gerak' ? 'reduce' : 'no-preference' })
    const page = await context.newPage()
    if (prepare === 'data') await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }))
    const heavy: string[] = []
    page.on('request', (r) => void (/\.glb$/.test(r.url()) && heavy.push(r.url())))
    await page.goto(url('lengkap', '/#sumare'))
    await ready(page)
    await page.waitForLoadState('networkidle')
    expect(heavy).toEqual([])
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page).toHaveURL(/#sumare$/)
    await expect(page.locator('#sumare .latar img')).toBeInViewport()
    await context.close()
  }
})

test('AT08 poster jalur ringan hanya untuk bab yang dekat', async ({ page }) => {
  const posters = new Set<string>()
  page.on('request', (r) => void (r.url().includes('/poster/') && posters.add(r.url().split('/').pop()!)))
  await page.goto(url('lengkap'))
  await ready(page)
  await page.waitForLoadState('networkidle')
  expect([...posters]).toContain('beranda-lebar.webp')
  expect([...posters]).not.toContain('senja-lebar.webp')
})

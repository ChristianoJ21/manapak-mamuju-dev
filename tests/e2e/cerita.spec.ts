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
  await tabTo(page, '#menu a[data-nav="tentang"]')
  await page.keyboard.press('Enter')
  await expect(page.locator('#judul-tentang')).toBeFocused()
  await tabTo(page, '#tentang a[href="/#peta"]')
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

test('peta berlapis: keempat lapisan desa itu sendiri, foto hanya dari desa yang sama, kredit terbaca', async ({ page }) => {
  await page.goto(url('lengkap', '/#sumare'))
  await ready(page)
  for (const [id, photos] of [['tapandullu', ['F01', 'F02']], ['sumare', ['F03', 'F04']]] as const) {
    const map = page.locator(`#${id} .lapis`)
    await map.scrollIntoViewIfNeeded()
    expect(await map.locator('.lapis-lembar').evaluateAll((all) => all.map((i) => i.getAttribute('src')))).toEqual(['citra.webp', 'kontur.svg', 'jaringan.svg', 'atap.svg'].map((f) => `/geo/${id}-${f}`))
    await expect.poll(() => map.locator('.lapis-lembar').evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
    expect(await map.locator('.lapis-foto img').evaluateAll((all) => all.map((i) => i.getAttribute('src')))).toEqual(photos.map((f) => `/media/foto-${f}.webp`))
    await expect(map).toContainText('Contains modified Copernicus Sentinel data 2026')
  }
})

test('kaki halaman: media sosial, surel dan narahubung yang disetujui', async ({ page }) => {
  await page.goto(url('lengkap'))
  expect(await page.locator('.kaki .kontak a').evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(['https://www.instagram.com/contoh', 'https://www.tiktok.com/@contoh', 'mailto:tim@contoh.example', 'https://wa.me/6280000000001'])
  await page.goto(url('kosong'))
  await expect(page.locator('.kontak')).toHaveCount(0)
  await expect(page.locator('.kaki')).toContainText('Kontak resmi ditampilkan setelah disahkan.')
  await expect(page.locator('#mitra a.tombol')).toHaveAttribute('href', '/program')
})

for (const width of [390, 1440])
  test(`bar atas memuat pilihan Desa dan tombol Kontak yang membuka WhatsApp, lebar ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(url('lengkap', '/program'))
    if (width < 1280) await page.locator('.tombol-menu').click()
    await expect(page.locator('#menu li')).toHaveText(['Tentang', 'Peta desa', /^Desa/, 'Program', 'Kalender', 'Tim', 'Dokumentasi', 'Mitra', 'Kontak'])
    const village = page.locator('#menu a[data-nav="sumare"]')
    await expect(village).toBeHidden()
    await page.locator('#menu summary').click()
    await expect(village).toBeVisible()
    const dialog = page.getByRole('dialog', { name: 'Hubungi kami' })
    await expect(dialog).toBeHidden()
    await page.locator('#menu').getByRole('button', { name: 'Kontak' }).click()
    await expect(dialog.getByRole('link', { name: 'Narahubung 01 +62 800-0000-0001 lewat WhatsApp' })).toHaveAttribute('href', 'https://wa.me/6280000000001')
    await expect(dialog.getByRole('link')).toHaveCount(4)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    await dialog.getByRole('button', { name: 'Tutup' }).click()
    await expect(dialog).toBeHidden()
    await expect(village).toBeHidden()
    await page.locator('#menu summary').press('Enter')
    await village.click()
    await expect(page.locator('#judul-sumare')).toBeFocused()
    await expect(village).toBeHidden()
  })

test('kalender: satu bulan sekali tampil, rincian acara muncul setelah diketuk', async ({ page }) => {
  await page.goto(url('lengkap', '/kalender'))
  await expect(page.locator('.catatan')).toContainText('Ini contoh jadwal.')
  await expect(page.locator('.bulan h2')).toHaveText('Juli 2027')
  await expect(page.locator('.acara:popover-open')).toHaveCount(0)
  const event = page.getByRole('button', { name: 'Bersih pantai' })
  await event.press('Enter') // Safari tidak memberi fokus pada tombol yang diklik
  const detail = page.getByRole('dialog', { name: 'Bersih pantai' })
  for (const text of ['24 Juli 2027', 'Desa Tapandullu dan Sumare', 'Memungut dan memilah sampah', 'Contoh']) await expect(detail).toContainText(text)
  await page.keyboard.press('Escape')
  await expect(detail).toBeHidden()
  await expect(event).toBeFocused()
  // Lomba antar-dusun 30 Juli sampai 1 Agustus tampil di kedua bulan.
  await expect(page.getByRole('button', { name: 'Lomba antar-dusun' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Bulan berikutnya' }).click()
  await expect(page.locator('.bulan h2')).toHaveText('Agustus 2027')
  await expect(page.getByRole('button', { name: 'Bulan berikutnya' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Lomba antar-dusun' })).toHaveCount(1)
  await page.goto(url('kosong', '/kalender'))
  await expect(page.locator('main')).toContainText('Jadwal ditampilkan di sini setelah disepakati bersama warga.')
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
  await page.locator('#menu a[data-nav="tentang"]').click()
  await expect(page.locator('#judul-tentang')).toBeFocused()
  const before = await page.evaluate(() => history.length)
  const place = await scrollY(page)
  await page.locator('#menu a[data-nav="tim"]').click()
  await expect(page).toHaveURL(/#tim$/)
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 700)
  await expect.poll(() => scrollY(page)).toBeGreaterThan(place + 3000)
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
  await page.goBack()
  await expect(page).toHaveURL(/#tentang$/)
  await expect.poll(async () => Math.abs((await scrollY(page)) - place)).toBeLessThan(3)
})

test('penanda pasif: alamat dan menu mengikuti bab yang sedang dibaca', async ({ page }) => {
  await page.goto(url('lengkap'))
  await ready(page)
  await page.evaluate(() => window.scrollTo(0, document.getElementById('dokumentasi')!.getBoundingClientRect().top + window.scrollY + 40))
  await expect(page.locator('#menu a[data-nav="dokumentasi"]')).toHaveAttribute('aria-current', 'true')
  await expect(page).toHaveURL(/#dokumentasi$/)
})

test('AT06 calon mitra dan proposal kosong tidak tertaut', async ({ page }) => {
  await page.goto(url('lengkap', '/#mitra'))
  await ready(page)
  await expect(page.locator('body')).not.toContainText('Calon Mitra Uji')
  await expect(page.getByRole('link', { name: /Unduh|Proposal/ })).toHaveCount(0)
  await expect(page.locator('#mitra a.tombol')).toHaveAttribute('href', 'mailto:tim@contoh.example')
  await expect(page.getByRole('button', { name: 'Segera tersedia' })).toBeDisabled()
  await expect(page.locator('.mitra-ruang')).toHaveCount(12)
  expect(await page.locator('a[href=""], a:not([href]), a[href="#"], a[href*="null"]').count()).toBe(0)
})

test('AT06 setelah disetujui: logo, proposal dan kontak tertaut dan benar-benar ada', async ({ page, request }) => {
  await page.goto(url('terbit', '/#mitra'))
  await ready(page)
  await expect(page.locator('.mitra-daftar a')).toHaveAttribute('href', 'https://mitra.example/')
  await expect(page.locator('.mitra-daftar img')).toHaveAttribute('alt', 'Mitra Terkonfirmasi')
  await expect(page.locator('.mitra-daftar li')).toHaveCount(12)
  await expect(page.locator('.mitra-ruang')).toHaveCount(11)
  const [senja, sponsor, foot] = await Promise.all(['#senja', '.sponsor', '.kaki'].map((q) => page.locator(q).boundingBox()))
  expect(sponsor!.y, 'logo mitra menutup halaman, sesudah senja').toBeGreaterThanOrEqual(senja!.y + senja!.height - 1)
  expect(foot!.y).toBeCloseTo(sponsor!.y + sponsor!.height, 0)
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
  await page.locator('.keping').getByRole('button', { name: 'Sumare' }).click()
  await page.getByRole('button', { name: 'Ulangi perjalanan' }).click()
  await expect(page.locator('#judul-beranda')).toBeFocused()
  await expect.poll(() => scrollY(page)).toBe(0)
  await expect(page).toHaveURL(url('lengkap'))
  await expect(page.locator('.keping').getByRole('button', { name: 'Semua desa' })).toHaveAttribute('aria-pressed', 'true')
  await ready(page)
  await expect(page.getByRole('button', { name: 'Nyalakan animasi 3D' })).toBeVisible()
})

test('Pilihan tanpa 3D yang tersimpan berlaku walau halaman lama selesai dimuat', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => localStorage.setItem('manapak-tampilan', 'ringan'))
  // Satu gambar menahan peristiwa load sampai setelah pilihan terbaca.
  await page.route('**/poster/beranda-*', async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    await route.continue()
  })
  await page.goto(url('lengkap'))
  await page.waitForTimeout(600)
  await ready(page)
})

test('Tentang memakai foto bersama kedua, sampul Dokumentasi yang pertama', async ({ page }) => {
  await page.goto(url('tigapuluh', '/#tentang'))
  await expect(page.locator('.foto-tentang img')).toHaveAttribute('alt', 'Teks alternatif G02')
  await expect(page.locator('.foto-tentang')).toContainText('Foto: Kredit G02')
  await expect(page.locator('.sampul img')).toHaveAttribute('alt', 'Teks alternatif G01')
  await page.goto(url('lengkap', '/#tentang'))
  await expect(page.locator('.foto-tentang')).toHaveCount(0)
})

test('judul tim mengikuti data', async ({ page }) => {
  await page.goto(url('tigapuluh'))
  await expect(page.locator('#judul-tim')).toHaveText('Kenali 30 anggota tim')
  await page.goto(url('kosong'))
  await expect(page.locator('#judul-tim')).toHaveText('Tim kami')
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

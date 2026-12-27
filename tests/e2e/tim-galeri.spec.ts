import { expect, test } from '@playwright/test'
import { url } from '../bahan.ts'
import { ready } from './alat.ts'

test('AT04 tim dikelompokkan menurut peran, wajah membuka profil dengan desa penempatannya', async ({ page }) => {
  await page.goto(url('lengkap', '/#tim'))
  await ready(page)
  await expect(page.locator('.tokoh')).toHaveCount(29)
  await expect(page.locator('#tim a[href^="/tim/"]')).toHaveCount(0) // tanpa tabel nama di bawah formasi
  await expect(page.locator('#tim').locator('input, select')).toHaveCount(0) // tanpa pencarian
  await expect(page.locator('.rombongan h3')).toHaveText(['Kormanit', 'Kormater', 'DDD', 'Humas & IT', 'Kormasit', 'Anggota'])
  await expect(page.locator('#tim')).not.toContainText(/kapal|subunit/i)
  await expect(page.locator('[data-peran="Humas & IT"] #wajah-M15')).toHaveAccessibleName(/Humas.*penempatan Tapandullu/)
  await page.locator('#wajah-M15').focus()
  await page.keyboard.press('Enter')
  const panel = page.locator('dialog.panel')
  await expect(panel).toContainText('Anggota 15')
  await expect(panel.locator('dt')).toHaveText(['Peran', 'Penempatan', 'Bidang', 'Klaster', 'Program'])
  await expect(panel.locator('dd').nth(1)).toHaveText('Desa Tapandullu')
  await expect(page).toHaveURL(url('lengkap', '/tim/M15'))
  await page.keyboard.press('Escape')
  await expect(page.locator('#wajah-M15')).toBeFocused()
})

test('tokoh ilustrasi berganti kalimat saat diketuk, dan tidak ada sebelum disetujui', async ({ page }) => {
  await page.goto(url('lengkap', '/#tim'))
  await ready(page)
  await expect(page.locator('.maskot-kata')).toHaveText('Halo, selamat datang di geladak!')
  await page.getByRole('button', { name: /ganti gaya/ }).click()
  await expect(page.locator('.maskot-kata')).toHaveText('Ketuk lagi, gayaku masih banyak.')
  await page.goto(url('kosong', '/#tim'))
  await expect(page.locator('.maskot')).toHaveCount(0)
})

test('AT04 formasi mengikuti jumlah data: 30, 2, lalu kosong, tanpa kotak pengisi', async ({ page }) => {
  await page.goto(url('tigapuluh', '/#tim'))
  await expect(page.locator('.tokoh')).toHaveCount(30)
  await page.goto(url('terbit', '/#tim'))
  await expect(page.locator('.tokoh')).toHaveCount(2)
  await expect(page.locator('#wajah-M15 img')).toHaveAttribute('src', '/media/anggota-M15.webp')
  await expect(page.locator('#wajah-M16 img')).toHaveCount(0) // nama disetujui, foto belum
  await expect(page.locator('#wajah-M16 .tokoh-kepala')).toHaveText('A')
  await page.goto(url('kosong', '/#tim'))
  await expect(page.locator('.tokoh')).toHaveCount(0)
  await expect(page.locator('#tim')).toContainText('setelah masing-masing menyetujuinya')
})

test('lambaian berhenti saat gerak dikurangi', async ({ page }) => {
  await page.goto(url('lengkap', '/#tim'))
  await ready(page)
  expect(await page.locator('.lambai').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
})

test('AT05 tanpa foto: sampul dan jalan ke program', async ({ page }) => {
  await page.goto(url('kosong', '/#dokumentasi'))
  await ready(page)
  await expect(page.locator('#dokumentasi')).toContainText('Dokumentasi akan ditambahkan setelah kegiatan berlangsung.')
  await expect(page.locator('#dokumentasi').getByRole('link', { name: 'Lihat rencana program' })).toHaveAttribute('href', '/program')
  await expect(page.locator('.galeri')).toHaveCount(0)
})

test('AT05 satu foto bersama: sampul memakai foto asli, album tanpa tombol geser', async ({ page }) => {
  await page.goto(url('ditarik', '/#dokumentasi'))
  await ready(page)
  await expect(page.locator('.sampul figcaption')).toContainText('Foto bersama kedua subunit. 5 Juli 2027. Kredit: Kredit F05.')
  await page.locator('#foto-F05').click()
  await expect(page.locator('dialog.lightbox')).toBeVisible()
  await expect(page.locator('dialog.lightbox').getByRole('button')).toHaveText(['Tutup'])
  await page.keyboard.press('Escape')
  await expect(page.locator('#foto-F05')).toBeFocused()
})

test('AT05 dua desa: geser tidak keluar dari filter, Escape memulihkan fokus dan filter', async ({ page }) => {
  await page.goto(url('lengkap', '/#dokumentasi'))
  await ready(page)
  await page.getByRole('group', { name: 'Desa', exact: true }).getByRole('button', { name: 'Sumare' }).click()
  await expect(page.locator('.galeri [role="status"]')).toHaveText('2 dokumentasi')
  await page.locator('#foto-F03').click()
  const box = page.locator('dialog.lightbox')
  await expect(box.locator('img')).toHaveAttribute('alt', 'Teks alternatif F03')
  await expect(box).toContainText('Kredit: Kredit F03.')
  await expect(box.getByRole('link', { name: 'Program Program Contoh 03' })).toHaveAttribute('href', '/program/P03?desa=sumare')
  await box.getByRole('button', { name: 'Berikutnya' }).click()
  await expect(box.locator('img')).toHaveAttribute('alt', 'Teks alternatif F04')
  await page.keyboard.press('ArrowRight')
  await expect(box.locator('img')).toHaveAttribute('alt', 'Teks alternatif F03')
  await page.keyboard.press('Escape')
  await expect(box).toBeHidden()
  await expect(page.locator('#foto-F03')).toBeFocused()
  await expect(page.locator('.keping').getByRole('button', { name: 'Sumare' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('group', { name: 'Jenis' }).getByRole('button', { name: 'Video' }).click()
  await expect(page.locator('.galeri')).toContainText('Belum ada dokumentasi untuk pilihan ini.')
})

test('AT05 foto rusak diganti teks, video tidak diputar otomatis', async ({ page }) => {
  await page.route('**/media/foto-F02.webp', (r) => r.abort())
  let video = 0
  page.on('request', (r) => void (r.url().endsWith('.mp4') && video++))
  await page.goto(url('lengkap', '/program/P03?desa=tapandullu'))
  await page.locator('.album-kecil').scrollIntoViewIfNeeded() // foto dimuat saat hampir terlihat
  await expect(page.locator('.album-kecil')).toContainText('Foto tidak dapat dimuat. Teks alternatif F02')
  await page.goto(url('lengkap', '/#dokumentasi'))
  await page.getByRole('group', { name: 'Jenis' }).getByRole('button', { name: 'Video' }).click()
  await page.locator('#foto-V01').click()
  await expect(page.locator('dialog.lightbox video')).toHaveJSProperty('autoplay', false)
  expect(video).toBe(0)
})

test('panggung foto: tombol memindah foto, ketuk membuka, mosaik penuh dan bisa dibentangkan', async ({ page }) => {
  await page.goto(url('tigapuluh', '/#dokumentasi'))
  await ready(page)
  const stage = page.getByRole('group', { name: 'Foto pilihan' })
  await stage.scrollIntoViewIfNeeded()
  await expect(stage.locator('li')).toHaveCount(10)
  await stage.getByRole('button', { name: 'Foto berikutnya' }).click()
  await expect(stage.locator('.sorot-alat')).toContainText('3 / 10')
  await expect(stage.locator('.sorot-kata')).toContainText('Keterangan foto G03.')
  await expect(stage.locator('#sorot-G03')).toBeInViewport({ ratio: 0.9 })
  await stage.locator('#sorot-G03').click()
  await expect(page.locator('dialog.lightbox img')).toHaveAttribute('alt', 'Teks alternatif G03')
  await page.keyboard.press('Escape')
  await expect(page.locator('#sorot-G03')).toBeFocused()

  const tiles = page.locator('.galeri-isi li')
  await expect(tiles).toHaveCount(12)
  // Satu baris sama tinggi, dan tepi kanannya rata.
  const rows = await tiles.evaluateAll((all) => {
    const by = new Map<number, DOMRect[]>()
    for (const li of all) {
      const box = li.getBoundingClientRect()
      by.set(Math.round(box.top), [...(by.get(Math.round(box.top)) ?? []), box])
    }
    return [...by.values()].map((row) => ({ right: Math.max(...row.map((b) => b.right)), spread: Math.max(...row.map((b) => b.height)) - Math.min(...row.map((b) => b.height)) }))
  })
  for (const row of rows) {
    expect(row.spread).toBeLessThan(1.5)
    expect(Math.abs(row.right - rows[0].right)).toBeLessThan(2)
  }
  const more = page.getByRole('button', { name: 'Tampilkan semua 14 dokumentasi' })
  await more.focus()
  await page.keyboard.press('Enter')
  await expect(tiles).toHaveCount(14)
  await expect(page.getByRole('button', { name: 'Tampilkan lebih sedikit' })).toBeFocused()
})

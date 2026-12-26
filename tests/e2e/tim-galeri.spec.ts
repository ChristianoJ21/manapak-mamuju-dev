import { expect, test } from '@playwright/test'
import { url } from '../bahan.ts'
import { ready } from './alat.ts'

test('AT04 cari anggota, saring subunit dan klaster, wajah dan nama membuka profil yang sama', async ({ page }) => {
  await page.goto(url('lengkap', '/#tim'))
  await ready(page)
  await expect(page.locator('.tokoh')).toHaveCount(29)
  await expect(page.locator('.daftar-nama a')).toHaveCount(29)
  await page.locator('#cari-anggota').fill('  ANGGOTA 15 ')
  await page.locator('#tim-desa').selectOption('Tapandullu')
  await expect(page.locator('.tokoh')).toHaveCount(1)
  const cluster = await page.locator('#wajah-M15').getAttribute('data-klaster')
  await page.locator('#tim-klaster').selectOption(cluster!)
  await expect(page.locator('.tokoh')).toHaveCount(1)
  for (const id of ['wajah-M15', 'nama-M15']) {
    await page.locator(`#${id}`).focus()
    await page.keyboard.press('Enter')
    const panel = page.locator('dialog.panel')
    await expect(panel).toContainText('Anggota 15')
    await expect(panel.locator('dt')).toHaveText(['Bidang', 'Klaster', 'Subunit', 'Program'])
    await expect(page).toHaveURL(url('lengkap', '/tim/M15'))
    await page.keyboard.press('Escape')
    await expect(page.locator(`#${id}`)).toBeFocused()
    await expect(page.locator('#cari-anggota')).toHaveValue('  ANGGOTA 15 ')
  }
  await page.locator('#tim-desa').selectOption('Sumare')
  await expect(page.getByText('Tidak ada anggota yang cocok')).toBeVisible()
  await page.locator('#tim').getByRole('button', { name: 'Hapus filter' }).click()
  await expect(page.locator('.tokoh')).toHaveCount(29)
})

test('AT04 formasi mengikuti jumlah data: 30, 2, lalu kosong, tanpa kotak pengisi', async ({ page }) => {
  await page.goto(url('tigapuluh', '/#tim'))
  await expect(page.locator('.tokoh')).toHaveCount(30)
  await expect(page.locator('[data-desa="Sumare"] .tokoh')).toHaveCount(15)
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
  await page.locator('#galeri-desa').selectOption('Sumare')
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
  await expect(page.locator('#galeri-desa')).toHaveValue('Sumare')
  await page.locator('#galeri-jenis').selectOption('video')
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
  await page.locator('#galeri-jenis').selectOption('video')
  await page.locator('#foto-V01').click()
  await expect(page.locator('dialog.lightbox video')).toHaveJSProperty('autoplay', false)
  expect(video).toBe(0)
})

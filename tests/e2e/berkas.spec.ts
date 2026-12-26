// Pemeriksaan pada berkas hasil build dan pada perintah build itu sendiri. Cukup dijalankan di satu peramban.
import { expect, test } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { findLeaks } from '../../skrip/periksa.ts'
import { dataDir, load, siteDir, url, type Any } from '../bahan.ts'

const textOf = (dir: string) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(html|txt|xml|json|js|css)$/.test(f)).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')

test('AT09 build publik tanpa izin tidak memuat satu pun rekaman internal', async ({ page }) => {
  expect(await findLeaks(siteDir('kosong'), 'publik', dataDir('kosong'))).toEqual([])
  const text = textOf(siteDir('kosong'))
  for (const word of ['Program Contoh', 'Anggota 01', 'Bidang 01', 'Ringkasan contoh', 'approved', 'needsReview']) expect(text).not.toContain(word)
  await page.goto(url('kosong'))
  await expect(page.locator('h1')).toHaveText('Manapak Mamuju')
  await expect(page.locator('.sorotan')).toHaveCount(0)
  await page.goto(url('kosong', '/program'))
  await expect(page.locator('.kosong')).toContainText('setelah disetujui')
})

test('AT09 rilis sebagian hanya memuat yang disetujui, gambar tanpa GPS', async () => {
  const [out, dir] = [siteDir('terbit'), dataDir('terbit')]
  expect(await findLeaks(out, 'publik', dir)).toEqual([])
  expect(readdirSync(`${out}/media`).sort()).toEqual(['anggota-M15.webp', 'foto-F01.webp', 'foto-F05.webp', 'mitra-X2.webp'])
  expect((await sharp(`${dir}/media/asli-F01.jpg`).metadata()).exif).toBeDefined() // sumbernya memang ber-GPS
  expect((await sharp(`${out}/media/foto-F01.webp`).metadata()).exif).toBeUndefined()
  const text = textOf(out)
  for (const word of ['Anggota 01', 'Program Contoh 02', 'Calon Mitra Uji', 'bukti-rahasia', 'bukti-hasil', 'Target uji Sumare', 'asli-F01', 'Kredit F02']) expect(text, word).not.toContain(word)
})

test('AT09 izin yang dicabut menghapus turunan, halaman dan alamat lama', async ({ request }) => {
  for (const file of ['/media/foto-F01.webp', '/media/anggota-M15.webp']) {
    expect((await request.get(url('terbit', file))).status()).toBe(200)
    expect((await request.get(url('ditarik', file))).status()).toBe(404)
  }
  expect(textOf(siteDir('ditarik'))).not.toContain('Keterangan foto F01')
  expect(await findLeaks(siteDir('ditarik'), 'publik', dataDir('ditarik'))).toEqual([])
})

test('AT10 data rusak menggagalkan build dan hasil lama tidak tersentuh', () => {
  const cases: [(f: Any) => void, RegExp][] = [
    [(f) => f.data.members.push({ ...f.data.members[0] }), /members\/M01: ganda/],
    [(f) => (f.data.implementations[0].programId = 'P99'), /program P99 tidak ditemukan/],
  ]
  const before = statSync(`${siteDir('kosong')}/index.html`).mtimeMs
  for (const [breakIt, message] of cases) {
    const f = load()
    breakIt(f)
    const dir = mkdtempSync(join(tmpdir(), 'manapak-'))
    writeFileSync(`${dir}/data.json`, JSON.stringify(f.data))
    writeFileSync(`${dir}/register.json`, JSON.stringify(f.register))
    const run = spawnSync(process.execPath, ['skrip/situs.ts', 'build'], { encoding: 'utf8', env: { ...process.env, MANAPAK_DATA: dir, KELUARAN: siteDir('kosong') } })
    expect(run.status).toBe(1)
    expect(run.stderr).toMatch(message)
  }
  expect(statSync(`${siteDir('kosong')}/index.html`).mtimeMs).toBe(before)
})

test('folder KELUARAN yang bukan hasil build tidak pernah dihapus', () => {
  const dir = mkdtempSync(join(tmpdir(), 'manapak-'))
  writeFileSync(`${dir}/penting.txt`, 'jangan hilang')
  const run = spawnSync(process.execPath, ['skrip/situs.ts', 'build'], { encoding: 'utf8', env: { ...process.env, MANAPAK_DATA: 'content/contoh', KELUARAN: dir } })
  expect(run.status).toBe(1)
  expect(run.stderr).toContain('bukan hasil build')
  expect(existsSync(`${dir}/penting.txt`)).toBe(true)
})

test('pemeriksa kebocoran mengenali setiap jenis kebocoran', async () => {
  const out = mkdtempSync(join(tmpdir(), 'bocor-'))
  const dir = dataDir('terbit')
  const write = (name: string, body: string) => {
    mkdirSync(join(out, name, '..'), { recursive: true })
    writeFileSync(join(out, name), body)
  }
  write('index.html', '<p>Kegiatan bersama Anggota 01 dan 12/345678/PA/12345</p>')
  write('sitemap.xml', '<loc>https://situs.example/tim/M02</loc>')
  write('program/P02.html', '<p>kosong</p>')
  write('a.js', 'const x=["Anggota 02"];//# sourceMappingURL=a.js.map')
  write('a.js.map', '{}')
  write('mentah.json', '{"needsReview":true}')
  write('dokumen/bidding.pdf', '%PDF')
  mkdirSync(`${out}/media`)
  await sharp(`${dir}/media/asli-F02.jpg`).keepExif().toFile(`${out}/media/foto-F02.webp`)
  const leaks = (await findLeaks(out, 'publik', dir)).join('\n')
  for (const sign of [
    'index.html: members/M01', 'index.html: data pribadi', 'sitemap.xml: /tim/M02', 'program/P02.html: halaman rekaman', 'a.js: members/M02', 'a.js: menunjuk ke source map', 'a.js.map: source map', 'mentah.json: memuat nama kolom privat',
    'bidding.pdf: berkas tanpa izin', 'bidding.pdf: PDF yang tidak disetujui', 'foto-F02.webp: berkas tanpa izin', 'foto-F02.webp: gambar masih memuat EXIF', 'media/foto-F01.webp: berkas yang seharusnya terbit',
  ])
    expect(leaks).toContain(sign)
  expect(existsSync(`${out}/index.html`)).toBe(true)
})

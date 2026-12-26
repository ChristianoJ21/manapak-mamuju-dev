// Membangun situs uji lewat jalur yang sama dengan rilis. Berurutan, karena Next memakai satu folder .next.
// Situs yang sudah lebih baru dari semua sumbernya tidak dibangun ulang.
import { expect, test } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { dataDir, SITES, siteDir, type Site } from './bahan.ts'

test.describe.configure({ mode: 'serial' })
const GPS = { IFD0: { Copyright: 'Pemotret rahasia' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '2/1 39/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '118/1 45/1 0/1' } }
const picture = (hue: string, path: string) => sharp({ create: { width: 1800, height: 1200, channels: 3, background: hue } }).withExif(GPS).jpeg().toFile(path)

const SOURCES = ['app', 'components', 'lib', 'skrip', 'content/contoh', 'public', 'next.config.ts', 'package-lock.json', 'tests/bahan.ts', 'tests/bangun.setup.ts']
const newest = (path: string): number =>
  /public\/(media|dokumen)$/.test(path) ? 0 : statSync(path).isDirectory() ? Math.max(0, ...readdirSync(path).map((f) => newest(join(path, f)))) : statSync(path).mtimeMs
const changed = Math.max(...SOURCES.map(newest))
const fresh = (name: Site) => existsSync(`${siteDir(name)}/index.html`) && statSync(`${siteDir(name)}/index.html`).mtimeMs > changed

for (const name of Object.keys(SITES) as Site[])
  test(`bangun ${name}`, async () => {
    test.setTimeout(120_000)
    test.skip(fresh(name), 'sudah terbaru')
    const { make, mode } = SITES[name]
    const { data, register } = make()
    const dir = dataDir(name)
    for (const folder of ['media', 'dokumen']) mkdirSync(`${dir}/${folder}`, { recursive: true })
    writeFileSync(`${dir}/data.json`, JSON.stringify(data))
    writeFileSync(`${dir}/register.json`, JSON.stringify(register))
    const photos = data.media.filter((m: { kind: string }) => m.kind === 'foto').map((m: { src: string }) => m.src)
    await Promise.all([...photos, 'asli-M15.jpg', 'asli-M16.jpg', 'logo.png'].map((src, i) => picture(`hsl(${i * 47} 45% 55%)`, `${dir}/media/${src}`)))
    writeFileSync(`${dir}/media/asli-V01.mp4`, 'bukan video sungguhan')
    writeFileSync(`${dir}/dokumen/proposal-uji.pdf`, '%PDF-1.4\n% proposal uji\n%%EOF')

    const run = spawnSync(process.execPath, ['skrip/situs.ts', 'build', mode], { encoding: 'utf8', env: { ...process.env, MANAPAK_DATA: dir, KELUARAN: siteDir(name), SITUS_URL: 'https://situs.example', NEXT_PUBLIC_TAHAN_3D: name === 'ditarik' ? '1' : '' } })
    expect(run.status, run.stdout + run.stderr).toBe(0)
  })

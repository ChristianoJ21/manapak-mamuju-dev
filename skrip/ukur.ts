// NFR01 dan NFR02: transfer awal, LCP dan CLS pada 4G simulasi dengan cache kosong, lalu laju bingkai di adegan 3D.
//   npm run ukur -- dist/publik        Setiap angka dicatat di docs/uji/kinerja.json.
import { chromium, type Browser } from '@playwright/test'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { arch, cpus, release, totalmem, type } from 'node:os'
import { serve } from './sajikan.ts'

const root = process.argv[2] ?? 'dist/publik'
const RUNS = 3
// Profil "Slow 4G" Chrome DevTools dan Lighthouse, lebih ketat daripada 4G biasa (9 Mbps, 165 ms).
const NETWORK = { nama: 'Slow 4G', unduh_kbps: 1474.56, unggah_kbps: 675, latensi_ms: 562.5, perlambatan_cpu: 4 }
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
const PATH_SECONDS = 20

const median = (all: number[]) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)]
const round = (n: number, digits = 0) => +n.toFixed(digits)

async function load(browser: Browser, url: string) {
  const context = await browser.newContext(PHONE) // konteks baru: cache kosong
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NETWORK.latensi_ms, downloadThroughput: (NETWORK.unduh_kbps * 1024) / 8, uploadThroughput: (NETWORK.unggah_kbps * 1024) / 8 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: NETWORK.perlambatan_cpu })
  await page.addInitScript(() => {
    const seen = ((window as any).ukur = { lcp: 0, unsur: '', geser: 0, mulai3d: Infinity })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { element?: Element })[]) [seen.lcp, seen.unsur] = [e.startTime, e.element ? `${e.element.tagName.toLowerCase()}#${e.element.id}` : '']
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    // Jumlah semua pergeseran, jadi tidak pernah lebih kecil daripada CLS.
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) seen.geser += e.value
    }).observe({ type: 'layout-shift', buffered: true })
    new MutationObserver(() => {
      if (seen.mulai3d === Infinity && document.querySelector('[data-renderer="memuat"]')) seen.mulai3d = performance.now()
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-renderer'] })
  })
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  const row = await page.evaluate(() => {
    const { lcp, unsur, geser, mulai3d } = (window as any).ukur
    const all = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')] as PerformanceResourceTiming[]
    const early = all.filter((r) => r.startTime < mulai3d && !r.name.endsWith('.glb'))
    return { lcp, unsur, geser, bytes: early.reduce((n, r) => n + r.transferSize, 0), berkas: early.length }
  })
  await context.close()
  return { transfer_kb: round(row.bytes / 1024), berkas: row.berkas, lcp_ms: round(row.lcp), unsur_lcp: row.unsur, cls: round(row.geser, 4) }
}

async function ride(browser: Browser, url: string, nama: string, options: object, cpu: number) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  await page.goto(url)
  await page.waitForSelector('[data-renderer="interaktif"]', { timeout: 60_000 })
  await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu })
  // Dari beranda sampai akhir Sumare: seluruh lintasan digambar di kanvas, tidak ada bagian kertas.
  const gaps = await page.evaluate(
    (ms) =>
      new Promise<number[]>((done) => {
        const end = document.getElementById('tim')!.getBoundingClientRect().top + scrollY - innerHeight
        const [out, start]: [number[], number] = [[], performance.now()]
        let last = start
        const step = (now: number) => {
          if (now > last) out.push(now - last)
          last = now
          if (now - start >= ms) return done(out)
          scrollTo({ top: (end * (now - start)) / ms, behavior: 'instant' })
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    PATH_SECONDS * 1000,
  )
  const state = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    return { renderer: document.querySelector('.cerita')!.getAttribute('data-renderer'), kepadatan: canvas ? +(canvas.width / canvas.clientWidth).toFixed(2) : null }
  })
  await context.close()
  return { nama, perlambatan_cpu: cpu, median_fps: round(1000 / median(gaps), 1), persen_5_terlambat_fps: round(1000 / gaps.toSorted((a, b) => b - a)[Math.floor(gaps.length * 0.05)], 1), bingkai: gaps.length, lebih_dari_50_ms: gaps.filter((g) => g > 50).length, akhir: state.renderer, kepadatan_piksel: state.kepadatan }
}

const { url, close } = await serve(root)
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const first = (folder: string) => readdirSync(`${root}/${folder}`).find((f) => f.endsWith('.html'))?.slice(0, -5)
const pages = ['/', ...['program', 'tim'].flatMap((folder) => (first(folder) ? [`/${folder}/${first(folder)}`] : []))]

const muat = []
for (const path of pages) {
  // Serentak supaya singkat. LCP terbaca 1–9% lebih lambat daripada satu per satu, jadi tidak menguntungkan hasil.
  const percobaan = await Promise.all(Array.from({ length: RUNS }, () => load(browser, url + path)))
  const hasil = { halaman: path, median: { transfer_kb: median(percobaan.map((r) => r.transfer_kb)), lcp_ms: median(percobaan.map((r) => r.lcp_ms)), cls: median(percobaan.map((r) => r.cls)) }, percobaan }
  muat.push(hasil)
  console.log(path, hasil.median, percobaan.map((r) => `${r.lcp_ms} ms ${r.unsur_lcp}`).join(', '))
}
const gerak = []
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }
for (const [nama, options, cpu] of [['390×844 @3', PHONE, 4], ['1440×900 @2', DESKTOP, 1]] as const) {
  gerak.push(await ride(browser, url, nama, options, cpu))
  console.log(gerak.at(-1))
}

const report = {
  tanggal: new Date().toISOString(),
  situs: root,
  versi_build: readdirSync(`${root}/_next/static`).find((f) => !['chunks', 'media', 'css'].includes(f)),
  perangkat: `${cpus()[0].model}, ${round(totalmem() / 2 ** 30)} GB, ${type()} ${release()} ${arch()}`,
  peramban: `Chromium ${browser.version()} tanpa jendela, GPU aktif`,
  jaringan: NETWORK,
  batas: { transfer_kb: 1536, lcp_ms: 2500, cls: 0.1, median_fps: 30 },
  muat,
  gerak: { lintasan_detik: PATH_SECONDS, percobaan: gerak },
}
await browser.close()
close()
mkdirSync('docs/uji', { recursive: true })
writeFileSync('docs/uji/kinerja.json', JSON.stringify(report, null, 2) + '\n')
const failed = [...muat.filter((m) => m.median.transfer_kb > 1536 || m.median.lcp_ms > 2500 || m.median.cls > 0.1).map((m) => m.halaman), ...gerak.filter((g) => g.median_fps < 30 || g.akhir !== 'interaktif').map((g) => `${g.nama}, CPU ${g.perlambatan_cpu}×`)]
console.log(failed.length ? `Di luar batas: ${failed.join('; ')}` : 'Semua di dalam batas')
process.exitCode = failed.length ? 1 : 0

// Satu pintu untuk menjalankan dan membangun situs, sama di macOS, Linux dan Windows.
//   node skrip/situs.ts dev                  pratinjau lokal dengan muat ulang otomatis
//   node skrip/situs.ts build [pratinjau]    media → build → pemeriksaan kebocoran, hasil di dist/
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

const [command = 'dev', wanted] = process.argv.slice(2)
const mode = command === 'dev' || wanted === 'pratinjau' ? 'pratinjau' : 'publik'
const out = process.env.KELUARAN || `dist/${mode}`
process.env.MANAPAK_MODE = mode // dibaca lib/content/load.ts, jadi harus lebih dahulu dari impor di bawah
const { contentDir, EMPTY_ID, loadPrivate } = await import('../lib/content/load.ts')
const { prepareMedia } = await import('./media.ts')
const { checkManifest } = await import('../lib/geo/manifestCheck.ts')

// Folder data dikirim terang-terangan, supaya berkas .env yang dibaca Next tidak bisa menunjuk data lain daripada yang diperiksa di sini.
const next = (args: string[], env = {}) => {
  const { status } = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', ...args], { stdio: 'inherit', env: { ...process.env, MANAPAK_DATA: contentDir, ...env } })
  if (status) process.exit(status)
}
const stop = (message: string): never => {
  console.error(message)
  process.exit(1)
}

// Folder hasil yang lama dihapus di akhir, jadi hanya boleh folder yang memang hasil build.
if (command === 'build' && existsSync(out) && readdirSync(out).length && !existsSync(join(out, '_next'))) stop(`${out} berisi berkas lain, bukan hasil build. Pilih KELUARAN yang lain.`)

try {
  for (const line of loadPrivate().held) console.log(`Ditahan: ${line}`)
  const layers = checkManifest(JSON.parse(readFileSync('public/geo/manifest.json', 'utf8')), 'public')
  if (layers.length) throw new Error(`Geodata ditolak:\n- ${layers.join('\n- ')}`)
  const files = await prepareMedia()
  console.log(`Data: ${contentDir}. Mode: ${mode}. Media dan dokumen: ${files.length}.`)
} catch (error) {
  stop((error as Error).message)
}

// Hanya bisa dibuka dari komputer ini: pratinjau memuat data yang belum disetujui.
if (command === 'dev') next(['dev', '--hostname', '127.0.0.1', '--port', process.env.PORT || '3000'], { KELUARAN: '' })
else if (command === 'build') {
  if (mode === 'publik' && !process.env.SITUS_URL) console.warn('SITUS_URL belum diisi. Sitemap dan gambar berbagi memakai alamat lokal.')
  // Hasil baru menggantikan yang lama hanya setelah lolos. Build yang gagal tidak menyentuh versi yang aman.
  const fresh = `${out}-baru`
  rmSync(fresh, { recursive: true, force: true })
  next(['build'], { KELUARAN: fresh })
  for (const folder of ['program', 'tim']) for (const name of ['', '.html', '.txt']) rmSync(join(fresh, folder, EMPTY_ID + name), { recursive: true, force: true })
  const { findLeaks } = await import('./periksa.ts')
  const leaks = await findLeaks(fresh, mode)
  if (leaks.length) {
    rmSync(fresh, { recursive: true, force: true })
    stop(`Build ditolak, ${leaks.length} kebocoran. Hasil lama di ${out} tidak diubah.\n- ${leaks.join('\n- ')}`)
  }
  rmSync(out, { recursive: true, force: true })
  mkdirSync(dirname(out), { recursive: true })
  renameSync(fresh, out)
  console.log(`Lolos pemeriksaan kebocoran. Hasil: ${out}`)
} else stop(`Perintah tidak dikenal: ${command}`)

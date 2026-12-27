// Pemeriksaan kebocoran pada hasil build. Membaca data mentah sendiri, tidak memakai penyaring situs,
// supaya kesalahan di penyaring ikut ketahuan.  node skrip/periksa.ts dist/publik [publik|pratinjau]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import sharp from 'sharp'
import { PERSONAL_DATA } from '../lib/content/ContentValidator.ts'
import { contentDir } from '../lib/content/load.ts'
import { hasVideoLocation } from './media.ts'

type Row = Record<string, any>
const NIM = /\b\d{2}\/\d{6}\/[A-Z]{2,3}\/\d{5}\b/
const PRIVATE_KEYS = /\b(needsReview|deckPage|evidenceRef|allowedOrigins|statusLog|publicAssetIds)\b/
const TEXT = new Set(['.html', '.txt', '.xml', '.json', '.svg', '.css', '.webmanifest'])
const IMAGE = new Set(['.webp', '.jpg', '.jpeg', '.png', '.avif'])

export async function findLeaks(out: string, mode: 'publik' | 'pratinjau', dir = contentDir): Promise<string[]> {
  const read = (name: string) => JSON.parse(readFileSync(join(dir, name), 'utf8'))
  const [data, register]: Row[] = [read('data.json'), read('register.json')]
  const preview = mode === 'pratinjau'
  const approvedBy = (ref: string) => register.approvals.some((a: Row) => a.ref === ref)

  const secret = new Map<string, string>()
  const open = new Set<string>()
  const paths = new Set(['/', '/program', '/kalender'])
  const files = new Set<string>()
  const texts = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(texts) : [])
  const sort = (ref: string, isOpen: boolean, ...values: unknown[]) => {
    for (const v of values.flatMap(texts)) isOpen ? open.add(v) : secret.set(v, ref)
  }

  const programOpen = new Map<string, boolean>()
  for (const p of data.programs) {
    const pairs = data.implementations.filter((i: Row) => i.programId === p.id && (preview || i.approved))
    const shown = (preview || (p.approved && !p.needsReview)) && pairs.length > 0
    programOpen.set(p.id, shown)
    sort(`programs/${p.id}`, shown, p.name, p.brief)
    if (shown) paths.add(`/program/${p.id}`)
  }
  for (const m of data.members) {
    const shown = preview || m.approved
    // Divisi "Humas & IT" yang terbit juga membuka kata "IT", supaya peran anggota lain tidak dikira bocor.
    sort(`members/${m.id}`, shown, m.name, m.role, m.division, m.division?.split(' & '))
    if (shown) paths.add(`/tim/${m.id}`)
    if (m.portrait) secret.set(m.portrait.src, `members/${m.id}/portrait`)
    if (shown && m.portrait?.approved) files.add(`media/anggota-${m.id}.webp`)
  }
  for (const i of data.implementations) {
    const ref = `implementations/${i.programId}/${i.village}`
    const shown = (preview || i.approved) && programOpen.get(i.programId)!
    sort(ref, shown, i.purpose, i.need, i.plan, i.audience, i.target, i.result)
    sort(ref, false, i.evidenceRef)
    if (i.point) sort(ref, shown && i.point.verified && i.point.visibility === 'exact', i.point.coordinates.flatMap((n: number) => [String(n), n.toFixed(5)]))
  }
  for (const m of data.media) {
    const shown = preview || m.approved
    sort(`media/${m.id}`, shown, m.caption, m.alt, m.credit)
    if (m.src.startsWith('https:')) sort(`media/${m.id}`, shown, m.src)
    else {
      secret.set(m.src, `media/${m.id}`)
      if (shown) files.add(`media/${m.kind}-${m.id}.${m.kind === 'foto' ? 'webp' : 'mp4'}`)
    }
  }
  for (const p of data.partners) {
    const shown = p.confirmed && (preview || p.approved)
    sort(`partners/${p.id}`, shown, p.name, p.url)
    if (p.logo) secret.set(p.logo.src, `partners/${p.id}/logo`)
    if (shown && p.logo?.approved) files.add(`media/mitra-${p.id}.webp`)
  }
  for (const s of data.supports ?? []) sort(`supports/${s.id}`, preview || s.approved, s.name, s.brief)
  const contacts: string[] = [] // hanya kontak yang disetujui yang boleh terbaca sebagai telepon atau surel
  for (const s of data.socials ?? []) {
    const shown = preview || s.approved
    const digits = s.value.replace(/[ -]/g, '')
    sort(`socials/${s.id}`, shown, s.label, s.value, digits)
    if (shown) contacts.push(s.value, digits)
  }
  for (const e of data.events ?? []) sort(`events/${e.id}`, preview || e.approved, e.title, e.note)
  if (data.plan) sort('plan', preview || data.plan.approved, data.plan.activities)
  if (data.mascot) sort('mascot', preview || data.mascot.approved, data.mascot.name, data.mascot.lines)
  for (const key of ['contactUrl', 'proposalUrl']) sort(key, approvedBy(`config/${key}`), data[key])
  if (data.proposalUrl?.startsWith('/dokumen/') && approvedBy('config/proposalUrl')) files.add(data.proposalUrl.slice(1))
  for (const a of register.approvals) sort(`register/${a.ref}`, false, a.by, a.evidence)

  // Nama panggilan sering pendek, jadi dicocokkan sebagai kata utuh. Di JavaScript hanya sebagai teks berkutip.
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const needles = [...secret].filter(([v]) => v.trim().length > 1 && !open.has(v)).map(([value, ref]) => ({ ref, word: new RegExp(`(?<![\\p{L}\\p{N}])${escape(value)}(?![\\p{L}\\p{N}])`, 'u'), quoted: new RegExp(`(["'\`])${escape(value)}\\1`), long: value.length >= 12 }))

  const leaks: string[] = []
  const all = (readdirSync(out, { recursive: true, withFileTypes: true }) as { isFile(): boolean; parentPath: string; name: string }[]).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))
  for (const path of all) {
    const name = relative(out, path).split('\\').join('/')
    const kind = extname(name).toLowerCase()
    const leak = (why: string) => leaks.push(`${name}: ${why}`)

    if (kind === '.map') leak('source map')
    if (/^(media|dokumen)\//.test(name) && !files.has(name)) leak('berkas tanpa izin tampil')
    if (kind === '.pdf' && !files.has(name)) leak('PDF yang tidak disetujui')
    if (IMAGE.has(kind)) {
      const meta = await sharp(path).metadata()
      if (meta.exif || meta.xmp || meta.iptc) leak('gambar masih memuat EXIF, XMP atau IPTC')
      continue
    }
    if (['.mp4', '.mov'].includes(kind) && hasVideoLocation(readFileSync(path))) leak('video memuat lokasi')
    if (kind === '.pdf') {
      const raw = readFileSync(path, 'latin1')
      for (const n of needles) if (n.word.test(raw)) leak(`PDF menyebut ${n.ref}`)
      continue
    }
    if (kind !== '.js' && !TEXT.has(kind)) continue

    const raw = readFileSync(path, 'utf8')
    if (/sourceMappingURL=(?!data:)/.test(raw)) leak('menunjuk ke source map')
    if (PRIVATE_KEYS.test(raw)) leak(`memuat nama kolom privat ${raw.match(PRIVATE_KEYS)![0]}`)
    if (kind === '.js') {
      if (NIM.test(raw)) leak('pola NIM')
      for (const n of needles) if (n.long ? n.word.test(raw) : n.quoted.test(raw)) leak(n.ref)
      continue
    }
    const text = raw.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('\\"', '"').replace(/\/_next\/static\/[\w./~-]+/g, '')
    const rest = contacts.reduce((t, c) => t.replaceAll(c, ''), text)
    if (kind !== '.css' && PERSONAL_DATA.test(rest)) leak(`data pribadi: ${rest.match(PERSONAL_DATA)![0].slice(0, 6)}…`)
    for (const n of needles) if (n.word.test(text)) leak(n.ref)
  }

  for (const file of files) if (!existsSync(join(out, file))) leaks.push(`${file}: berkas yang seharusnya terbit tidak ada`)
  const listed = [...readFileSync(join(out, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  for (const path of listed) if (!paths.has(path)) leaks.push(`sitemap.xml: ${path} bukan rekaman publik`)
  for (const folder of ['program', 'tim'])
    for (const name of existsSync(join(out, folder)) ? readdirSync(join(out, folder)) : []) {
      if (name.endsWith('.html') && !paths.has(`/${folder}/${name.slice(0, -5)}`)) leaks.push(`${folder}/${name}: halaman rekaman yang tidak terbit`)
    }
  if (preview && !readFileSync(join(out, 'index.html'), 'utf8').includes('noindex')) leaks.push('index.html: pratinjau harus noindex')
  return leaks
}

if (process.argv[1]?.endsWith('periksa.ts')) {
  const out = process.argv[2] ?? 'dist/publik'
  const mode = (process.argv[3] ?? (out.endsWith('pratinjau') ? 'pratinjau' : 'publik')) === 'pratinjau' ? 'pratinjau' : 'publik'
  const leaks = await findLeaks(out, mode)
  console.log(leaks.length ? `GAGAL, ${leaks.length} temuan di ${out}:\n- ${leaks.join('\n- ')}` : `Lolos: ${out} diperiksa sebagai ${mode} terhadap ${contentDir}`)
  process.exitCode = leaks.length ? 1 : 0
}

// Fixture bersama: semua data uji berasal dari content/contoh, tidak pernah dari data tim.
import { readFileSync } from 'node:fs'

export type Any = any // fixture sengaja diubah dan dirusak di banyak uji
const read = (p: string): Any => JSON.parse(readFileSync(p, 'utf8'))
export const load = (dir = 'content/contoh') => ({ data: read(`${dir}/data.json`), register: read(`${dir}/register.json`) })

export function approve(f: Any, record: Any, ref: string) {
  record.approved = true
  allow(f, ref)
}
export const allow = (f: Any, ref: string) => f.register.approvals.push({ ref, by: 'Pemeriksa uji', date: '2027-01-10', evidence: 'uji/bukti-rahasia' })
export const find = (f: Any, programId: string, village: string) => f.data.implementations.find((i: Any) => i.programId === programId && i.village === village)
export function approveEverything(f: Any) {
  for (const m of f.data.members) approve(f, m, `members/${m.id}`)
  for (const p of f.data.programs) approve(f, p, `programs/${p.id}`)
  for (const i of f.data.implementations) approve(f, i, `implementations/${i.programId}/${i.village}`)
}

const photo = (id: string, extra: Any) => ({ id, kind: 'foto', src: `asli-${id}.jpg`, alt: `Teks alternatif ${id}`, caption: `Keterangan foto ${id}.`, date: '2027-07-05', credit: `Kredit ${id}`, category: 'kegiatan', village: null, programId: null, approved: false, ...extra })

/** Pratinjau lengkap: hasil dan album fiktif hanya untuk P03 di Tapandullu, galeri dari dua desa, satu calon mitra. */
export function complete() {
  const f = load()
  const south = find(f, 'P03', 'Tapandullu')
  Object.assign(south, {
    status: 'berlangsung', purpose: 'Tujuan uji.', need: 'Kebutuhan uji.', plan: 'Rencana uji.', audience: 'Sasaran uji.', dates: { start: '2027-07-01', end: '2027-07-20' },
    target: { summary: 'Target uji Tapandullu.', metrics: [{ label: 'dipetakan', value: 12, unit: 'sumur' }] }, result: { summary: 'Hasil uji Tapandullu.', metrics: [{ label: 'dipetakan', value: 7, unit: 'sumur' }] },
    evidenceRef: 'uji/bukti-hasil', mediaIds: ['F01', 'F02'], memberIds: ['M15', 'M01'],
  })
  Object.assign(find(f, 'P03', 'Sumare'), { target: { summary: 'Target uji Sumare.', metrics: [] }, mediaIds: ['F03'], memberIds: ['M16'] })
  const ref = 'implementations/P03/Tapandullu'
  f.register.statusLog.push({ ref, from: 'usulan', to: 'terjadwal', date: '2027-06-01' }, { ref, from: 'terjadwal', to: 'berlangsung', date: '2027-07-01' })
  f.data.media = [
    photo('F01', { village: 'Tapandullu', programId: 'P03' }), photo('F02', { village: 'Tapandullu', programId: 'P03' }), photo('F03', { village: 'Sumare', programId: 'P03' }),
    photo('F04', { category: 'keseharian', village: 'Sumare' }), photo('V01', { kind: 'video', src: 'asli-V01.mp4', category: 'keseharian', village: 'Tapandullu' }),
  ]
  f.data.partners = [{ id: 'X1', name: 'Calon Mitra Uji', logo: null, url: 'https://calon.example/', confirmed: false, approved: false }]
  f.register.allowedOrigins.push('https://calon.example')
  return f
}
/** Batas atas: anggota ke-30 dan cukup foto untuk panggung dan tombol bentang. */
export function thirtyMembers() {
  const f = load()
  f.data.members.push({ ...f.data.members.at(-1), id: 'M30', name: 'Anggota 30', village: 'Sumare' })
  f.data.media = Array.from({ length: 14 }, (_, i) => photo(`G${String(i + 1).padStart(2, '0')}`, { category: i < 2 ? 'bersama' : 'kegiatan', ratio: [2.2, 3.1, 1.8, 2.6][i % 4], village: i % 2 ? 'Sumare' : 'Tapandullu' }))
  return f
}
/** Rilis publik sebagian: sebagian disetujui, sisanya harus tidak terlihat di mana pun. */
export function partlyPublished() {
  const f = complete()
  const row = (list: string, id: string) => f.data[list].find((r: Any) => r.id === id)
  row('members', 'M15').portrait = { src: 'asli-M15.jpg', approved: false }
  approve(f, row('members', 'M15').portrait, 'members/M15/portrait')
  row('members', 'M16').portrait = { src: 'asli-M16.jpg', approved: false } // nama boleh, foto belum
  for (const id of ['M15', 'M16']) approve(f, row('members', id), `members/${id}`)
  for (const id of ['P01', 'P03', 'P19']) approve(f, row('programs', id), `programs/${id}`)
  for (const [id, village] of [['P01', 'Sumare'], ['P03', 'Tapandullu'], ['P19', 'Sumare']]) approve(f, find(f, id, village), `implementations/${id}/${village}`)
  f.data.media.push(photo('F05', { category: 'bersama', caption: 'Foto bersama kedua subunit.' }))
  for (const id of ['F01', 'F05']) approve(f, row('media', id), `media/${id}`)
  f.data.partners.push({ id: 'X2', name: 'Mitra Terkonfirmasi', logo: { src: 'logo.png', approved: false }, url: 'https://mitra.example/', confirmed: true, approved: false })
  approve(f, row('partners', 'X2'), 'partners/X2')
  approve(f, row('partners', 'X2').logo, 'partners/X2/logo')
  approve(f, row('supports', 'D1'), 'supports/D1')
  Object.assign(f.data, { contactUrl: 'https://kontak.example/tim', proposalUrl: '/dokumen/proposal-uji.pdf', publicAssetIds: ['proposal-uji'] })
  f.register.allowedOrigins.push('https://mitra.example', 'https://kontak.example')
  for (const ref of ['config/contactUrl', 'config/proposalUrl']) allow(f, ref)
  return f
}
/** Rilis yang sama setelah izin F01 dan foto M15 dicabut. */
export function withdrawn() {
  const f = partlyPublished()
  f.data.media.find((m: Any) => m.id === 'F01').approved = false
  f.data.members.find((m: Any) => m.id === 'M15').portrait.approved = false
  return f
}

export const SITES = {
  lengkap: { port: 4831, mode: 'pratinjau', make: complete },
  tigapuluh: { port: 4832, mode: 'pratinjau', make: thirtyMembers },
  kosong: { port: 4833, mode: 'publik', make: load },
  terbit: { port: 4834, mode: 'publik', make: partlyPublished },
  ditarik: { port: 4835, mode: 'publik', make: withdrawn },
} as const
export type Site = keyof typeof SITES
export const siteDir = (name: Site) => `dist/uji/${name}`
export const dataDir = (name: Site) => `dist/uji/data/${name}`
export const url = (name: Site, path = '/') => `http://127.0.0.1:${SITES[name].port}${path}`

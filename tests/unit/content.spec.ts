import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { toPublic, validateContent } from '../../lib/content/ContentValidator.ts'
import { filterMembers, filterPrograms, parseProgramFilters } from '../../lib/content/public.ts'
import { approve, approveEverything, find, load, type Any } from '../bahan.ts'

const errorsOf = ({ data, register }: Any) => validateContent(data, register).errors.join('\n')

function publish(f: Any, mode: 'publik' | 'pratinjau') {
  const { data, errors } = validateContent(f.data, f.register)
  expect(errors).toEqual([])
  return toPublic(data!, mode)
}
const none = { q: '', desa: null, tema: null, klaster: null, status: null }

// Data privat hanya ada di komputer tim. Uji yang sama dijalankan pada keduanya.
for (const dir of ['content/contoh', 'content/private'].filter((d) => existsSync(`${d}/data.json`))) {
  test.describe(dir, () => {
    test('AT02 inventaris: 24 judul, 47 pasangan, 23 Tapandullu, 24 Sumare', () => {
      const c = publish(load(dir), 'pratinjau')
      expect(c.members).toHaveLength(29)
      expect(c.members.filter((m) => m.village === 'Tapandullu')).toHaveLength(15)
      expect(c.members.filter((m) => m.village === 'Sumare')).toHaveLength(14)
      expect(c.programs).toHaveLength(24)
      expect(c.programs.flatMap((p) => p.implementations)).toHaveLength(47)
      expect(filterPrograms(c.programs, { ...none, desa: 'Tapandullu' })).toHaveLength(23)
      expect(filterPrograms(c.programs, { ...none, desa: 'Sumare' })).toHaveLength(24)
    })

    test('AT02 P01 hanya ada di Sumare', () => {
      const c = publish(load(dir), 'pratinjau')
      const q = `  ${c.programs.find((p) => p.id === 'P01')!.name.toUpperCase()} `
      expect(filterPrograms(c.programs, { ...none, q, desa: 'Tapandullu' })).toEqual([])
      expect(filterPrograms(c.programs, { ...none, q, desa: 'Sumare' }).map((p) => p.id)).toEqual(['P01'])
    })

    test('AT03 hasil P03 di Tapandullu tidak bocor ke Sumare', () => {
      const f = load(dir)
      Object.assign(find(f, 'P03', 'Tapandullu'), { status: 'berlangsung', result: { summary: 'Hasil uji', metrics: [{ label: 'Titik', value: 0, unit: 'titik' }] }, evidenceRef: 'uji/privat-7' })
      f.register.statusLog.push(
        { ref: 'implementations/P03/Tapandullu', from: 'usulan', to: 'terjadwal', date: '2027-06-01' },
        { ref: 'implementations/P03/Tapandullu', from: 'terjadwal', to: 'berlangsung', date: '2027-07-01' },
      )
      const p = publish(f, 'pratinjau').programs.find((x) => x.id === 'P03')!
      expect(p.implementations.find((i) => i.village === 'Tapandullu')!.result!.metrics[0].value).toBe(0)
      expect(p.implementations.find((i) => i.village === 'Sumare')!.result).toBeNull()
      expect(p.implementations.find((i) => i.village === 'Sumare')!.status).toBe('usulan')
      expect(JSON.stringify(p)).not.toContain('uji/privat-7')
    })

    test('AT04 cari anggota M15, lalu 29 → 30 → 29', () => {
      const f = load(dir)
      const m15 = f.data.members.find((m: Any) => m.id === 'M15')
      const q = ` ${m15.name.toLowerCase()} `
      const hit = filterMembers(publish(f, 'pratinjau').members, { q, desa: m15.village, klaster: m15.cluster })
      expect(hit.map((m) => m.id)).toEqual(['M15'])
      f.data.members.push({ ...m15, id: 'M30', name: 'Anggota Uji', village: 'Sumare' })
      expect(publish(f, 'pratinjau').members).toHaveLength(30)
      f.data.members.pop()
      const ids = publish(f, 'pratinjau').members.map((m) => m.id)
      expect(ids).toHaveLength(29)
      expect(new Set(ids).size).toBe(29)
    })

    test('AT09 tanpa persetujuan, keluaran publik kosong dari data internal', () => {
      const f = load(dir)
      const out = publish(f, 'publik')
      expect([out.members, out.programs, out.media, out.partners, out.supports]).toEqual([[], [], [], [], []])
      const json = JSON.stringify(out)
      for (const r of [...f.data.members, ...f.data.programs, ...f.data.supports]) expect(json).not.toContain(`"${r.name}"`)
    })

    test('AT10 P19 tertahan walau dicentang setuju', () => {
      const f = load(dir)
      approveEverything(f)
      const ids = publish(f, 'publik').programs.map((p) => p.id)
      expect(ids).toHaveLength(23)
      expect(ids).not.toContain('P19')
      expect(publish(f, 'pratinjau').programs.find((p) => p.id === 'P19')!.held).toBe(true)
    })
  })
}

test.describe('ContentValidator menolak data rusak', () => {
  const cases: [string, (f: Any) => void, RegExp][] = [
    ['ID ganda', (f) => f.data.members.push({ ...f.data.members[0] }), /M01.*ganda/],
    ['pasangan program dan desa ganda', (f) => f.data.implementations.push({ ...f.data.implementations[0] }), /P01\/Sumare.*ganda/],
    ['relasi yatim', (f) => (f.data.implementations[0].programId = 'P99'), /P99.*tidak ditemukan/],
    ['anggota yatim', (f) => f.data.implementations[0].memberIds.push('M99'), /M99.*tidak ditemukan/],
    ['status di luar daftar', (f) => (f.data.implementations[0].status = 'terlaksana'), /status/],
    ['desa di luar daftar', (f) => (f.data.members[0].village = 'Rangas'), /village/],
    ['tanggal terbalik', (f) => (f.data.implementations[0].dates = { start: '2027-08-02', end: '2027-08-01' }), /tanggal/],
    ['kolom terlarang', (f) => (f.data.members[0].nim = 'x'), /nim/i],
    ['disetujui tanpa bukti', (f) => (f.data.members[0].approved = true), /members\/M01.*bukti/],
    ['hasil tanpa bukti', (f) => (f.data.implementations[0].result = { summary: 'x', metrics: [] }), /P01\/Sumare.*hasil/],
    ['lompatan status tanpa catatan', (f) => {
      f.data.implementations[0].status = 'selesai'
      f.register.statusLog.push({ ref: 'implementations/P01/Sumare', from: 'usulan', to: 'selesai', date: '2027-07-01' })
    }, /usulan → selesai/],
    ['status berubah tanpa catatan revisi', (f) => (f.data.implementations[0].status = 'terjadwal'), /P01\/Sumare.*catatan/],
    ['URL di luar daftar asal', (f) => (f.data.contactUrl = 'https://contoh.example/kontak'), /contactUrl.*asal/],
    ['URL bukan HTTPS', (f) => (f.data.contactUrl = 'http://contoh.example'), /contactUrl/],
    ['media tidak sesuai relasi', (f) => {
      f.data.media.push({ id: 'F01', kind: 'foto', src: 'a.jpg', alt: 'a', caption: 'c', date: '2027-07-01', credit: 'k', category: 'kegiatan', village: 'Tapandullu', programId: 'P03', approved: false })
      find(f, 'P03', 'Sumare').mediaIds.push('F01')
    }, /F01.*P03\/Sumare/],
    ['nomor telepon di teks yang disetujui', (f) => {
      f.data.programs[0].brief = 'Hubungi 0812-3456-7890'
      approve(f, f.data.programs[0], 'programs/P01')
    }, /programs\/P01.*pribadi/],
  ]
  for (const [name, breakIt, message] of cases)
    test(name, () => {
      const f = load('content/contoh')
      breakIt(f)
      expect(errorsOf(f)).toMatch(message)
    })
})

test('titik tersembunyi atau belum terverifikasi tidak pernah dikirim', () => {
  const at = (visibility: string, verified: boolean) => {
    const f = load('content/contoh')
    find(f, 'P03', 'Sumare').point = { type: 'Point', coordinates: [118.123456, -2.654321], source: 'uji', surveyedAt: '2027-07-01', accuracyM: 5, verified, visibility }
    return JSON.stringify(publish(f, 'pratinjau'))
  }
  for (const json of [at('hidden', true), at('village', true), at('exact', false)]) expect(json).not.toContain('118.123456')
  expect(at('exact', true)).toContain('118.123456')
})

test('AT06 calon mitra dan logo tanpa izin tidak tampil', () => {
  const f = load('content/contoh')
  f.data.partners.push({ id: 'X1', name: 'Calon Mitra', logo: null, url: null, confirmed: false, approved: false })
  approve(f, f.data.partners[0], 'partners/X1')
  for (const mode of ['publik', 'pratinjau'] as const) expect(JSON.stringify(publish(f, mode))).not.toContain('Calon Mitra')
  Object.assign(f.data.partners[0], { confirmed: true, logo: { src: 'logo.svg', approved: false } })
  const out = publish(f, 'publik')
  expect(out.partners).toEqual([{ id: 'X1', name: 'Calon Mitra', logo: null, url: null }])
  expect([out.contactUrl, out.documentUrl]).toEqual([null, null])
})

test('izin foto terpisah dari izin nama', () => {
  const f = load('content/contoh')
  f.data.members[0].portrait = { src: 'm01.jpg', approved: false }
  approve(f, f.data.members[0], 'members/M01')
  expect(publish(f, 'publik').members[0].portrait).toBeNull()
  approve(f, f.data.members[0].portrait, 'members/M01/portrait')
  expect(publish(f, 'publik').members[0].portrait).toBe('/media/anggota-M01.webp')
})

test('filter dari URL: yang sah dipakai, yang asing dilaporkan', () => {
  const { filters, invalid } = parseProgramFilters(new URLSearchParams('desa=sumare&klaster=SAINTEK&tema=ekowisata-budaya&status=hilang&desa2=x'))
  expect(filters).toEqual({ q: '', desa: 'Sumare', klaster: 'Saintek', tema: 'Ekowisata Budaya', status: null })
  expect(invalid).toEqual(['status=hilang'])
})

test('filter desa dan status diperiksa pada catatan yang sama', () => {
  const f = load('content/contoh')
  find(f, 'P03', 'Tapandullu').status = 'terjadwal'
  f.register.statusLog.push({ ref: 'implementations/P03/Tapandullu', from: 'usulan', to: 'terjadwal', date: '2027-06-01' })
  const { programs } = publish(f, 'pratinjau')
  expect(filterPrograms(programs, { ...none, status: 'terjadwal', desa: 'Tapandullu' }).map((p) => p.id)).toEqual(['P03'])
  expect(filterPrograms(programs, { ...none, status: 'terjadwal', desa: 'Sumare' })).toEqual([])
})

test('sorotan desa hanya memuat program yang tayang di desa itu', () => {
  const f = load('content/contoh')
  f.data.highlights = { Tapandullu: ['P03', 'P07'], Sumare: ['P01'] }
  expect(publish(f, 'pratinjau').highlights).toEqual({ Tapandullu: ['P03', 'P07'], Sumare: ['P01'] })
  expect(publish(f, 'publik').highlights).toEqual({ Tapandullu: [], Sumare: [] })
  f.data.highlights.Tapandullu = ['P01']
  expect(errorsOf(f)).toContain('highlights/Tapandullu: P01/Tapandullu')
})

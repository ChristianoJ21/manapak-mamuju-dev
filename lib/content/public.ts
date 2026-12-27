// Tipe dan logika yang aman dikirim ke peramban. Berkas ini tidak boleh membaca data privat.

export const VILLAGES = ['Tapandullu', 'Sumare'] as const
export const CLUSTERS = ['Agro', 'Saintek', 'Medika', 'Soshum'] as const
export const TOPICS = ['Infrastruktur', 'Lingkungan', 'Kesehatan', 'Pendidikan', 'Ekowisata Budaya', 'Pertanian Hewani'] as const
export const STATUSES = ['usulan', 'terjadwal', 'berlangsung', 'selesai', 'batal'] as const
export const CATEGORIES = ['bersama', 'kegiatan', 'keseharian', 'persiapan'] as const
export const SOCIALS = ['instagram', 'tiktok', 'surel', 'telepon'] as const

export type Village = (typeof VILLAGES)[number]
export type Cluster = (typeof CLUSTERS)[number]
export type Topic = (typeof TOPICS)[number]
export type Status = (typeof STATUSES)[number]
export type Category = (typeof CATEGORIES)[number]
export type Mode = 'pratinjau' | 'publik'

export type Outcome = { summary: string; metrics: { label: string; value: number; unit: string }[] }
export type Implementation = {
  village: Village
  status: Status
  purpose: string | null
  need: string | null
  plan: string | null
  audience: string | null
  dates: { start: string; end: string | null } | null
  target: Outcome | null
  result: Outcome | null
  point: { lon: number; lat: number; accuracyM: number; source: string; surveyedAt: string } | null
  memberIds: string[]
  mediaIds: string[]
}
export type Program = { id: string; name: string; topic: Topic; clusters: Cluster[]; brief: string; held: boolean; implementations: Implementation[] }
export type Member = { id: string; name: string; field: string; cluster: Cluster; village: Village; portrait: string | null; role: string | null; division: string | null }
export type Media = {
  id: string
  kind: 'foto' | 'video'
  src: string
  alt: string
  caption: string
  date: string
  /** Hari terakhir, bila yang diketahui hanya rentangnya. */
  until: string | null
  /** Lebar dibagi tinggi, supaya galeri tidak bergeser saat foto datang. */
  ratio: number | null
  credit: string
  category: Category
  village: Village | null
  programId: string | null
  draft: boolean
}
export type Partner = { id: string; name: string; logo: string | null; url: string | null }
export type Support = { id: string; name: string; brief: string }
export type Social = { id: string; kind: (typeof SOCIALS)[number]; label: string; value: string; href: string }
/** `sample`: jadwal contoh, selalu ditandai di halaman. */
export type Event = { id: string; title: string; start: string; end: string; village: Village | null; note: string | null; sample: boolean }
/** Rencana per minggu dari proposal. `weeks` berisi nomor minggu, sebab tanggalnya belum ada. */
export type Activity = { title: string; weeks: number[] }
export type Mascot = { name: string; lines: string[] }
export type PublicContent = {
  mode: Mode
  brand: string
  period: string
  releasePhase: 'pra' | 'saat' | 'pasca'
  contactUrl: string | null
  documentUrl: string | null
  members: Member[]
  programs: Program[]
  media: Media[]
  partners: Partner[]
  supports: Support[]
  socials: Social[]
  events: Event[]
  plan: Activity[]
  mascot: Mascot | null
}

export type ProgramFilters = { q: string; desa: Village | null; tema: Topic | null; klaster: Cluster | null; status: Status | null }
export const NO_PROGRAM_FILTERS: ProgramFilters = { q: '', desa: null, tema: null, klaster: null, status: null }

export const slug = (s: string) => s.toLowerCase().replaceAll(' ', '-')
const has = (name: string, q: string) => name.toLowerCase().includes(q.trim().toLowerCase())

export const filterPrograms = (programs: Program[], f: ProgramFilters) =>
  programs.filter(
    (p) =>
      has(p.name, f.q) &&
      (!f.tema || p.topic === f.tema) &&
      (!f.klaster || p.clusters.includes(f.klaster)) &&
      // Desa dan status harus cocok pada catatan yang sama (FR05).
      p.implementations.some((i) => (!f.desa || i.village === f.desa) && (!f.status || i.status === f.status)),
  )

/** Kelompok menurut divisi, atau peran bila divisinya kosong, urut seperti kemunculannya di data. Yang tanpa keduanya berkumpul di akhir. */
export function groupByRole(members: Member[]) {
  const of = (m: Member) => m.division ?? m.role
  const groups = new Map<string, Member[]>()
  for (const m of [...members.filter(of), ...members.filter((m) => !of(m))]) {
    const role = of(m) ?? 'Anggota'
    groups.set(role, [...(groups.get(role) ?? []), m])
  }
  return [...groups].map(([role, people]) => ({ role, people }))
}

/**
 * Membagi foto menjadi baris yang penuh dari tepi ke tepi. `target` adalah jumlah rasio per baris:
 * makin besar, makin pendek barisnya. Hasilnya bagian lebar tiap foto dan jumlah foto di barisnya.
 */
export function justify(ratios: number[], target: number) {
  const best = [{ cost: 0, from: 0 }]
  for (let end = 1; end <= ratios.length; end++) {
    best[end] = { cost: Infinity, from: end - 1 }
    for (let from = end - 1, sum = 0; from >= 0; from--) {
      sum += ratios[from]
      const cost = best[from].cost + (sum / target - 1) ** 2
      if (cost < best[end].cost) best[end] = { cost, from }
      if (sum > target * 2) break
    }
  }
  const out: { share: number; n: number }[] = []
  for (let end = ratios.length; end > 0; end = best[end].from) {
    const row = ratios.slice(best[end].from, end)
    // Baris yang terlalu kosong tidak ditarik penuh, supaya satu foto tidak setinggi layar.
    const sum = Math.max(row.reduce((a, b) => a + b, 0), target * 0.55)
    out.unshift(...row.map((r) => ({ share: r / sum, n: row.length })))
  }
  return out
}

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** Semua bulan dari kegiatan pertama sampai terakhir, tiap bulan sebagai minggu berisi tanggal ISO atau null. */
export function monthsOf(events: Event[]) {
  if (!events.length) return []
  const last = events.map((e) => e.end).sort().at(-1)!.slice(0, 7)
  const months: { key: string; weeks: (string | null)[][] }[] = []
  for (let [y, m] = events[0].start.split('-').map(Number); ; m++) {
    const first = Date.UTC(y, m - 1, 1)
    const key = iso(first).slice(0, 7)
    if (key > last) return months
    const length = (Date.UTC(y, m, 1) - first) / DAY
    const lead = (new Date(first).getUTCDay() + 6) % 7 // Senin lebih dahulu
    const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => (i < lead || i >= lead + length ? null : iso(first + (i - lead) * DAY)))
    months.push({ key, weeks: Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7)) })
  }
}

const OPTIONS = { desa: VILLAGES, tema: TOPICS, klaster: CLUSTERS, status: STATUSES } as const

export function parseProgramFilters(params: URLSearchParams) {
  const filters: Record<string, string | null> = { ...NO_PROGRAM_FILTERS }
  const invalid: string[] = []
  for (const [key, options] of Object.entries(OPTIONS)) {
    const raw = params.get(key)
    if (!raw) continue
    const match = options.find((o) => slug(o) === raw.toLowerCase())
    if (match) filters[key] = match
    else invalid.push(`${key}=${raw}`)
  }
  return { filters: filters as ProgramFilters, invalid }
}

export function programFiltersToQuery(f: ProgramFilters) {
  const params = new URLSearchParams()
  for (const key of ['desa', 'tema', 'klaster', 'status'] as const) if (f[key]) params.set(key, slug(f[key]))
  const query = params.toString()
  return query && `?${query}`
}

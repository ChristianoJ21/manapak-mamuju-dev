// Tipe dan logika yang aman dikirim ke peramban. Berkas ini tidak boleh membaca data privat.

export const VILLAGES = ['Tapandullu', 'Sumare'] as const
export const CLUSTERS = ['Agro', 'Saintek', 'Medika', 'Soshum'] as const
export const TOPICS = ['Infrastruktur', 'Lingkungan', 'Kesehatan', 'Pendidikan', 'Ekowisata Budaya', 'Pertanian Hewani'] as const
export const STATUSES = ['usulan', 'terjadwal', 'berlangsung', 'selesai', 'batal'] as const
export const CATEGORIES = ['bersama', 'kegiatan', 'keseharian', 'persiapan'] as const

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
export type Member = { id: string; name: string; field: string; cluster: Cluster; village: Village; portrait: string | null; role: string | null }
export type Media = {
  id: string
  kind: 'foto' | 'video'
  src: string
  alt: string
  caption: string
  date: string
  credit: string
  category: Category
  village: Village | null
  programId: string | null
  draft: boolean
}
export type Partner = { id: string; name: string; logo: string | null; url: string | null }
export type Support = { id: string; name: string; brief: string }
export type PublicContent = {
  mode: Mode
  brand: string
  period: string
  releasePhase: 'pra' | 'saat' | 'pasca'
  contactUrl: string | null
  documentUrl: string | null
  members: Member[]
  highlights: Record<Village, string[]>
  programs: Program[]
  media: Media[]
  partners: Partner[]
  supports: Support[]
}

export type ProgramFilters = { q: string; desa: Village | null; tema: Topic | null; klaster: Cluster | null; status: Status | null }
export type MemberFilters = { q: string; desa: Village | null; klaster: Cluster | null }
export const NO_PROGRAM_FILTERS: ProgramFilters = { q: '', desa: null, tema: null, klaster: null, status: null }
export const NO_MEMBER_FILTERS: MemberFilters = { q: '', desa: null, klaster: null }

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

export const filterMembers = (members: Member[], f: MemberFilters) =>
  members.filter((m) => has(m.name, f.q) && (!f.desa || m.village === f.desa) && (!f.klaster || m.cluster === f.klaster))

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

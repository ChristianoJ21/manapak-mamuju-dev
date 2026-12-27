// Membaca data privat, menolak yang rusak, lalu menyusun keluaran kolom demi kolom.
// Hanya dijalankan saat build. Jangan diimpor dari komponen klien.
import { z } from 'zod'
import { CATEGORIES, CLUSTERS, SOCIALS, STATUSES, TOPICS, VILLAGES, type Mode, type PublicContent, type Status } from './public.ts'

z.config(z.locales.id())

const id = z.string().regex(/^[A-Za-z0-9-]+$/)
const text = z.string().trim().min(1)
const optional = text.nullable().default(null)
const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })])
const approved = z.boolean()
const asset = z.strictObject({ src: text, approved }).nullable().default(null)
const outcome = z
  .strictObject({ summary: text, metrics: z.array(z.strictObject({ label: text, value: z.number(), unit: text })) })
  .nullable()
  .default(null)

// strictObject menolak kolom asing, jadi NIM atau nomor pribadi tidak bisa menumpang.
const contentSchema = z.strictObject({
  brand: text,
  period: text,
  contactUrl: optional,
  proposalUrl: optional,
  releasePhase: z.enum(['pra', 'saat', 'pasca']).default('pra'),
  publicAssetIds: z.array(id).default([]),
  members: z.array(
    z.strictObject({ id, name: text, field: text, cluster: z.enum(CLUSTERS), village: z.enum(VILLAGES), portrait: asset, role: optional, division: optional, approved }),
  ),
  programs: z.array(
    z.strictObject({
      id,
      name: text,
      topic: z.enum(TOPICS),
      clusters: z.array(z.enum(CLUSTERS)).min(1),
      brief: text,
      deckPage: z.number().int().nullable().default(null),
      needsReview: z.boolean(),
      approved,
    }),
  ),
  implementations: z.array(
    z.strictObject({
      programId: id,
      village: z.enum(VILLAGES),
      status: z.enum(STATUSES),
      purpose: optional,
      need: optional,
      plan: optional,
      audience: optional,
      dates: z.strictObject({ start: date, end: date.nullable().default(null) }).nullable().default(null),
      point: z
        .strictObject({
          type: z.literal('Point'),
          coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
          source: text,
          surveyedAt: date,
          accuracyM: z.number().positive(),
          verified: z.boolean(),
          visibility: z.enum(['exact', 'village', 'hidden']),
        })
        .nullable()
        .default(null),
      target: outcome,
      result: outcome,
      evidenceRef: optional,
      mediaIds: z.array(id),
      memberIds: z.array(id),
      approved,
    }),
  ),
  media: z.array(
    z.strictObject({
      id,
      kind: z.enum(['foto', 'video']),
      src: text,
      alt: text,
      caption: text,
      date,
      until: date.nullable().default(null),
      ratio: z.number().positive().nullable().default(null),
      credit: text,
      category: z.enum(CATEGORIES),
      village: z.enum(VILLAGES).nullable().default(null),
      programId: id.nullable().default(null),
      approved,
    }),
  ),
  partners: z.array(z.strictObject({ id, name: text, logo: asset, url: optional, confirmed: z.boolean(), approved })),
  supports: z.array(z.strictObject({ id, name: text, brief: text, approved })).default([]),
  socials: z.array(z.strictObject({ id, kind: z.enum(SOCIALS), label: text, value: text, approved })).default([]),
  plan: z.strictObject({ activities: z.array(z.strictObject({ title: text, weeks: z.array(z.int().min(1).max(12)).min(1) })), approved }).nullable().default(null),
  events: z.array(z.strictObject({ id, title: text, start: z.iso.date(), end: z.iso.date().nullable().default(null), village: z.enum(VILLAGES).nullable().default(null), note: optional, sample: z.boolean(), approved })).default([]),
  mascot: z.strictObject({ name: text, lines: z.array(text).min(1), approved }).nullable().default(null),
})

const registerSchema = z.strictObject({
  allowedOrigins: z.array(z.string().regex(/^https:\/\/[^/]+$/)),
  approvals: z.array(z.strictObject({ ref: text, by: text, date, evidence: text })),
  statusLog: z.array(z.strictObject({ ref: text, from: z.enum(STATUSES), to: z.enum(STATUSES), date, note: text.optional() })),
})

export type Content = z.infer<typeof contentSchema>
type Register = z.infer<typeof registerSchema>

// NIM UGM, nomor telepon Indonesia, alamat surel.
export const PERSONAL_DATA = /\b\d{2}\/\d{6}\/[A-Z]{2,3}\/\d{5}\b|(?:\+62|\b62|\b0)8\d[\d\s.-]{6,}\d|[\w.+-]+@[\w-]+\.\w+/

const SOCIAL_FORM: Record<(typeof SOCIALS)[number], RegExp> = {
  instagram: /^https:\/\/www\.instagram\.com\/[\w.]+$/,
  tiktok: /^https:\/\/www\.tiktok\.com\/@[\w.]+$/,
  surel: /^[\w.+-]+@[\w-]+(\.\w+)+$/,
  telepon: /^\+62[\d -]{8,}\d$/,
}

const ORDER: Status[] = ['usulan', 'terjadwal', 'berlangsung', 'selesai']
const isNextStatus = (from: Status, to: Status) =>
  to === 'batal' ? from !== 'selesai' && from !== 'batal' : from !== 'batal' && ORDER.indexOf(to) === ORDER.indexOf(from) + 1

const implRef = (i: { programId: string; village: string }) => `implementations/${i.programId}/${i.village}`

export function validateContent(raw: unknown, rawRegister: unknown): { data: Content | null; errors: string[]; held: string[] } {
  const parsed = contentSchema.safeParse(raw)
  const parsedRegister = registerSchema.safeParse(rawRegister)
  if (!parsed.success || !parsedRegister.success) {
    const describe = (label: string, source: any, issues: z.core.$ZodIssue[] = []) =>
      issues.map(({ path, message }) => {
        const row = source?.[path[0]]?.[path[1]]
        return `${label}${path.join('.')}${row?.id ?? row?.programId ? ` (${row.id ?? row.programId})` : ''}: ${message}`
      })
    return { data: null, held: [], errors: [...describe('', raw, parsed.error?.issues), ...describe('register.', rawRegister, parsedRegister.error?.issues)] }
  }
  const data = parsed.data
  const register = parsedRegister.data
  const errors: string[] = []
  const held: string[] = []
  const evidence = new Set(register.approvals.map((a) => a.ref))

  const ids = (label: string, keys: string[]) => {
    const seen = new Set<string>()
    for (const key of keys) seen.has(key) ? errors.push(`${label}/${key}: ganda`) : seen.add(key)
    return seen
  }
  const memberIds = ids('members', data.members.map((m) => m.id))
  const programIds = ids('programs', data.programs.map((p) => p.id))
  const mediaIds = ids('media', data.media.map((m) => m.id))
  const pairs = ids('implementations', data.implementations.map((i) => `${i.programId}/${i.village}`))
  ids('partners', data.partners.map((p) => p.id))
  for (const key of ['supports', 'socials', 'events'] as const) ids(key, data[key].map((r) => r.id))

  const checkUrl = (ref: string, url: string) => {
    const parsedUrl = URL.canParse(url) ? new URL(url) : null
    if (parsedUrl?.protocol !== 'https:') errors.push(`${ref}: harus URL HTTPS`)
    else if (!register.allowedOrigins.includes(parsedUrl.origin)) errors.push(`${ref}: asal ${parsedUrl.origin} tidak ada di daftar asal yang disetujui`)
  }
  const checkApproval = (ref: string, record: { approved: boolean; [column: string]: unknown }) => {
    if (!record.approved) return
    if (!evidence.has(ref)) errors.push(`${ref}: disetujui tanpa bukti di register`)
    if (PERSONAL_DATA.test(JSON.stringify(record))) errors.push(`${ref}: teks memuat data pribadi (NIM, telepon atau surel)`)
  }

  for (const m of data.members) {
    checkApproval(`members/${m.id}`, m)
    if (m.portrait) checkApproval(`members/${m.id}/portrait`, m.portrait)
  }
  for (const p of data.programs) {
    checkApproval(`programs/${p.id}`, p)
    if (p.needsReview) held.push(`programs/${p.id}: ditahan sampai narasinya dikonfirmasi`)
  }
  for (const s of data.supports) checkApproval(`supports/${s.id}`, s)
  for (const s of data.socials) {
    // Nilainya memang kontak, jadi hanya bentuknya yang diperiksa. Persetujuannya tetap wajib.
    checkApproval(`socials/${s.id}`, { label: s.label, approved: s.approved })
    if (!SOCIAL_FORM[s.kind].test(s.value)) errors.push(`socials/${s.id}: bentuk ${s.kind} tidak dikenal`)
  }
  if (data.plan) checkApproval('plan', data.plan)
  for (const e of data.events) {
    checkApproval(`events/${e.id}`, e)
    if (e.end && e.end < e.start) errors.push(`events/${e.id}: tanggal selesai mendahului tanggal mulai`)
  }
  if (data.mascot) checkApproval('mascot', data.mascot)
  for (const p of data.partners) {
    checkApproval(`partners/${p.id}`, p)
    if (p.logo) checkApproval(`partners/${p.id}/logo`, p.logo)
    if (p.url) checkUrl(`partners/${p.id}.url`, p.url)
  }
  for (const m of data.media) {
    checkApproval(`media/${m.id}`, m)
    if (m.programId && !programIds.has(m.programId)) errors.push(`media/${m.id}: program ${m.programId} tidak ditemukan`)
    if (m.programId && m.village && !pairs.has(`${m.programId}/${m.village}`)) errors.push(`media/${m.id}: ${m.programId}/${m.village} tidak ditemukan`)
    if (/^\w+:/.test(m.src)) checkUrl(`media/${m.id}.src`, m.src)
  }
  for (const i of data.implementations) {
    const ref = implRef(i)
    checkApproval(ref, i)
    if (!programIds.has(i.programId)) errors.push(`${ref}: program ${i.programId} tidak ditemukan`)
    for (const m of i.memberIds) if (!memberIds.has(m)) errors.push(`${ref}: anggota ${m} tidak ditemukan`)
    for (const mediaId of i.mediaIds) {
      const media = data.media.find((m) => m.id === mediaId)
      if (!mediaIds.has(mediaId)) errors.push(`${ref}: media ${mediaId} tidak ditemukan`)
      else if (media!.programId !== i.programId || media!.village !== i.village) errors.push(`media/${mediaId}: tidak sesuai relasi ${i.programId}/${i.village}`)
    }
    if (i.dates?.end && Date.parse(i.dates.end) < Date.parse(i.dates.start)) errors.push(`${ref}: tanggal selesai mendahului tanggal mulai`)
    if (i.result && !(i.evidenceRef && (i.status === 'berlangsung' || i.status === 'selesai')))
      errors.push(`${ref}: hasil butuh evidenceRef dan status berlangsung atau selesai`)
    checkStatusLog(ref, i.status, register, errors)
  }

  // Dokumen boleh berkas lokal yang terdaftar di publicAssetIds, atau URL dari asal yang disetujui.
  const localPdf = data.proposalUrl?.match(/^\/dokumen\/([A-Za-z0-9-]+)\.pdf$/)?.[1]
  if (localPdf && !data.publicAssetIds.includes(localPdf)) errors.push(`proposalUrl: ${localPdf} tidak ada di publicAssetIds`)
  for (const key of ['contactUrl', 'proposalUrl'] as const) {
    const url = data[key]
    if (!url) continue
    if (key === 'contactUrl' || !localPdf) checkUrl(key, url)
    if (!evidence.has(`config/${key}`)) {
      held.push(`${key}: ditahan, belum ada persetujuan config/${key}`)
      data[key] = null
    }
  }
  return { data: errors.length ? null : data, errors, held }
}

function checkStatusLog(ref: string, status: Status, register: Register, errors: string[]) {
  let current: Status = 'usulan'
  for (const log of register.statusLog.filter((l) => l.ref === ref)) {
    if (log.from !== current) errors.push(`${ref}: catatan status terputus di ${log.from} → ${log.to}`)
    if (!isNextStatus(log.from, log.to) && !log.note) errors.push(`${ref}: ${log.from} → ${log.to} butuh catatan editor`)
    current = log.to
  }
  if (current !== status) errors.push(`${ref}: status ${status} tidak punya catatan revisi di register`)
}

/** Daftar kolom publik. Kolom baru tidak ikut terbit sebelum ditulis di sini. */
export function toPublic(data: Content, mode: Mode): PublicContent {
  const preview = mode === 'pratinjau'
  const visible = <T extends { approved: boolean }>(rows: T[]) => rows.filter((r) => preview || r.approved)
  const members = visible(data.members)
  const media = visible(data.media)
  const memberIds = new Set(members.map((m) => m.id))
  const mediaIds = new Set(media.map((m) => m.id))
  const implementations = visible(data.implementations)
  const shown = new Set(implementations.map((i) => `${i.programId}/${i.village}`))
  const programs = visible(data.programs).filter((p) => (preview || !p.needsReview) && VILLAGES.some((v) => shown.has(`${p.id}/${v}`)))

  return {
    mode,
    brand: data.brand,
    period: data.period,
    releasePhase: data.releasePhase,
    contactUrl: data.contactUrl,
    documentUrl: data.proposalUrl,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      field: m.field,
      cluster: m.cluster,
      village: m.village,
      // Izin foto berdiri sendiri, juga di pratinjau.
      portrait: m.portrait?.approved ? `/media/anggota-${m.id}.webp` : null,
      role: m.role,
      division: m.division,
    })),
    programs: programs.map((p) => ({
        id: p.id,
        name: p.name,
        topic: p.topic,
        clusters: p.clusters,
        brief: p.brief,
        held: p.needsReview,
        implementations: implementations
          .filter((i) => i.programId === p.id)
          .map((i) => ({
            village: i.village,
            status: i.status,
            purpose: i.purpose,
            need: i.need,
            plan: i.plan,
            audience: i.audience,
            dates: i.dates,
            target: i.target,
            result: i.result,
            point:
              i.point?.verified && i.point.visibility === 'exact'
                ? { lon: i.point.coordinates[0], lat: i.point.coordinates[1], accuracyM: i.point.accuracyM, source: i.point.source, surveyedAt: i.point.surveyedAt }
                : null,
            memberIds: i.memberIds.filter((m) => memberIds.has(m)),
            mediaIds: i.mediaIds.filter((m) => mediaIds.has(m)),
          })),
      })),
    media: media.map((m) => ({
      id: m.id,
      kind: m.kind,
      src: m.src.startsWith('https:') ? m.src : `/media/${m.kind}-${m.id}.${m.kind === 'foto' ? 'webp' : 'mp4'}`,
      alt: m.alt,
      caption: m.caption,
      date: m.date,
      until: m.until,
      ratio: m.ratio,
      credit: m.credit,
      category: m.category,
      village: m.village,
      programId: m.programId,
      draft: !m.approved,
    })),
    partners: visible(data.partners)
      .filter((p) => p.confirmed)
      .map((p) => ({ id: p.id, name: p.name, logo: p.logo?.approved ? `/media/mitra-${p.id}.webp` : null, url: p.url })),
    supports: visible(data.supports).map((s) => ({ id: s.id, name: s.name, brief: s.brief })),
    socials: visible(data.socials).map((s) => ({
      id: s.id,
      kind: s.kind,
      label: s.label,
      value: s.value,
      href: s.kind === 'surel' ? `mailto:${s.value}` : s.kind === 'telepon' ? `tel:${s.value.replace(/[ -]/g, '')}` : s.value,
    })),
    events: visible(data.events)
      .map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end ?? e.start, village: e.village, note: e.note, sample: e.sample }))
      .sort((a, b) => a.start.localeCompare(b.start)),
    plan: data.plan && (preview || data.plan.approved) ? data.plan.activities : [],
    mascot: data.mascot && (preview || data.mascot.approved) ? { name: data.mascot.name, lines: data.mascot.lines } : null,
  }
}

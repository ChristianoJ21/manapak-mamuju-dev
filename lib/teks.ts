// Label dan format yang dipakai di banyak tempat.
import type { Status } from './content/public.ts'

export const STATUS_LABEL: Record<Status, string> = { usulan: 'Usulan', terjadwal: 'Terjadwal', berlangsung: 'Berlangsung', selesai: 'Selesai', batal: 'Batal' }

const day = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Makassar' })
const clock = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' })
/** Tanggal ISO 8601. Jam, bila ada, ditampilkan dalam WITA. */
export function date(iso: string) {
  if (!iso.includes('T')) return day.format(new Date(`${iso}T00:00:00+08:00`))
  const d = new Date(iso)
  return `${day.format(d)} pukul ${clock.format(d)} WITA`
}
export const span = (from: string, until: string | null) => (until && until !== from ? `${date(from)} sampai ${date(until)}` : date(from))
export const number = (n: number) => n.toLocaleString('id-ID')
export const programHref = (id: string, village?: string | null) => `/program/${id}${village ? `?desa=${village.toLowerCase()}` : ''}`

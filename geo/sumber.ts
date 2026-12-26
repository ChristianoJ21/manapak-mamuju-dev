// Membaca geo/sumber dan menjawab pertanyaan dasar: tinggi, tutupan lahan, darat atau laut.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { fromUtm, toWorld } from '../lib/geo/utm.ts'
import { ORIGIN } from './konfigurasi.ts'

const read = (name: string) => readFileSync(join('geo/sumber', name))
export const source = JSON.parse(read('sumber.json').toString())
type LonLat = [number, number]
export const osm: { coast: LonLat[][]; roads: { kind: string; line: LonLat[] }[]; buildings: LonLat[][] } = JSON.parse(gunzipSync(read('osm.json.gz')).toString())

const bytes = (name: string) => new Uint8Array(gunzipSync(read(name))).buffer
const dem = new Float32Array(bytes('dem.bin.gz'))
const cover = new Uint8Array(bytes('tutupan.bin.gz'))

export const world = (p: LonLat): [number, number] => {
  const [x, , z] = toWorld([p[0], p[1]], ORIGIN)
  return [x, z]
}
const lonLat = (x: number, z: number) => fromUtm(x + ORIGIN.E0, ORIGIN.N0 - z)

const cubic = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))

/** Tinggi permukaan (m, EGM2008), interpolasi bikubik. */
export function elevation(x: number, z: number) {
  const [lon, lat] = lonLat(x, z)
  const m = source.dem
  const u = Math.min(m.width - 3, Math.max(1, (lon - m.lon0) / m.dLon - 0.5))
  const v = Math.min(m.height - 3, Math.max(1, (lat - m.lat0) / m.dLat - 0.5))
  const i = Math.floor(u)
  const j = Math.floor(v)
  const row = (r: number) => cubic(dem[r * m.width + i - 1], dem[r * m.width + i], dem[r * m.width + i + 1], dem[r * m.width + i + 2], u - i)
  return cubic(row(j - 1), row(j), row(j + 1), row(j + 2), v - j)
}

/** Kelas ESA WorldCover: 10 pohon, 30 rumput, 40 tani, 50 terbangun, 80 air, 95 mangrove. */
export function landCover(x: number, z: number) {
  const [lon, lat] = lonLat(x, z)
  const m = source.tutupan
  const i = Math.min(m.width - 1, Math.max(0, Math.floor((lon - m.lon0) / m.dLon)))
  const j = Math.min(m.height - 1, Math.max(0, Math.floor((lat - m.lat0) / m.dLat)))
  return cover[j * m.width + i]
}

const segments = Float64Array.from(
  osm.coast.flatMap((line) => {
    const points = line.map(world)
    return points.slice(1).flatMap((p, i) => [...points[i], ...p])
  }),
)

/** Laut terbuka ada di barat, jadi titik darat memotong garis pantai ganjil kali ke arah barat. */
export function isLand(x: number, z: number) {
  let inside = false
  for (let s = 0; s < segments.length; s += 4) {
    const z1 = segments[s + 1]
    const z2 = segments[s + 3]
    if (z1 > z !== z2 > z && segments[s] + ((z - z1) / (z2 - z1)) * (segments[s + 2] - segments[s]) < x) inside = !inside
  }
  return inside
}

/** Jarak ke garis pantai dalam meter: positif di darat, negatif di laut. */
export function coastDistance(x: number, z: number) {
  let best = Infinity
  for (let s = 0; s < segments.length; s += 4) {
    const ax = segments[s]
    const az = segments[s + 1]
    const dx = segments[s + 2] - ax
    const dz = segments[s + 3] - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    const ex = ax + t * dx - x
    const ez = az + t * dz - z
    const d = ex * ex + ez * ez
    if (d < best) best = d
  }
  return Math.sqrt(best) * (isLand(x, z) ? 1 : -1)
}

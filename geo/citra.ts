// Citra Sentinel-2 yang diterangkan: warna medan 3D, warna pohon, peta ringkas dan peta berlapis tiap desa.
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { VILLAGES, type Village } from '../lib/content/public.ts'
import { VILLAGE_POINTS, WORLD } from './konfigurasi.ts'
import { coastDistance, elevation, osm, world } from './sumber.ts'

const { data: raw, info } = await sharp('geo/sumber/citra.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true })
const [W, H] = [info.width, info.height]
const cell = (WORLD.maxX - WORLD.minX) / W

/** Pantulan permukaan hutan tropis gelap: diangkat dengan bahu lunak, hijaunya sedikit diredam. */
function lift([r, g, b]: number[]) {
  const soft = [r, g, b].map((v) => 1 - Math.exp(-((v / 255) ** 0.92) * 2.05))
  const grey = soft[0] * 0.3 + soft[1] * 0.59 + soft[2] * 0.11
  return soft.map((v, k) => 255 * Math.min(1, (grey + (v - grey) * 0.86) * [1.06, 1.0, 0.94][k]))
}
export const color = Buffer.alloc(raw.length)
for (let i = 0; i < raw.length; i += 3) color.set(lift([raw[i], raw[i + 1], raw[i + 2]]), i)
export const picture = () => sharp(color, { raw: { width: W, height: H, channels: 3 } })

/** Warna rata-rata 3 × 3 piksel di satu titik dunia, 0–255. */
export function tone(x: number, z: number) {
  const [i, j] = [Math.floor((x - WORLD.minX) / cell), Math.floor((z - WORLD.minZ) / cell)]
  const sum = [0, 0, 0]
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const at = (Math.min(H - 1, Math.max(0, j + dj)) * W + Math.min(W - 1, Math.max(0, i + di))) * 3
    for (let k = 0; k < 3; k++) sum[k] += color[at + k] / 9
  }
  return sum as [number, number, number]
}

const SPAN = 2800 // meter, sisi peta tiap desa
const VIEW = 1000 // satuan viewBox
const path = (points: [number, number][]) => 'M' + points.map((p) => p.map((v) => Math.round(v)).join(' ')).join('L')

/** Garis kontur dari DEM dengan marching squares, tiap ruas digambar sendiri. */
function contours(x0: number, z0: number, step: number) {
  const n = 80
  const s = SPAN / n
  const h = Array.from({ length: (n + 1) ** 2 }, (_, i) => {
    const [x, z] = [x0 + (i % (n + 1)) * s, z0 + Math.floor(i / (n + 1)) * s]
    return coastDistance(x, z) > 0 ? elevation(x, z) : -5
  })
  let d = ''
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
    const v = at.map(([a, b]) => h[b * (n + 1) + a])
    for (let level = Math.ceil(Math.min(...v) / step) * step; level < Math.max(...v); level += step) {
      if (level <= 0) continue
      const cuts = at.flatMap((p, k) => {
        const [q, a, b] = [at[(k + 1) % 4], v[k], v[(k + 1) % 4]]
        if (a < level === b < level) return []
        const t = (level - a) / (b - a)
        return [[((p[0] + (q[0] - p[0]) * t) / n) * VIEW, ((p[1] + (q[1] - p[1]) * t) / n) * VIEW] as [number, number]]
      })
      for (let c = 0; c + 1 < cuts.length; c += 2) d += path([cuts[c], cuts[c + 1]])
    }
  }
  return d
}

/** Empat lapisan peta satu desa dengan bingkai yang sama. */
export async function villageMap(desa: Village) {
  const [cx, cz] = world([...VILLAGE_POINTS[desa].lonLat])
  const [x0, z0] = [Math.round((cx - SPAN / 2) / cell) * cell, Math.round((cz - SPAN / 2) / cell) * cell]
  const file = (kind: string) => `public/geo/${desa.toLowerCase()}-${kind}`
  const size = Math.round(SPAN / cell)
  await picture()
    .extract({ left: Math.round((x0 - WORLD.minX) / cell), top: Math.round((z0 - WORLD.minZ) / cell), width: size, height: size })
    .resize(1000, 1000, { kernel: 'lanczos3' }).sharpen({ sigma: 1.6 }).modulate({ brightness: 1.08 }).webp({ quality: 72 }).toFile(file('citra.webp'))
  const spot = (p: [number, number]) => { const [x, z] = world(p); return [((x - x0) / SPAN) * VIEW, ((z - z0) / SPAN) * VIEW] as [number, number] }
  const near = (list: [number, number][]) => list.some(([x, y]) => x > 0 && x < VIEW && y > 0 && y < VIEW)
  const svg = (kind: string, body: string) => writeFileSync(file(`${kind}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}">${body}</svg>\n`)
  const lines = osm.roads.map((r) => r.line.map(spot)).filter(near).map(path).join('')
  svg('kontur', `<path d="${contours(x0, z0, 25)}" fill="none" stroke="#fff9ec" stroke-width="2.200" stroke-linecap="round"/>`)
  svg('jaringan', `<path d="${lines}" fill="none" stroke="#083849" stroke-width="13" stroke-linejoin="round"/><path d="${lines}" fill="none" stroke="#f4b74b" stroke-width="7" stroke-linejoin="round"/>`)
  svg('atap', `<path d="${osm.buildings.map((b) => b.map(spot)).filter(near).map((b) => path(b) + 'Z').join('')}" fill="#fff9ec" stroke="#bf5a41" stroke-width="2.500"/>`)
}
export const buildVillageMaps = () => Promise.all(VILLAGES.map(villageMap))

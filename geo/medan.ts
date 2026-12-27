// Medan berjenjang, jalan, bangunan dan vegetasi untuk satu desa.
import { MeshoptSimplifier } from 'meshoptimizer'
import type { Village } from '../lib/content/public.ts'
import { broadleaf, palm, roof, walls } from './bentuk.ts'
import { writeGlb, type Instances } from './glb.ts'
import { VILLAGE_POINTS, WORLD } from './konfigurasi.ts'
import { coastDistance, elevation, isLand, landCover, osm, world } from './sumber.ts'

const STEP = 15
const WEST = -2700 // di barat ini hanya laut
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const linear = (hex: string) =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Tinggi medan dengan tepi air tepat di garis pantai: positif di darat, negatif di laut. */
export function ground(x: number, z: number) {
  const d = coastDistance(x, z)
  if (d <= 0) return Math.max(-12, -0.25 + d * 0.09)
  const beach = 0.3 + Math.min(d, 60) * 0.03
  return beach + (Math.max(beach, elevation(x, z)) - beach) * smooth(10, 70, d)
}

function buildGrid(z0: number, z1: number) {
  const nx = (WORLD.maxX - WEST) / STEP + 1
  const nz = (z1 - z0) / STEP + 1
  // Satu baris dan kolom ekstra di tiap sisi supaya normal di sambungan petak identik.
  const gx = nx + 2
  const h = new Float32Array(gx * (nz + 2))
  for (let j = 0; j < nz + 2; j++) for (let i = 0; i < gx; i++) h[j * gx + i] = ground(WEST + (i - 1) * STEP, z0 + (j - 1) * STEP)
  const position = new Float32Array(nx * nz * 3)
  const normal = new Float32Array(nx * nz * 3)
  const lock = new Uint8Array(nx * nz)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const v = j * nx + i
      const g = (j + 1) * gx + i + 1
      const z = z0 + j * STEP
      position.set([WEST + i * STEP, h[g], z], v * 3)
      const dx = (h[g - 1] - h[g + 1]) / (2 * STEP)
      const dz = (h[g - gx] - h[g + gx]) / (2 * STEP)
      const l = Math.hypot(dx, 1, dz)
      normal.set([dx / l, 1 / l, dz / l], v * 3)
      if (z === 0) lock[v] = 1
    }
  const index: number[] = []
  const y = (v: number) => position[v * 3 + 1]
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i
      const [b, c, d] = [a + nx, a + 1, a + nx + 1]
      if (Math.max(y(a), y(b), y(c)) > -3) index.push(a, b, c)
      if (Math.max(y(c), y(b), y(d)) > -3) index.push(c, b, d)
    }
  return { position, normal, lock, index: Uint32Array.from(index) }
}

function simplify(grid: ReturnType<typeof buildGrid>, error: number, focus?: { x: number; z: number; radius: number; farError: number }) {
  const run = (index: Uint32Array, lock: Uint8Array, e: number) =>
    MeshoptSimplifier.simplifyWithAttributes(index, grid.position, 3, grid.normal, 3, [1, 1, 1], lock, 0, e, ['ErrorAbsolute'])[0]
  let kept: Uint32Array = grid.index
  if (focus) {
    // Tahap pertama menipiskan yang jauh dari desa; sekitar desa dikunci supaya tetap rinci.
    const lock = grid.lock.map((l, v) => (l || Math.hypot(grid.position[v * 3] - focus.x, grid.position[v * 3 + 2] - focus.z) < focus.radius ? 1 : 0))
    kept = run(kept, lock, focus.farError)
  }
  kept = run(kept, grid.lock, error)
  const remap = new Map<number, number>()
  const position: number[] = []
  const normal: number[] = []
  const index = kept.map((v) => {
    let to = remap.get(v)
    if (to === undefined) {
      remap.set(v, (to = remap.size))
      position.push(...grid.position.subarray(v * 3, v * 3 + 3))
      normal.push(...grid.normal.subarray(v * 3, v * 3 + 3))
    }
    return to
  })
  return { position, normal, index }
}

/** Tinggi pada mesh yang sudah disederhanakan, supaya jalan dan rumah menempel pada yang terlihat. */
function sampler({ position, index }: { position: number[]; index: Uint32Array }) {
  const cell = 90
  const key = (x: number, z: number) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`
  const buckets = new Map<string, number[]>()
  for (let t = 0; t < index.length; t += 3) {
    const xs = [0, 1, 2].map((k) => position[index[t + k] * 3])
    const zs = [0, 1, 2].map((k) => position[index[t + k] * 3 + 2])
    for (let x = Math.floor(Math.min(...xs) / cell); x <= Math.floor(Math.max(...xs) / cell); x++)
      for (let z = Math.floor(Math.min(...zs) / cell); z <= Math.floor(Math.max(...zs) / cell); z++) {
        const k = `${x},${z}`
        buckets.has(k) ? buckets.get(k)!.push(t) : buckets.set(k, [t])
      }
  }
  return (x: number, z: number) => {
    for (const t of buckets.get(key(x, z)) ?? []) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
      const d = (position[b + 2] - position[c + 2]) * (position[a] - position[c]) + (position[c] - position[b]) * (position[a + 2] - position[c + 2])
      const u = ((position[b + 2] - position[c + 2]) * (x - position[c]) + (position[c] - position[b]) * (z - position[c + 2])) / d
      const v = ((position[c + 2] - position[a + 2]) * (x - position[c]) + (position[a] - position[c]) * (z - position[c + 2])) / d
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * position[a + 1] + v * position[b + 1] + (1 - u - v) * position[c + 1]
    }
    return ground(x, z)
  }
}

const ROAD_WIDTH: Record<string, number> = { trunk: 8, secondary: 6.5, tertiary: 6, tertiary_link: 5, unclassified: 4.5, residential: 4, living_street: 4, service: 3.2, track: 2.6 }

export async function buildVillage(desa: Village) {
  await MeshoptSimplifier.ready
  const key = desa.toLowerCase()
  const south = desa === 'Tapandullu'
  const mine = (z: number) => (south ? z > 0 : z <= 0)
  const grid = buildGrid(south ? 0 : WORLD.minZ, south ? WORLD.maxZ : 0)
  const files: Record<string, { bytes: number; segitiga: number }> = {}
  const write = async (name: string, parts: Parameters<typeof writeGlb>[1]) => (files[`${key}-${name}`] = await writeGlb(`public/geo/${key}-${name}.glb`, parts))
  const terrain = { name: 'medan', roughness: 1 }

  const [cx, cz] = world([...VILLAGE_POINTS[desa].lonLat])
  const near = simplify(grid, 2.2, { x: cx, z: cz, radius: 2200, farError: 12 })
  const far = simplify(grid, 18)
  await write('medan-0', [{ name: 'medan', mesh: near, material: terrain }])
  await write('medan-1', [{ name: 'medan', mesh: far, material: terrain }])

  const height = sampler(near)
  const away = (x: number, z: number) => Math.hypot(x - cx, z - cz)
  const rand = random(south ? 11 : 23)

  // Jalan: pita yang ditempel pada mesh terdekat.
  const road = { position: [] as number[], normal: [] as number[], color: [] as number[], index: [] as number[] }
  const roadPoints: [number, number, number][] = []
  for (const { kind, line } of osm.roads) {
    const width = ROAD_WIDTH[kind]
    if (!width) continue
    const raw = line.map(world)
    const points: [number, number][] = []
    raw.slice(1).forEach((b, i) => {
      const a = raw[i]
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8))
      for (let s = i ? 1 : 0; s <= steps; s++) points.push([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps])
    })
    const tone = linear(width >= 6 ? '#8d8f8a' : kind === 'track' ? '#b9a27a' : '#a9a493')
    let previous = -1
    points.forEach(([x, z], i) => {
      if (away(x, z) > 2400 || !mine(z)) return void (previous = -1)
      roadPoints.push([x, z, width / 2])
      const [ax, az] = points[Math.max(0, i - 1)]
      const [bx, bz] = points[Math.min(points.length - 1, i + 1)]
      const l = Math.hypot(bx - ax, bz - az) || 1
      const [ox, oz] = [(-(bz - az) / l) * (width / 2), ((bx - ax) / l) * (width / 2)]
      const base = road.position.length / 3
      for (const s of [-1, 1]) {
        const [px, pz] = [x + ox * s, z + oz * s]
        road.position.push(px, height(px, pz) + 0.45, pz)
        road.normal.push(0, 1, 0)
        road.color.push(...tone)
      }
      if (previous >= 0) road.index.push(previous, previous + 1, base, base, previous + 1, base + 1)
      previous = base
    })
  }
  // Pita dibuat menghadap ke atas, apa pun arah garisnya.
  for (let t = 0; t < road.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => road.index[t + k] * 3)
    const p = road.position
    if ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) < 0) road.index.splice(t + 1, 2, road.index[t + 2], road.index[t + 1])
  }
  await write('jalan', [{ name: 'jalan', mesh: road, material: { name: 'jalan', roughness: 0.95 } }])

  // Bangunan: persegi panjang terkecil yang memuat tapak OSM, jadi arah dan ukurannya bertahan.
  const empty = (): Instances => ({ translation: [], rotation: [], scale: [], color: [] })
  const wall = empty()
  const top = empty()
  const homes: [number, number, number][] = []
  const wallTones = ['#efe6d3', '#e2d3b8', '#d9e4df', '#cdb893', '#f3ecdd'].map(linear)
  const roofTones = ['#8f9a9c', '#a2654a', '#7d5a48', '#6f8d92', '#b0aea3', '#94503e'].map(linear)
  for (const outline of osm.buildings) {
    const p = outline.map(world)
    if (away(...p[0]) > 2000 || !mine(p[0][1])) continue
    let best = { area: Infinity, w: 0, l: 0, x: 0, z: 0, a: 0 }
    p.slice(1).forEach((b, i) => {
      const a = Math.atan2(b[1] - p[i][1], b[0] - p[i][0])
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const u = p.map((q) => q[0] * c + q[1] * s)
      const v = p.map((q) => -q[0] * s + q[1] * c)
      const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)]
      const area = (u1 - u0) * (v1 - v0)
      if (area < best.area) best = { area, l: u1 - u0, w: v1 - v0, x: ((u0 + u1) / 2) * c - ((v0 + v1) / 2) * s, z: ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * c, a }
    })
    if (best.area < 12) continue
    const long = best.l >= best.w
    const yaw = -(best.a + (long ? 0 : Math.PI / 2))
    const [l, w] = long ? [best.l, best.w] : [best.w, best.l]
    const y = height(best.x, best.z)
    homes.push([best.x, best.z, Math.hypot(l, w) / 2])
    for (const [set, tones] of [[wall, wallTones], [top, roofTones]] as const) {
      set.translation.push(best.x, y, best.z)
      set.rotation.push(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2))
      set.scale.push(l, Math.min(9, 3.6 + w * 0.22), w)
      set.color.push(...tones[Math.floor(rand() * tones.length)])
    }
  }
  await write('bangunan', [
    { name: 'dinding', mesh: walls, instances: wall, material: { name: 'dinding' } },
    { name: 'atap', mesh: roof, instances: top, material: { name: 'atap', roughness: 0.7, doubleSided: true } },
  ])

  // Vegetasi: hanya di kelas pohon, tidak di jalan, bangunan dan laut.
  const clear = (list: [number, number, number][], x: number, z: number, gap: number) => list.every(([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 > (r + gap) ** 2)
  const trees: { kind: 'kelapa' | 'tajuk'; at: [number, number, number]; size: number[]; turn: number; tone: [number, number, number] }[] = []
  const { tone: photo } = await import('./citra.ts')
  const toLinear = (v: number) => (v <= 10.3 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  const candidates: [number, number][] = []
  const reach = 1700
  for (let x = cx - reach; x < cx + reach; x += 11) for (let z = cz - reach; z < cz + reach; z += 11) candidates.push([x + (rand() - 0.5) * 9, z + (rand() - 0.5) * 9])
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
  }
  for (const [x, z] of candidates) {
    const d = away(x, z)
    if (trees.length >= 7200) break
    if (!mine(z) || d > reach || rand() > 1.25 - d / 1300) continue
    if (landCover(x, z) !== 10 || !clear(roadPoints, x, z, 5) || !clear(homes, x, z, 3)) continue
    const shore = coastDistance(x, z)
    if (shore < 8) continue
    if (!isLand(x, z)) throw new Error(`Vegetasi di laut: ${x},${z}`)
    const y = height(x, z)
    const kind = shore < 380 && y < 38 && rand() < 0.5 ? 'kelapa' : 'tajuk'
    const grow = 1 + d / 2600
    const shade = 0.8 + rand() * 0.5 // warna dari citra: tajuk tersinar lebih terang daripada rata-rata piksel
    const [wide, tall] = (kind === 'kelapa' ? [13, 13] : [16, 10.5]).map((v) => v * grow * (0.75 + rand() * 0.55))
    trees.push({ kind, at: [x, y - 0.3, z], size: [wide, tall, wide], turn: rand() * Math.PI, tone: photo(x, z).map((v) => Math.min(1, toLinear(v) * shade)) as [number, number, number] })
  }
  // Empat gelombang acak: perangkat ringan menggambar gelombang pertama saja tanpa meninggalkan celah.
  // Di dalam gelombang, pohon diurutkan menurut letak supaya berkasnya kecil.
  const wave = new Map(trees.map((t, i) => [t, i % 4]))
  const place = (t: (typeof trees)[number]) => Math.floor(t.at[0] / 120) * 1000 + t.at[2]
  trees.sort((a, b) => wave.get(a)! - wave.get(b)! || place(a) - place(b))
  await write(
    'vegetasi',
    (['tajuk', 'kelapa'] as const).map((kind) => {
      const set = trees.filter((t) => t.kind === kind)
      return {
        name: kind,
        mesh: kind === 'kelapa' ? palm : broadleaf,
        material: { name: kind, doubleSided: kind === 'kelapa' },
        instances: {
          translation: set.flatMap((t) => t.at),
          rotation: set.flatMap((t) => [0, Math.sin(t.turn), 0, Math.cos(t.turn)]),
          scale: set.flatMap((t) => t.size),
          color: set.flatMap((t) => t.tone),
        },
      }
    }),
  )
  console.log(desa, { rumah: homes.length, pohon: trees.length, kelapa: trees.filter((t) => t.kind === 'kelapa').length }, files)
  return files
}

// Warna tutupan lahan, jarak pantai untuk laut, peta ringkas dan cakrawala.
import { MeshoptSimplifier } from 'meshoptimizer'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import sharp from 'sharp'
import { fromUtm } from '../lib/geo/utm.ts'
import { writeGlb } from './glb.ts'
import { ORIGIN, WORLD } from './konfigurasi.ts'
import { coastDistance, elevation, landCover, source, world } from './sumber.ts'

const COVER: Record<number, [number, number, number]> = {
  10: [70, 112, 76], 20: [122, 146, 84], 30: [147, 166, 98], 40: [184, 178, 108], 50: [205, 187, 152],
  60: [214, 199, 160], 80: [226, 209, 168], 90: [96, 140, 104], 95: [58, 118, 94], 100: [150, 160, 110],
}
const W = 768
const H = Math.round((W * (WORLD.maxZ - WORLD.minZ)) / (WORLD.maxX - WORLD.minX))
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function blur(src: Float32Array, r: number) {
  const pass = (a: Float32Array, w: number, h: number, stride: number, line: number) => {
    const out = new Float32Array(a.length)
    for (let y = 0; y < h; y++) {
      let sum = 0
      const at = (x: number) => a[y * line + clamp(x, 0, w - 1) * stride]
      for (let x = -r; x <= r; x++) sum += at(x)
      for (let x = 0; x < w; x++) {
        out[y * line + x * stride] = sum / (2 * r + 1)
        sum += at(x + r + 1) - at(x - r)
      }
    }
    return out
  }
  return pass(pass(src, W, H, 1, W), H, W, W, 1)
}

export async function buildRasters() {
  const cell = (WORLD.maxX - WORLD.minX) / W
  const h = new Float32Array(W * H)
  const d = new Float32Array(W * H)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = WORLD.minX + (i + 0.5) * cell
      const z = WORLD.minZ + (j + 0.5) * cell
      d[j * W + i] = coastDistance(x, z)
      h[j * W + i] = d[j * W + i] > 0 ? Math.max(0.3, elevation(x, z)) : 0
    }

  // Warna dasar per piksel, dihaluskan sedikit, lalu diberi relief halus dari DEM.
  const base = Buffer.alloc(W * H * 3)
  for (let p = 0; p < W * H; p++) {
    const x = WORLD.minX + ((p % W) + 0.5) * cell
    const z = WORLD.minZ + (Math.floor(p / W) + 0.5) * cell
    const cover = landCover(x, z)
    const c = d[p] > 0 && d[p] < 26 && cover !== 95 ? COVER[80] : COVER[cover] ?? COVER[10]
    const high = clamp(h[p] / 520, 0, 1)
    base.set([c[0] + high * 16, c[1] + high * 8, c[2] - high * 4].map((v) => clamp(v, 0, 255)), p * 3)
  }
  const soft = await sharp(base, { raw: { width: W, height: H, channels: 3 } }).blur(0.8).raw().toBuffer()
  const wide = blur(blur(h, 9), 9)
  const fine = blur(h, 2)
  const relief = Float32Array.from(h, (v, p) => 1 + clamp((v - wide[p]) / 130, -0.34, 0.2) + clamp((v - fine[p]) / 34, -0.14, 0.12))
  const color = Buffer.from(soft.map((v, i) => clamp(v * relief[Math.floor(i / 3)], 0, 255)))
  const cover = sharp(color, { raw: { width: W, height: H, channels: 3 } })
  await cover.clone().resize(W * 2, H * 2, { kernel: 'cubic' }).webp({ quality: 74 }).toFile('public/geo/tutupan.webp')

  // Akar kuadrat memberi ketelitian lebih di dekat tepi: nilai 0 di darat, 255 pada 900 m lepas pantai.
  const sea = Buffer.from(Float32Array.from(d, (v) => 255 * Math.sqrt(clamp(-v, 0, 900) / 900)))
  await sharp(sea, { raw: { width: W, height: H, channels: 1 } }).webp({ lossless: true }).toFile('public/geo/pantai.webp')

  // Peta ringkas: utara di atas, bayangan bukit dari barat laut, garis kedalaman ilustratif tidak dibuat.
  const map = Buffer.alloc(W * H * 3)
  for (let p = 0; p < W * H; p++) {
    if (d[p] <= 0) {
      const t = Math.sqrt(clamp(-d[p], 0, 1600) / 1600)
      map.set([mix(208, 62, t), mix(238, 148, t), mix(228, 154, t)], p * 3)
      continue
    }
    const dx = (h[Math.min(p + 1, W * H - 1)] - h[Math.max(p - 1, 0)]) / (2 * cell)
    const dz = (h[Math.min(p + W, W * H - 1)] - h[Math.max(p - W, 0)]) / (2 * cell)
    const light = clamp((dx * 0.62 + dz * 0.62 + 0.75) / Math.hypot(dx, dz, 1), 0, 1.4)
    for (let k = 0; k < 3; k++) map[p * 3 + k] = clamp(soft[p * 3 + k] * (0.5 + 0.86 * light) + 14, 0, 255)
  }
  await sharp(map, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 76 }).toFile('public/geo/peta.webp')

  // Cakrawala: DEM kasar di luar cakupan medan, diturunkan sedikit di bawah tepi supaya tidak ada celah.
  await MeshoptSimplifier.ready
  const m = source.horizon
  const far = new Int16Array(new Uint8Array(gunzipSync(readFileSync('geo/sumber/horizon.bin.gz'))).buffer)
  const position: number[] = []
  const index: number[] = []
  const id = new Map<string, number>()
  const inside = (x: number, z: number, m: number) => x > WORLD.minX + m && x < WORLD.maxX - m && z > WORLD.minZ + m && z < WORLD.maxZ - m
  const step = 2
  const vertex = (i: number, j: number) => {
    const key = `${i},${j}`
    if (!id.has(key)) {
      const [x, z] = world([m.lon0 + (i + 0.5) * m.dLon, m.lat0 + (j + 0.5) * m.dLat])
      id.set(key, position.length / 3)
      position.push(x, far[j * m.width + i] - (inside(x, z, 0) ? 25 : 0) - 1, z)
    }
    return id.get(key)!
  }
  for (let j = 0; j + step < m.height; j += step)
    for (let i = 0; i + step < m.width; i += step) {
      const q = [vertex(i, j), vertex(i, j + step), vertex(i + step, j), vertex(i + step, j + step)]
      const xz = q.map((v) => [position[v * 3], position[v * 3 + 2]] as const)
      if (xz.some(([x, z]) => Math.hypot(x, z) > 42000) || xz.every(([x, z]) => inside(x, z, 400))) continue
      const land = (...v: number[]) => v.some((k) => position[k * 3 + 1] > 1)
      if (land(q[0], q[1], q[2])) index.push(q[0], q[1], q[2])
      if (land(q[2], q[1], q[3])) index.push(q[2], q[1], q[3])
    }
  const [kept] = MeshoptSimplifier.simplify(Uint32Array.from(index), Float32Array.from(position), 3, 0, 45, ['ErrorAbsolute'])
  const remap = new Map<number, number>()
  const p2: number[] = []
  const i2 = kept.map((v) => {
    if (!remap.has(v)) {
      remap.set(v, remap.size)
      p2.push(position[v * 3], position[v * 3 + 1], position[v * 3 + 2])
    }
    return remap.get(v)!
  })
  const normal = new Float32Array(p2.length)
  for (let t = 0; t < i2.length; t += 3) {
    const [a, b, c] = [i2[t] * 3, i2[t + 1] * 3, i2[t + 2] * 3]
    const u = [0, 1, 2].map((k) => p2[b + k] - p2[a + k])
    const v = [0, 1, 2].map((k) => p2[c + k] - p2[a + k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const q of [a, b, c]) n.forEach((value, k) => (normal[q + k] += value))
  }
  for (let q = 0; q < normal.length; q += 3) {
    const l = Math.hypot(normal[q], normal[q + 1], normal[q + 2]) || 1
    for (let k = 0; k < 3; k++) normal[q + k] /= l
  }
  const glb = await writeGlb('public/geo/horizon.glb', [{ name: 'cakrawala', mesh: { position: p2, normal, index: i2 }, material: { name: 'medan', roughness: 1 } }])
  const size = (f: string) => ({ bytes: statSync(`public/geo/${f}`).size, segitiga: 0 })
  const files = { horizon: glb, tutupan: size('tutupan.webp'), pantai: size('pantai.webp'), peta: size('peta.webp') }
  console.log('raster', files, fromUtm(ORIGIN.E0, ORIGIN.N0))
  return files
}

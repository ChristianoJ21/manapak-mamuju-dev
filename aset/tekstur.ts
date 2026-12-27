// Tekstur kayu dan kain yang dibuat sendiri, bisa diulang tanpa sambungan.
import sharp from 'sharp'
import { random } from '../geo/medan.ts'

const N = 1024
const wrap = (v: number, n: number) => ((v % n) + n) % n

/** Derau nilai berkala: nx × ny sel mengisi seluruh tekstur. */
function noise(seed: number, nx: number, ny: number) {
  const r = random(seed)
  const g = Float32Array.from({ length: nx * ny }, r)
  return (x: number, y: number) => {
    const [u, v] = [(x / N) * nx, (y / N) * ny]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [s, t] = [u - i, v - j].map((k) => k * k * (3 - 2 * k))
    const at = (a: number, b: number) => g[wrap(b, ny) * nx + wrap(a, nx)]
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
  }
}
const paint = (fn: (x: number, y: number) => [number, number, number]) => {
  const px = Buffer.alloc(N * N * 3)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px.set(fn(x, y).map((v) => Math.max(0, Math.min(255, v * 255))), (y * N + x) * 3)
  return sharp(px, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 82 }).toBuffer()
}

/** Delapan papan mendatar dengan serat, sela gelap, sambungan ujung dan pasak. */
export function wood() {
  const plank = N / 8
  const r = random(5)
  const boards = Array.from({ length: 8 }, () => ({ tone: 0.8 + r() * 0.18, joint: Math.floor(r() * N) }))
  const [grain, fibre, stain] = [noise(1, 6, 128), noise(2, 24, 256), noise(3, 5, 8)]
  return paint((x, y) => {
    const { tone, joint } = boards[Math.floor(y / plank)]
    const edge = Math.min(y % plank, plank - 1 - (y % plank))
    const end = Math.min(wrap(x - joint, N), wrap(joint - x, N))
    let v = tone * (0.8 + 0.16 * grain(x, y) + 0.1 * fibre(x, y) + 0.1 * stain(x, y))
    if (edge < 1.5) v *= 0.42
    else if (edge < 4) v *= 0.9
    if (end < 1.2) v *= 0.5
    for (const dy of [14, plank - 14]) if (Math.hypot(end - 9, (y % plank) - dy) < 2.1) v *= 0.55
    return [v, v * 0.965, v * 0.92]
  })
}

/** Empat bidang kain dengan jahitan ganda, serat halus dan kerut dekat jahitan. */
export function canvas() {
  const panel = N / 4
  const [weaveX, weaveY, fold] = [noise(7, 256, 8), noise(8, 8, 256), noise(9, 32, 6)]
  return paint((x, y) => {
    const e = x % panel
    const d = Math.min(e, panel - e)
    let v = 0.93 + 0.035 * weaveX(x, y) + 0.035 * weaveY(x, y) + 0.05 * (fold(x, y) - 0.5) * Math.max(0, 1 - d / 40)
    if (d < 5) v *= 0.93
    if (d < 1) v *= 0.8
    if (Math.abs(d - 4.5) < 0.8 && y % 10 < 6) v *= 0.7
    return [v, v * 0.985, v * 0.95]
  })
}

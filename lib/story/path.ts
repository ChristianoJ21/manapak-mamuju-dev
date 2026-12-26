// Satu lintasan dua arah: pose kamera, dua kapal dan cahaya adalah fungsi dari kemajuan p saja.
// Arah memakai baringan kompas (0 utara, 90 timur). Dunia: +X timur, −Z utara, satuan meter.
import { clamp } from './chapters.ts'

export type Vec3 = [x: number, y: number, z: number]
export type Ship = { x: number; z: number; heading: number; wake: number; scale: number }
/** `shift` menggeser gambar seperti lensa geser: +x ke kanan, +y ke bawah, dalam porsi layar. */
export type Pose = { position: Vec3; target: Vec3; fov: number; shift: [x: number, y: number] }

const RAD = Math.PI / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)
const turn = (a: number, b: number, t: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * t
export const ramp = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a)))

// Kapal pertama menuju Tapandullu, kedua menuju Sumare. Setelah itu keduanya di laut lepas. Perpindahannya
// di akhir bab Tim: kertas sudah menutup kanvas dan baru terangkat setelah Dokumentasi, berapa pun isinya.
export const SHIP_CUT = 0.75
type Way = [p: number, x: number, z: number, heading: number]
const ROUTES: [Way[], Way[]][] = [
  [
    [[0, -3150, 1760, 78], [0.12, -2820, 1690, 78], [0.185, -2560, 1630, 76], [0.23, -1650, 1330, 70], [0.34, -1010, 900, 42], [0.42, -1100, 1040, 30], [0.56, -1205, 1385, 196], [SHIP_CUT, -1205, 1380, 198]],
    [[SHIP_CUT, -4300, 900, 6], [1, -4292, 822, 8]],
  ],
  [
    [[0, -2765, 1800, 60], [0.12, -2400, 1560, 54], [0.185, -2140, 1290, 50], [0.23, -1380, 300, 46], [0.34, -500, -640, 44], [0.46, 200, -1030, 40], [0.5, 385, -1265, 34], [0.62, 395, -1285, 30], [SHIP_CUT, 398, -1292, 30]],
    [[SHIP_CUT, -4480, 700, 12], [1, -4466, 622, 14]],
  ],
]

/** Kurva Hermite monoton per sumbu: mulus lewat titik jalan, tidak pernah melewati batas nilainya. */
function along(ways: Way[], p: number, k: 1 | 2 | 3) {
  const slope = (i: number) => (ways[i + 1][k] - ways[i][k]) / (ways[i + 1][0] - ways[i][0])
  const n = ways.length
  const i = clamp(ways.findIndex((w) => p < w[0]) - 1, 0, n - 2) + (p >= ways[n - 1][0] ? n - 2 : 0)
  const j = Math.min(i, n - 2)
  const tangent = (m: number) => {
    if (m === 0) return slope(0)
    if (m === n - 1) return slope(n - 2)
    const [a, b] = [slope(m - 1), slope(m)]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const [w0, w1] = [ways[j], ways[j + 1]]
  const h = w1[0] - w0[0]
  const t = clamp((p - w0[0]) / h)
  return (2 * t ** 3 - 3 * t ** 2 + 1) * w0[k] + (t ** 3 - 2 * t ** 2 + t) * h * tangent(j) + (3 * t ** 2 - 2 * t ** 3) * w1[k] + (t ** 3 - t ** 2) * h * tangent(j + 1)
}

export function ships(p: number): [Ship, Ship] {
  const leg = p < SHIP_CUT ? 0 : 1
  // Dari udara kapal digambar lebih besar supaya terlihat. Keterangannya ada di "Tentang peta".
  const scale = 1 + 9 * ramp(p, 0.2, 0.235) * (1 - ramp(p, 0.27, 0.335))
  return ROUTES.map((route, i) => ({
    x: along(route[leg], p, 1),
    z: along(route[leg], p, 2),
    heading: along(route[leg], p, 3),
    wake: leg ? 26 : (mix(30, 110, ramp(p, 0, 0.12)) * (1 - ramp(p, i ? 0.46 : 0.33, i ? 0.51 : 0.38))) / Math.sqrt(scale),
    scale,
  })) as [Ship, Ship]
}

/** Dari koordinat kapal (+X haluan, +Z kanan) ke dunia. */
export function onShip(s: Ship, [x, y, z]: Vec3): Vec3 {
  const [sin, cos] = [Math.sin(s.heading * RAD), Math.cos(s.heading * RAD)]
  return [s.x + x * sin + z * cos, y, s.z - x * cos + z * sin]
}

/** Pose sebagai titik pandang, jarak, arah pandang dan sudut menunduk. `on` menempelkannya ke kapal. */
type View = { at: Vec3; dist: number; bearing: number; pitch: number; fov: number; shift: [number, number] }
/** `tall` untuk layar potret, `short` untuk potret yang pendek, misalnya ponsel saat bilah peramban terlihat,
    `flat` untuk jendela rendah di ponsel mendatar.
    `open`: teks bab ini selalu berdiri di atas pemandangan, jadi komposisinya mengikuti bentuk layar saja. */
type Key = View & { p: number; on?: 0 | 1; open?: true; tall?: Partial<View>; short?: Partial<View>; flat?: Partial<View> }
const [TAPANDULLU, SUMARE]: Vec3[] = [[-885, 20, 1395], [884, 20, -1395]]
/** Kedua kapal berdiri di jendela atas bab Tim; di bawahnya sudah ada kertas. */
const PAIR = -0.13
const KEYS: Key[] = [
  { p: 0, on: 0, open: true, at: [0, 9, 0], dist: 46, bearing: 40, pitch: 1.2, fov: 40, shift: [0.2, 0.2], tall: { at: [0, 10, 0], dist: 54, pitch: 2, fov: 46, shift: [0.04, 0.15] }, short: { dist: 68, shift: [0.04, 0.165] } },
  { p: 0.12, on: 0, at: [3.2, 3.3, -1], dist: 5.2, bearing: 22, pitch: 8, fov: 50, shift: [0.24, 0.2], tall: { dist: 6.2, bearing: 16, pitch: 10, fov: 54, shift: [0.14, -0.14] } },
  { p: 0.185, on: 0, at: [2, 12, -4], dist: 66, bearing: -18, pitch: 13, fov: 46, shift: [0.22, 0.1], tall: { dist: 92, fov: 50, shift: [0.1, -0.05] } },
  { p: 0.23, at: [0, 0, 0], dist: 7800, bearing: 24, pitch: 42, fov: 38, shift: [0.2, 0.03], tall: { dist: 9600, bearing: 28, fov: 44, shift: [0, -0.18] }, short: { shift: [0, -0.15] }, flat: { fov: 50, shift: [0.18, -0.07] } },
  { p: 0.34, at: TAPANDULLU, dist: 1100, bearing: 30, pitch: 20, fov: 40, shift: [0.25, 0.07], tall: { dist: 1250, bearing: 28, fov: 46, shift: [0.05, -0.16] } },
  { p: 0.42, at: [60, 20, -40], dist: 3000, bearing: 30, pitch: 26, fov: 42, shift: [0.2, 0.04], tall: { dist: 3700, fov: 48, shift: [0, -0.16] } },
  { p: 0.48, at: SUMARE, dist: 1350, bearing: 36, pitch: 20, fov: 40, shift: [0.27, 0.07], tall: { bearing: 26, pitch: 19, fov: 46, shift: [0.24, -0.16] } },
  { p: 0.572, at: [700, 20, -1350], dist: 950, bearing: 40, pitch: 17, fov: 40, shift: [0.28, 0.08], tall: { bearing: 34, fov: 46, shift: [0.24, -0.14] } },
  { p: 0.62, on: 1, at: [0, 9, 0], dist: 54, bearing: 58, pitch: 4, fov: 40, shift: [0, PAIR] },
  { p: SHIP_CUT, on: 1, at: [0, 9, 0], dist: 51, bearing: 64, pitch: 3, fov: 40, shift: [0, PAIR] },
  { p: SHIP_CUT, on: 0, at: [-1.8, 3.12, -1.55], dist: 1.3, bearing: -62, pitch: 74, fov: 40, shift: [0, 0] },
  { p: 0.865, on: 0, at: [-1.8, 3.12, -1.55], dist: 1.3, bearing: -62, pitch: 74, fov: 40, shift: [0, 0] },
  { p: 0.89, on: 0, at: [-1.8, 3, -1.6], dist: 4.1, bearing: -68, pitch: 19, fov: 50, shift: [0.24, 0.2], tall: { dist: 4.4, pitch: 22, fov: 52, shift: [0, -0.1] } },
  { p: 0.96, open: true, at: [-4440, 12, 740], dist: 330, bearing: 293, pitch: 1.2, fov: 34, shift: [0.12, 0.24], tall: { dist: 430, fov: 44, shift: [0, 0.18] } },
  // Kaki halaman naik dari bawah, jadi kaki langit ikut naik dan kedua kapal tetap terlihat sampai akhir.
  { p: 1, open: true, at: [-4440, 12, 740], dist: 520, bearing: 294, pitch: 1.6, fov: 34, shift: [0.12, 0.04], tall: { dist: 640, fov: 44, shift: [0, -0.16] } },
]

const blend = (a: View, over: Partial<View> | undefined, t: number): View => {
  const b: View = { ...a, ...over }
  const list = (x: number[], y: number[]) => x.map((v, i) => mix(v, y[i], t))
  return { at: list(a.at, b.at) as Vec3, dist: mix(a.dist, b.dist, t), bearing: mix(a.bearing, b.bearing, t), pitch: mix(a.pitch, b.pitch, t), fov: mix(a.fov, b.fov, t), shift: list(a.shift, b.shift) as [number, number] }
}
function resolve(key: Key, tall: number, short: number, flat: number, fleet: Ship[]): View & { tall: number } {
  const view = { ...blend(blend(blend(key, key.tall, tall), key.short, tall * short), key.flat, flat), tall }
  if (key.on === undefined) return view
  const ship = fleet[key.on]
  return { ...view, at: onShip(ship, view.at), bearing: view.bearing + ship.heading }
}

const orbit = (at: Vec3, dist: number, bearing: number, pitch: number): Vec3 => {
  const flat = Math.cos(pitch * RAD) * dist
  return [at[0] - Math.sin(bearing * RAD) * flat, at[1] + Math.sin(pitch * RAD) * dist, at[2] + Math.cos(bearing * RAD) * flat]
}

/** Tata letak lebar, sama dengan di globals.css. Selain itu teks menjadi lembar kertas dan pemandangan tinggal jendela di atasnya. */
export const WIDE = '(min-width: 56.25rem) and (min-aspect-ratio: 6/5)'

/** `aspect` = lebar / tinggi layar. Jendela di atas lembar kertas selalu memakai komposisi potret, juga di ponsel mendatar. */
export function cameraPose(p: number, aspect: number, wide = aspect >= 1.2): Pose {
  const upright = 1 - clamp((aspect - 0.8) / 0.4)
  const short = clamp((aspect - 0.46) / 0.06)
  const flat = wide ? 0 : clamp((aspect - 1.2) / 0.4)
  const fleet = ships(p)
  let i = KEYS.findIndex((k) => p < k.p) - 1
  if (i < 0) i = p >= 1 ? KEYS.length - 2 : 0
  const [a, b] = [KEYS[i], KEYS[i + 1]].map((k) => resolve(k, wide || k.open ? upright : 1, short, flat, fleet))
  const t = ease(clamp((p - KEYS[i].p) / (KEYS[i + 1].p - KEYS[i].p)))
  // Jarak berubah secara logaritmik; sasaran ikut bergeser sebanding dengan skala pandangan.
  const r = b.dist / a.dist
  const w = Math.abs(r - 1) < 1e-3 ? t : (r ** t - 1) / (r - 1)
  const at = a.at.map((v, k) => mix(v, b.at[k], w)) as Vec3
  const position = orbit(at, a.dist * r ** t, turn(a.bearing, b.bearing, t), mix(a.pitch, b.pitch, t))
  // Komposisi lebar dirancang untuk 16:10. Layar yang lebih sempit melihat lebih tinggi, bukan memotong sisi.
  const widen = mix(Math.max(1, 1.6 / aspect), 1, mix(a.tall, b.tall, t))
  const half = Math.tan((mix(a.fov, b.fov, t) * RAD) / 2) * widen
  const [right, down] = a.shift.map((v, k) => mix(v, b.shift[k], t))
  // Kaki langit yang terlihat tetap di tempatnya, dan yang di luar layar tidak ikut masuk, supaya teks tidak jatuh ke langit terang.
  const horizon = (h: number) => 0.5 + down - Math.tan(mix(a.pitch, b.pitch, t) * RAD) / 2 / h
  const drop = Math.max(0, horizon(half) - Math.max(0, horizon(half / widen)))
  return { position, target: at, fov: (2 * Math.atan(half)) / RAD, shift: [right, down - drop] }
}

/** Dua adegan paralel di awal bab Tim: porsi layar untuk kapal pertama. */
export const splitAt = (p: number) => 0.5 * ramp(p, 0.575, 0.62) * (p < SHIP_CUT ? 1 : 0)
export function splitPose(p: number): Pose {
  const s = ships(p)[0]
  const at = onShip(s, [0, 9, 0])
  return { position: orbit(at, 54, s.heading - 116, 4), target: at, fov: 40, shift: [0, PAIR] }
}

/** Matahari akhir Juni di khatulistiwa: terbit ENE, lewat utara, terbenam WNW. */
const SUN: [p: number, azimuth: number, elevation: number][] = [[0, 67, 9], [0.12, 62, 20], [0.23, 40, 46], [0.34, 12, 60], [0.48, -28, 54], [0.62, -48, 34], [0.8, -62, 17], [0.89, -65, 12], [0.96, -66.5, 2.2], [1, -67, 1.1]]
export function sunAt(p: number): Vec3 {
  let i = 0
  while (i < SUN.length - 2 && p > SUN[i + 1][0]) i++
  const t = clamp((p - SUN[i][0]) / (SUN[i + 1][0] - SUN[i][0]))
  const [az, el] = [1, 2].map((k) => mix(SUN[i][k], SUN[i + 1][k], t) * RAD)
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]
}

// Pergantian tingkat detail terjadi saat kamera 7 km jauhnya, jadi tidak tampak.
export const NEAR_TERRAIN = 0.27
/** Lapisan yang terlihat pada rentang p. Dimuat satu bab lebih awal, jadi hanya zona kini dan berikutnya. */
export const LAYERS: Record<string, [from: number, to: number]> = {
  horizon: [0, 1],
  'tapandullu-medan-1': [0, NEAR_TERRAIN],
  'sumare-medan-1': [0, NEAR_TERRAIN],
  'tapandullu-medan-0': [NEAR_TERRAIN, SHIP_CUT],
  'sumare-medan-0': [NEAR_TERRAIN, SHIP_CUT],
  'tapandullu-jalan': [0.24, SHIP_CUT],
  'tapandullu-bangunan': [0.24, SHIP_CUT],
  'tapandullu-vegetasi': [0.26, SHIP_CUT],
  'sumare-jalan': [0.38, SHIP_CUT],
  'sumare-bangunan': [0.38, SHIP_CUT],
  'sumare-vegetasi': [0.4, SHIP_CUT],
}

// Pinisi dua tiang tujuh layar, dimodelkan dari proporsi umum kapal Sulawesi Selatan.
// Sumbu: +X haluan, +Y atas, +Z lambung kanan, Y = 0 garis air, satuan meter. Jalankan: npm run aset:pinisi
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshBVH } from 'three-mesh-bvh'
import { writeGlb, type Part } from '../geo/glb.ts'
import { random } from '../geo/medan.ts'
import { canvas, wood } from './tekstur.ts'

type P = [number, number, number]
type Geo = THREE.BufferGeometry
const TEAK = '#9c6840'
const DARK = '#5d3b25'
const PALE = '#c39a68'
const CREAM = '#f4e8d0'
const YELLOW = '#f4b74b'
const INK = '#0d4756'

/** Interpolasi halus lewat titik-titik tabel. */
function curve(points: [x: number, y: number][]) {
  return (x: number) => {
    let i = 0
    while (i < points.length - 2 && x > points[i + 1][0]) i++
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]]
    const slope = (a: number[], b: number[]) => (b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]))
    const w = p2[0] - p1[0]
    const t = Math.max(0, Math.min(1, (x - p1[0]) / w))
    const [m1, m2] = [slope(p0, p2) * w, slope(p1, p3) * w]
    return (2 * t ** 3 - 3 * t ** 2 + 1) * p1[1] + (t ** 3 - 2 * t ** 2 + t) * m1 + (3 * t ** 2 - 2 * t ** 3) * p2[1] + (t ** 3 - t ** 2) * m2
  }
}
const STERN = -13
const BOW = 13.4
const beam = curve([[-13, 2.35], [-11.5, 2.8], [-9, 3.2], [-5, 3.55], [-1, 3.65], [3, 3.5], [6.5, 2.95], [9.5, 2.0], [11.8, 0.95], [13.4, 0.07]])
const sheer = curve([[-13, 3.75], [-9, 2.9], [-4, 2.35], [1, 2.2], [6, 2.75], [10, 3.7], [13.4, 5.1]])
const keel = curve([[-13, 2.0], [-11.8, 0.6], [-10.2, -0.9], [-8, -1.75], [-2, -2], [5, -1.9], [9, -1.4], [11, -0.45], [12.5, 1.7], [13.4, 4.7]])

/** Setengah lebar lambung pada ketinggian y: penuh di tengah, tajam dan melebar ke atas di haluan. */
function side(x: number, y: number) {
  const [k, s] = [keel(x), sheer(x)]
  const v = Math.max(0, Math.min(1, (y - k) / (s - k || 1)))
  const bow = THREE.MathUtils.smoothstep(x, 2, 12.5)
  const stern = THREE.MathUtils.smoothstep(-x, 6, 13)
  const p = 2.7 - 1.35 * bow - 0.9 * stern
  const q = 0.72 + 0.5 * bow + 0.2 * stern
  return beam(x) * (1 - (1 - v) ** p) ** q + Math.max(0, y - s) * (0.1 + 0.22 * bow)
}

const groups: Record<'kayu' | 'layar' | 'tali' | 'meja', Geo[]> = { kayu: [], layar: [], tali: [], meja: [] }

function tint(g: Geo, hex: string, uv1 = false) {
  const c = new THREE.Color(hex)
  const n = g.attributes.position.count
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3))
  if (!uv1) g.deleteAttribute('uv1')
  return g
}
/** Permukaan u,v dengan normal halus. */
function surface(nu: number, nv: number, at: (u: number, v: number) => [...P, number, number], flip = false) {
  const g = new THREE.BufferGeometry()
  const [position, uv, index]: number[][] = [[], [], []]
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const p = at(i / nu, j / nv)
      position.push(p[0], p[1], p[2])
      uv.push(p[3], p[4])
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i
        const [b, c, d] = [a + 1, a + nu + 1, a + nu + 2]
        index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
      }
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const lerp = THREE.MathUtils.lerp
const PLANK = 1.76 // delapan papan per ulangan tekstur

/** Lajur lambung antara dua garis tinggi, di kedua sisi. */
function strake(y0: (x: number) => number, y1: (x: number) => number, rows: number, hex: string, out = 0, planks = 6) {
  for (const s of [-1, 1])
    groups.kayu.push(
      tint(
        surface(64, rows, (u, v) => {
          const x = lerp(STERN, BOW, u)
          const y = lerp(Math.min(y0(x), y1(x)), y1(x), v)
          return [x, y, s * (side(x, y) + out), x / 2.4, (v * planks) / 8]
        }, s < 0),
        hex,
      ),
    )
}
const WATER = 0.3
const rail = (x: number) => sheer(x) + 0.8
strake(keel, (x) => Math.max(WATER, keel(x)), 5, INK, 0, 5)
strake((x) => Math.max(WATER, keel(x)), (x) => sheer(x) - 0.42, 8, TEAK, 0, 8)
strake((x) => sheer(x) - 0.44, (x) => sheer(x) - 0.1, 1, DARK, 0.09, 1)
// Tutup atas dan bawah lis, supaya laut tidak terlihat di sela.
for (const [dy, up] of [[-0.44, false], [-0.1, true]] as const)
  for (const s of [-1, 1])
    groups.kayu.push(tint(surface(64, 1, (u, v) => { const x = lerp(STERN, BOW, u); const y = sheer(x) + dy; return [x, y, s * (side(x, y) - 0.03 + v * 0.12), x / 2.4, 0.03 + v * 0.05] }, s > 0 === up), DARK))
strake((x) => sheer(x) - 0.1, (x) => sheer(x) + 0.6, 2, CREAM, 0, 3)
strake((x) => sheer(x) + 0.58, rail, 1, YELLOW, 0.035, 1)

// Sisi dalam pagar, geladak, tutup buritan.
for (const s of [-1, 1])
  groups.kayu.push(tint(surface(64, 1, (u, v) => { const x = lerp(STERN, BOW, u); return [x, lerp(sheer(x) - 0.12, rail(x), v), s * Math.max(0.01, side(x, sheer(x)) - 0.12), x / 2.4, (v * 4) / 8] }, s > 0), CREAM))
const deckY = (x: number, z = 0) => sheer(x) - 0.1 + 0.07 * (1 - (z / 3.6) ** 2)
groups.kayu.push(tint(surface(64, 10, (u, v) => { const x = lerp(STERN, BOW, u); const z = (v * 2 - 1) * Math.max(0.01, side(x, sheer(x)) - 0.1); return [x, deckY(x, z), z, x / 2.4, z / PLANK] }, true), PALE))
groups.kayu.push(tint(surface(12, 8, (u, v) => { const y = lerp(keel(STERN), rail(STERN), v); const z = (u * 2 - 1) * side(STERN, y); return [STERN, y, z, z / 2.4, (y * 4) / 8] }, false), TEAK))

function box(size: P, at: P, hex: string, target: Geo[] = groups.kayu, turn: P = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(...size).toNonIndexed()
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv]
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const across = Math.abs(n.getY(i)) > 0.5 ? z : y
    const thin = Math.min(size[1], size[2]) < 0.3
    uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? z : x) / 2.4, thin ? 0.03 + ((across + 0.5) % 1) * 0.07 : across / PLANK)
  }
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)))
  target.push(tint(indexed(g), hex))
}
const indexed = (g: Geo) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]))

function pole(a: P, b: P, r0: number, r1: number, hex: string, target: Geo[] = groups.kayu, sides = 9) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const length = from.distanceTo(to)
  const rows = target === groups.kayu ? Math.max(1, Math.round(length / 1.6)) : 1
  const g = new THREE.CylinderGeometry(r1, r0, length, sides, rows, target === groups.tali)
  const uv = g.attributes.uv
  // Satu papan saja, supaya sela antarpapan tidak muncul di tiang.
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) * length) / 2.4, 0.02 + uv.getX(i) * 0.085)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()))
  g.translate(...from.add(to).multiplyScalar(0.5).toArray())
  target.push(tint(g, hex))
}
const rope = (a: P, b: P, r = 0.02, hex = '#b79a6c') => pole(a, b, r, r, hex, groups.tali, 4)

// Tutup pagar dan tiang-tiangnya.
for (const s of [-1, 1]) {
  for (const [w, y0, y1] of [[0.17, 0, 0.09]])
    for (const face of ['top', 'out', 'in'] as const)
      groups.kayu.push(
        tint(
          surface(64, 1, (u, v) => {
            const x = lerp(STERN, BOW, u)
            const c = Math.max(0.04, side(x, rail(x)) - 0.04)
            const y = rail(x)
            if (face === 'top') return [x, y + y1, s * (c + lerp(-w, w, v)), x / 2.4, 0.02 + v * 0.085]
            return [x, y + lerp(y0 - 0.02, y1, v), s * (c + (face === 'out' ? w : -w)), x / 2.4, 0.14 + v * 0.07]
          }, face === 'in' ? s > 0 : face === 'top' ? s > 0 : s < 0),
          DARK,
        ),
      )
  for (let x = -12.2; x < 11.5; x += 1.15) box([0.12, 0.8, 0.12], [x, sheer(x) + 0.32, s * (side(x, sheer(x)) - 0.17)], DARK)
}
box([0.34, 0.1, side(STERN, rail(STERN)) * 2 + 0.3], [STERN, rail(STERN) + 0.05, 0], DARK)
// Lis menyambung melingkari buritan dan menutup ujung papan.
box([0.2, 0.38, side(STERN, sheer(STERN)) * 2 + 0.24], [STERN, sheer(STERN) - 0.27, 0], DARK)

// Pagar terbuka di buritan: tepi yang dekat dengan kamera pembuka.
for (const s of [-1, 1]) {
  const top: P[] = []
  for (let x = STERN + 0.05; x <= -8.9; x += 0.58) {
    const z = s * (side(x, rail(x)) - 0.05)
    pole([x, rail(x) + 0.05, z], [x, rail(x) + 0.62, z], 0.045, 0.038, PALE)
    top.push([x, rail(x) + 0.66, z])
  }
  for (let i = 1; i < top.length; i++) pole(top[i - 1], top[i], 0.062, 0.062, DARK)
}
for (let z = -2; z <= 2; z += 0.5) pole([STERN + 0.05, rail(STERN) + 0.05, z], [STERN + 0.05, rail(STERN) + 0.62, z], 0.045, 0.038, PALE)
pole([STERN + 0.05, rail(STERN) + 0.66, -2.3], [STERN + 0.05, rail(STERN) + 0.66, 2.3], 0.062, 0.062, DARK)

// Rumah geladak dengan jendela, palka, dan tiang layar.
const houseY = deckY(-8)
box([4.6, 1.75, 3.7], [-8, houseY + 0.85, 0], CREAM)
box([5.1, 0.12, 4.2], [-8, houseY + 1.8, 0], DARK)
box([4.7, 0.1, 3.8], [-8, houseY + 1.9, 0], TEAK)
box([4.66, 0.16, 3.76], [-8, houseY + 0.3, 0], YELLOW)
for (const s of [-1, 1]) for (const x of [-9.4, -8, -6.6]) {
  box([0.86, 0.7, 0.06], [x, houseY + 1.08, s * 1.87], DARK)
  box([0.68, 0.52, 0.08], [x, houseY + 1.08, s * 1.875], INK)
}
box([0.06, 1.45, 0.86], [-5.68, houseY + 0.8, 0.7], DARK)
box([2.4, 0.42, 2.1], [0.6, deckY(0.6) + 0.2, 0], TEAK)
box([2.6, 0.08, 2.3], [0.6, deckY(0.6) + 0.44, 0], DARK)

const MASTS = [{ x: 4.6, top: 19.6, gaff: 12.2 }, { x: -3.7, top: 21.4, gaff: 13.2 }]
for (const m of MASTS) {
  pole([m.x, -0.5, 0], [m.x - 0.25, m.top, 0], 0.24, 0.11, PALE)
  for (const y of [deckY(m.x) + 0.35, m.gaff - 0.4, m.gaff + 1.4]) pole([m.x - 0.02, y, 0], [m.x - 0.02, y + 0.26, 0], 0.29, 0.29, DARK)
}
pole([10.2, 4.05, 0], [20.4, 7.3, 0], 0.19, 0.09, PALE)
for (const s of [-1, 1]) rope([18.6, 6.7, 0], [11.6, 4.7, s * 1.05], 0.026)
rope([19.8, 7.1, 0], [12.5, 1.95, 0], 0.026)

// Layar: ujung bawah terbuka ke kiri dan menggembung ditiup angin dari kanan.
function sail(corner: { tack: P; clew: P; peak: P; throat: P }, belly: number, width: number) {
  const v3 = (p: P) => new THREE.Vector3(...p)
  const [T, C, K, H] = [corner.tack, corner.clew, corner.peak, corner.throat].map(v3)
  const n = C.clone().sub(T).cross(H.clone().sub(T)).normalize()
  if (n.z > 0) n.negate()
  const weights: number[] = []
  const g = surface(16, 18, (u, v) => {
    const p = T.clone().lerp(C, u).lerp(H.clone().lerp(K, u), v)
    const full = Math.sin(Math.PI * u ** 0.8) * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)) ** 0.7
    // Tepi bawah dan belakang sedikit melengkung, seperti kain yang ditarik tali.
    p.addScaledVector(n, belly * full)
    p.y += Math.sin(Math.PI * u) * 0.45 * (1 - v)
    weights.push(Math.min(1, full + u * 0.35), v)
    return [p.x, p.y, p.z, (u * width) / 3.2, (v * H.distanceTo(T)) / 3.2]
  })
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(weights, 2))
  groups.layar.push(tint(g, '#fbf3e2', true))
}
for (const m of MASTS) {
  const reach = m.x > 0 ? 6.6 : 7.8
  const foot = deckY(m.x) + (m.x > 0 ? 2.1 : 3.1)
  const peak: P = [m.x - reach * 0.93, m.gaff + 3.7, -2.5]
  const mast = m.x - 0.3
  sail({ tack: [mast, foot, -0.1], clew: [m.x - reach, foot + 0.35, -2.1], peak, throat: [mast, m.gaff, -0.12] }, 1.15, reach)
  pole([mast + 0.1, m.gaff, -0.12], [peak[0] - 0.4, peak[1] + 0.22, peak[2] - 0.12], 0.13, 0.07, PALE)
  sail({ tack: [mast, m.gaff + 0.45, -0.14], clew: [peak[0] + 0.5, peak[1] + 0.3, peak[2] + 0.1], peak: [mast - 0.12, m.top - 0.5, -0.14], throat: [mast - 0.05, m.top - 0.7, -0.13] }, 0.55, reach * 0.8)
  // Tali layar depan diikat di kaki tiang utama, supaya tidak melintang dekat kamera geladak.
  const cleat = STERN + 0.6
  const end: P = m.x > 0 ? [MASTS[1].x + 0.25, deckY(MASTS[1].x) + 0.9, -0.3] : [cleat, rail(cleat) + 0.1, -side(cleat, rail(cleat))]
  rope([m.x - reach, foot + 0.35, -2.1], end, 0.024)
  rope([mast, m.top - 0.5, 0], [peak[0], peak[1] + 0.2, peak[2]], 0.024)
}
const fore = MASTS[0]
for (const [x, y, head, clew, low] of [[13.6, 5.3, 13.4, 6.4, 4.9], [16.6, 6.25, 16, 8.4, 5.3], [19.8, 7.25, 18.6, 10.6, 5.9]]) {
  const top: P = [fore.x + 0.05, head, 0]
  sail({ tack: [x, y, 0], clew: [clew, low, -1.5], peak: [top[0] + 0.2, top[1] - 0.35, -0.05], throat: [top[0] + 0.35, top[1] - 0.2, 0] }, 0.8, x - clew)
  rope([x, y, 0], top, 0.03)
  rope([clew, low, -1.5], [clew - 1.6, rail(clew - 1.6) + 0.1, -side(clew - 1.6, rail(clew - 1.6))], 0.026)
}
rope([fore.x - 0.2, fore.top - 0.3, 0], [MASTS[1].x - 0.2, MASTS[1].top - 0.6, 0], 0.024)
rope([MASTS[1].x - 0.2, MASTS[1].top - 0.4, 0], [STERN + 0.4, rail(STERN) + 0.6, 0], 0.024)

// Panji polos di puncak tiang utama, tanpa lambang institusi.
{
  const at: P = [MASTS[1].x - 0.25, MASTS[1].top - 0.1, 0]
  const g = surface(10, 2, (u, v) => [at[0] - u * 2.3, at[1] - 0.12 - v * 0.62 * (1 - u * 0.86) - u * 0.24, at[2] - Math.sin(u * 5) * 0.16 * u, 0.02 + u * 0.18, v * 0.2])
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: 33 }, (_, i) => [(i % 11) / 5, 0]).flat(), 2))
  groups.layar.push(tint(g, YELLOW, true))
}

// Tangga tali di kedua sisi tiap tiang.
for (const m of MASTS) for (const s of [-1, 1]) {
  const head: P = [m.x - 0.1, m.gaff + 0.9, s * 0.16]
  const feet = [-1.7, -0.6, 0.5].map((dx): P => [m.x + dx, rail(m.x + dx) + 0.08, s * (side(m.x + dx, rail(m.x + dx)) + 0.04)])
  for (const f of feet) rope(f, head, 0.021, '#8f7450')
  const on = (f: P, t: number): P => [lerp(f[0], head[0], t), lerp(f[1], head[1], t), lerp(f[2], head[2], t)]
  for (let t = 0.05; t < 0.86; t += 0.046) for (let i = 1; i < feet.length; i++) rope(on(feet[i - 1], t), on(feet[i], t), 0.011, '#8f7450')
}

// Perlengkapan: gulungan tali, tong, peti.
const coil = (x: number, z: number, r: number) => { for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(r - i * 0.02, 0.055, 6, 18); g.rotateX(Math.PI / 2); g.translate(x, deckY(x, z) + 0.07 + i * 0.09, z); groups.tali.push(tint(g, '#c4a878')) } }
coil(-11.6, -1.2, 0.42)
coil(2.7, 1.9, 0.36)
for (const [x, z] of [[-4.6, 2.3], [-5.2, 2.55]]) pole([x, deckY(x), z], [x, deckY(x) + 0.95, z], 0.31, 0.31, TEAK, groups.kayu, 12)
box([0.9, 0.55, 0.62], [7.6, deckY(7.6) + 0.27, 0.8], TEAK, groups.kayu, [0, 0.4, 0])

// Meja dan album untuk bab Mitra, disembunyikan di bab lain.
const table: P = [-1.75, deckY(-1.75), -1.55]
box([1.7, 0.07, 1.05], [table[0], table[1] + 0.82, table[2]], PALE, groups.meja)
for (const [dx, dz] of [[-0.72, -0.4], [0.72, -0.4], [-0.72, 0.4], [0.72, 0.4]]) box([0.09, 0.8, 0.09], [table[0] + dx, table[1] + 0.4, table[2] + dz], DARK, groups.meja)
box([0.62, 0.05, 0.46], [table[0] - 0.05, table[1] + 0.885, table[2]], INK, groups.meja, [0, 0.22, 0])
box([0.6, 0.03, 0.44], [table[0] - 0.05, table[1] + 0.875, table[2]], CREAM, groups.meja, [0, 0.22, 0])
box([0.34, 0.006, 0.2], [table[0] - 0.05, table[1] + 0.914, table[2]], CREAM, groups.meja, [0, 0.22, 0])
box([0.05, 0.056, 0.47], [table[0] + 0.2, table[1] + 0.886, table[2] - 0.055], YELLOW, groups.meja, [0, 0.22, 0])

/** Bayangan kontak: 40 sinar per titik, disimpan di warna titik supaya gratis saat dijalankan. */
function occlude(list: Geo[], bvh: MeshBVH, floor: number) {
  const r = random(3)
  const rays = Array.from({ length: 40 }, () => { const [a, k] = [r() * Math.PI * 2, r()]; return new THREE.Vector3(Math.cos(a) * Math.sqrt(k), Math.sqrt(1 - k), Math.sin(a) * Math.sqrt(k)) })
  const [ray, q, up] = [new THREE.Ray(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
  for (const g of list) {
    const [p, n, c] = [g.attributes.position, g.attributes.normal, g.attributes.color]
    for (let i = 0; i < p.count; i++) {
      const normal = new THREE.Vector3().fromBufferAttribute(n, i)
      q.setFromUnitVectors(up, normal)
      ray.origin.fromBufferAttribute(p, i).addScaledVector(normal, 0.04)
      let hit = 0
      for (const d of rays) {
        ray.direction.copy(d).applyQuaternion(q)
        const h = bvh.raycastFirst(ray, THREE.DoubleSide)
        if (h && h.distance < 3.2) hit += 1 - h.distance / 3.2
      }
      const k = lerp(1, floor, Math.min(1, (hit / rays.length) * 1.5))
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
    }
  }
}
const plain = (g: Geo) => { const c = g.clone(); for (const name of Object.keys(c.attributes)) if (name !== 'position') c.deleteAttribute(name); return c }
const solid = mergeGeometries([...groups.kayu, ...groups.layar].map(plain))
occlude([...groups.kayu, ...groups.meja], new MeshBVH(mergeGeometries([...groups.kayu, ...groups.meja].map(plain))), 0.28)
occlude(groups.layar, new MeshBVH(solid), 0.72)

const materials = { kayu: { name: 'kayu', roughness: 0.78, texture: await wood() }, layar: { name: 'layar', roughness: 0.95, doubleSided: true, texture: await canvas() }, tali: { name: 'tali', roughness: 1 } }
const parts: Part[] = (Object.keys(groups) as (keyof typeof groups)[]).map((name) => {
  const g = mergeGeometries(groups[name])
  const a = g.attributes
  const array = (k: string) => a[k]?.array as Float32Array
  return {
    name,
    mesh: { position: array('position'), normal: array('normal'), color: array('color'), uv: name === 'tali' ? undefined : array('uv'), uv1: array('uv1'), index: Uint32Array.from(g.index!.array) },
    material: name === 'layar' ? materials.layar : name === 'tali' ? materials.tali : materials.kayu,
  }
})
console.log(await writeGlb('public/aset/pinisi.glb', parts, 14), Object.fromEntries(parts.map((p) => [p.name, p.mesh.index.length / 3])))

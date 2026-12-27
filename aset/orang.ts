// Tiga tokoh ilustrasi tiga dimensi: pembaca peta, fotografer, dan satu yang bergaya. Bukan potret siapa pun.
// Tubuh disusun dari bentuk halus (fungsi jarak), lalu dijadikan jala. Jalankan: npm run aset:orang
import { MeshoptSimplifier } from 'meshoptimizer'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshBVH } from 'three-mesh-bvh'
import { writeGlb } from '../geo/glb.ts'
import { linear } from '../geo/medan.ts'
import { occlude } from './bayang.ts'

// Meter. +Y atas, +Z arah hadap, jadi tangan kanan tokoh ada di −X.
type V = [number, number, number]
type Shape = { d: (x: number, y: number, z: number) => number; min: V; max: V }
type Part = { color: string; shapes: Shape[]; blend?: number; cell?: number; cut?: (x: number, y: number, z: number) => number; fold?: number }

const { min, max, hypot, sin, abs } = Math
const around = (points: V[], r: number) => ({ min: [0, 1, 2].map((k) => min(...points.map((p) => p[k])) - r) as V, max: [0, 1, 2].map((k) => max(...points.map((p) => p[k])) + r) as V })
/** Kapsul dengan jari-jari yang berubah dari a ke b. */
const limb = (a: V, b: V, ra: number, rb = ra): Shape => {
  const e = b.map((v, k) => v - a[k])
  const l = e[0] ** 2 + e[1] ** 2 + e[2] ** 2 || 1e-9
  return { ...around([a, b], max(ra, rb)), d: (x, y, z) => { const [px, py, pz] = [x - a[0], y - a[1], z - a[2]]; const t = max(0, min(1, (px * e[0] + py * e[1] + pz * e[2]) / l)); return hypot(px - e[0] * t, py - e[1] * t, pz - e[2] * t) - ra - (rb - ra) * t } }
}
const ball = (c: V, r: V): Shape => ({ min: c.map((v, k) => v - r[k]) as V, max: c.map((v, k) => v + r[k]) as V, d: (x, y, z) => { const q = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]]; const k0 = hypot(...q); const k1 = hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]); return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1 } })
const block = (c: V, h: V, r: number, turn = 0): Shape => ({ ...around([c], hypot(...h) + r), d: (x, y, z) => { const [dx, dz] = [x - c[0], z - c[2]]; const q = [abs(dx * Math.cos(turn) - dz * sin(turn)) - h[0], abs(y - c[1]) - h[1], abs(dx * sin(turn) + dz * Math.cos(turn)) - h[2]]; return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - r } })
const flat = (s: Shape, k: number): Shape => ({ min: [s.min[0], s.min[1], s.min[2] * k], max: [s.max[0], s.max[1], s.max[2] * k], d: (x, y, z) => s.d(x, y, z / k) * k })
const grow = (s: Shape, r: number): Shape => ({ min: s.min.map((v) => v - r) as V, max: s.max.map((v) => v + r) as V, d: (x, y, z) => s.d(x, y, z) - r })
const union = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - (h * h * k) / 4 }

/** Jala permukaan nol: satu titik per sel yang dilewati, diletakkan di rata-rata potongannya. */
function mesh({ color, shapes, blend = 0.02, cell = 0.011, cut, fold = 0 }: Part) {
  const f = (x: number, y: number, z: number) => {
    let d = 9
    for (const s of shapes) d = d === 9 ? s.d(x, y, z) : union(d, s.d(x, y, z), blend)
    if (fold) d += fold * (sin(y * 46 + x * 19 + sin(z * 24) * 1.6) * 0.6 + sin(y * 21 - x * 37 + z * 13) * 0.6)
    return cut ? max(d, cut(x, y, z)) : d
  }
  const lo = [0, 1, 2].map((k) => min(...shapes.map((s) => s.min[k])) - cell * 2.5)
  const n = [0, 1, 2].map((k) => Math.ceil((max(...shapes.map((s) => s.max[k])) + cell * 2.5 - lo[k]) / cell))
  const [nx, ny, nz] = n.map((v) => v + 1)
  const value = new Float32Array(nx * ny * nz)
  const id = (i: number, j: number, k: number) => (k * ny + j) * nx + i
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) value[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell)
  const vertex = new Int32Array(value.length).fill(-1)
  const position: number[] = []
  const corners = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, c >> 2])
  const edges = corners.flatMap((a, i) => corners.slice(i + 1).filter((b) => abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) === 1).map((b) => [a, b]))
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const at = (c: number[]) => value[id(i + c[0], j + c[1], k + c[2])]
    const cuts = edges.filter(([a, b]) => at(a) < 0 !== at(b) < 0)
    if (!cuts.length) continue
    vertex[id(i, j, k)] = position.length / 3
    const sum = [0, 0, 0]
    for (const [a, b] of cuts) { const t = at(a) / (at(a) - at(b)); for (let q = 0; q < 3; q++) sum[q] += a[q] + (b[q] - a[q]) * t }
    position.push(...[i, j, k].map((v, q) => lo[q] + (v + sum[q] / cuts.length) * cell))
  }
  const index: number[] = []
  const quad = (a: number, b: number, c: number, d: number, turn: boolean) => index.push(...(turn ? [a, c, b, a, d, c] : [a, b, c, a, c, d]))
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = value[id(i, j, k)] < 0
    const v = (a: number, b: number, c: number) => vertex[id(i - a, j - b, k - c)]
    if (inside !== value[id(i + 1, j, k)] < 0) quad(v(0, 1, 1), v(0, 0, 1), v(0, 0, 0), v(0, 1, 0), !inside)
    if (inside !== value[id(i, j + 1, k)] < 0) quad(v(1, 0, 1), v(1, 0, 0), v(0, 0, 0), v(0, 0, 1), !inside)
    if (inside !== value[id(i, j, k + 1)] < 0) quad(v(1, 1, 0), v(0, 1, 0), v(0, 0, 0), v(1, 0, 0), !inside)
  }
  const [kept] = MeshoptSimplifier.simplify(Uint32Array.from(index), Float32Array.from(position), 3, 0, cell * 0.16, ['ErrorAbsolute'])
  const remap = new Map<number, number>()
  const p: number[] = []
  const out = [...kept].map((v) => { if (!remap.has(v)) { remap.set(v, remap.size); p.push(...position.slice(v * 3, v * 3 + 3)) } return remap.get(v)! })
  const e = cell * 0.5
  const normal = p.flatMap((_, q) => { if (q % 3) return []; const [x, y, z] = p.slice(q, q + 3); const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]; const l = hypot(...g) || 1; return g.map((v) => v / l) })
  const tone = linear(color)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(p.map((_, i) => tone[i % 3]), 3))
  g.setIndex(out)
  return g
}

type Arm = { elbow: V; wrist: V; fingers: V[]; thumb: V }
type Look = { left: Arm; right: Arm; feet: [V, V]; knees: [V, V]; skin: string; shirt: string; vest: string; trousers: string; hat: 'rimba' | 'topi' | 'rambut'; hatColor: string; short?: boolean; smile?: boolean; extra?: Part[] }

/** Garis mulut di permukaan wajah. */
const LIPS: V[] = [[-0.027, 1.558, 0.086], [-0.014, 1.5495, 0.094], [0, 1.5465, 0.0965], [0.014, 1.5495, 0.094], [0.027, 1.558, 0.086]]

function body({ left, right, feet, knees, skin, shirt, vest, trousers, hat, hatColor, short, smile, extra = [] }: Look): Part[] {
  const torso = [flat(limb([0, 0.98, 0], [0, 1.31, 0], 0.136, 0.168), 0.66), flat(limb([-0.125, 1.375, -0.01], [0.125, 1.375, -0.01], 0.07), 0.95)]
  const shoulder = (s: number): V => [s * 0.185, 1.385, -0.01]
  const arms = [[right, -1], [left, 1]] as const
  const mid = (a: V, b: V, t: number) => a.map((v, k) => v + (b[k] - v) * t) as V
  const [skinDark, hair, shoe, sole] = ['#7a4a30', '#1c1512', '#e9e4d8', '#3a3f42']
  return [
    { color: trousers, blend: 0.05, fold: 0.0028, shapes: [flat(limb([0, 0.93, 0], [0, 1.0, 0], 0.15, 0.142), 0.72), ...feet.flatMap((f, i) => { const hip: V = [(i ? 1 : -1) * 0.082, 0.9, 0]; return [limb(hip, knees[i], 0.094, 0.069), limb(knees[i], [f[0], f[1] + 0.12, f[2]], 0.069, 0.058)] })] },
    ...feet.map((f): Part => ({ color: shoe, blend: 0.03, cell: 0.009, shapes: [ball([f[0], f[1] + 0.055, f[2] - 0.02], [0.047, 0.055, 0.065]), ball([f[0], f[1] + 0.045, f[2] + 0.07], [0.047, 0.042, 0.095])], cut: (_, y) => f[1] + 0.012 - y })),
    ...feet.map((f): Part => ({ color: sole, blend: 0.03, cell: 0.009, cut: (_, y) => max(f[1] - y, y - f[1] - 0.022), shapes: [ball([f[0], f[1] + 0.02, f[2] - 0.025], [0.05, 0.05, 0.066]), ball([f[0], f[1] + 0.02, f[2] + 0.07], [0.05, 0.05, 0.099])] })),
    { color: shirt, blend: 0.045, fold: 0.0034, shapes: [...torso, ...arms.flatMap(([a, s]) => [limb(shoulder(s), short ? mid(shoulder(s), a.elbow, 0.62) : a.elbow, 0.064, 0.052), ...(short ? [] : [limb(a.elbow, mid(a.elbow, a.wrist, 0.86), 0.05, 0.04)])])] },
    { color: vest, blend: 0.04, shapes: torso.map((s) => grow(s, 0.021)), cut: (x, y, z) => max(0.955 - y, z > 0 ? 0.022 + max(0, y - 1.2) * 0.32 - abs(x) : y - 1.47, abs(x) - 0.15 - max(0, 1.32 - y) * 0.16) },
    { color: '#eef0e6', blend: 0.04, shapes: torso.map((s) => grow(s, 0.025)), cut: (x, y, z) => max(abs(y - 1.1) - 0.017, z > 0 ? 0.024 - abs(x) : -1) },
    { color: vest, cell: 0.009, shapes: [-1, 1].map((s) => block([s * 0.088, 1.015, 0.112], [0.036, 0.032, 0.008], 0.01)) },
    { color: skin, blend: 0.03, cell: 0.008, shapes: [limb([0, 1.38, -0.005], [0, 1.5, 0.005], 0.052, 0.049), ball([0, 1.605, 0.012], [0.077, 0.104, 0.09]), ball([0, 1.545, 0.032], [0.052, 0.045, 0.056]), ball([0, 1.592, 0.104], [0.012, 0.019, 0.016]), ...[-1, 1].map((s) => ball([s * 0.078, 1.592, 0.002], [0.012, 0.027, 0.018]))] },
    ...arms.map(([a, s]): Part => ({ color: skin, blend: 0.014, cell: 0.0065, shapes: [limb(short ? mid(shoulder(s), a.elbow, 0.5) : mid(a.elbow, a.wrist, 0.7), short ? a.elbow : a.wrist, short ? 0.043 : 0.034, short ? 0.036 : 0.027), limb(short ? a.elbow : mid(a.elbow, a.wrist, 0.8), a.wrist, short ? 0.036 : 0.03, 0.026), limb(a.wrist, mid(a.wrist, a.fingers[1], 0.5), 0.029, 0.033), ...a.fingers.map((tip) => limb(mid(a.wrist, tip, 0.42), tip, 0.0135, 0.0095)), limb(a.wrist, a.thumb, 0.017, 0.011)] })),
    // Wajah ringkas: alis, mata dan senyum.
    { color: hair, cell: 0.0045, blend: 0.004, shapes: [-1, 1].flatMap((s) => [ball([s * 0.03, 1.607, 0.093], [0.0095, 0.0115, 0.008]), limb([s * 0.018, 1.632, 0.099], [s * 0.044, 1.633, 0.086], 0.0045)]) },
    { color: smile ? '#fbf6ec' : skinDark, cell: 0.004, blend: 0.006, shapes: LIPS.slice(1).map((p, i) => limb(LIPS[i], p, smile ? 0.0075 : 0.005)) },
    { color: hair, blend: 0.03, cell: 0.008, fold: 0.0025, shapes: [ball([0, 1.632, -0.012], [0.09, 0.097, 0.098]), ...(hat === 'rambut' ? [ball([0.02, 1.712, 0.04], [0.07, 0.035, 0.06]), ball([-0.035, 1.705, 0.03], [0.05, 0.035, 0.06])] : [])], cut: (x, y, z) => max(1.545 - y, z * 0.9 - (y - 1.615) * 0.9 - 0.045 + abs(x) * 0.15) },
    ...(hat === 'rimba' ? [{ color: hatColor, blend: 0.03, cell: 0.009, shapes: [limb([0, 1.665, -0.004], [0, 1.72, -0.004], 0.101, 0.088)], cut: (_: number, y: number) => 1.65 - y }, { color: hatColor, cell: 0.008, shapes: [flatDisc([0, 1.652, 0], 0.175)] }] : []),
    ...(hat === 'topi' ? [{ color: hatColor, blend: 0.03, cell: 0.009, shapes: [ball([0, 1.655, -0.006], [0.099, 0.094, 0.107])], cut: (_: number, y: number) => 1.645 - y }, { color: hatColor, cell: 0.008, shapes: [flatDisc([0, 1.652, 0.09], 0.082)], cut: (_: number, _y: number, z: number) => 0.05 - z }] : []),
    ...extra,
  ]
}
/** Pinggiran topi: cakram tipis yang turun sedikit di tepi. */
const flatDisc = (c: V, r: number): Shape => ({ min: [c[0] - r, c[1] - 0.05, c[2] - r], max: [c[0] + r, c[1] + 0.02, c[2] + r], d: (x, y, z) => { const q = hypot(x - c[0], z - c[2]); return hypot(max(q - r + 0.006, 0), y - c[1] + 0.022 * (q / r) ** 2) - 0.007 } })

const stand = (w: number): Pick<Look, 'feet' | 'knees'> => ({ feet: [[-w, 0, 0], [w, 0, 0.03]], knees: [[-w * 0.95, 0.49, 0.015], [w * 0.95, 0.49, 0.04]] })
const palm = (w: V, d: V, side: V): Pick<Arm, 'fingers' | 'thumb'> => ({ fingers: [-1.5, -0.5, 0.5, 1.5].map((s) => w.map((v, k) => v + d[k] * (0.165 - abs(s) * 0.008) + side[k] * s * 0.018) as V), thumb: w.map((v, k) => v + d[k] * 0.085 - side[k] * 0.05) as V })
const fist = (w: V, d: V, side: V): Pick<Arm, 'fingers' | 'thumb'> => ({ fingers: [-1.5, -0.5, 0.5, 1.5].map((s) => w.map((v, k) => v + d[k] * 0.085 + side[k] * s * 0.018) as V), thumb: w.map((v, k) => v + d[k] * 0.07 - side[k] * 0.035) as V })

const PAPER = 1.17
const people: Record<string, Look> = {
  peta: {
    ...stand(0.118), skin: '#96603f', shirt: '#e6dcc6', vest: '#0b6f7b', trousers: '#3c4a3d', hat: 'rimba', hatColor: '#cf9a3c',
    left: { elbow: [0.27, 1.13, 0.06], wrist: [0.27, 1.17, 0.29], ...fist([0.27, 1.17, 0.29], [-0.3, 0.1, 0.9], [0, 1, 0]) },
    right: { elbow: [-0.27, 1.13, 0.06], wrist: [-0.27, 1.17, 0.29], ...fist([-0.27, 1.17, 0.29], [0.3, 0.1, 0.9], [0, 1, 0]) },
    extra: ([['#f2ead2', -0.2], ['#9fc4a4', -0.067], ['#6fb0b4', 0.067], ['#f2ead2', 0.2]] as const).map(([color, x], i) => ({ color, cell: 0.008, shapes: [block([x, PAPER + 0.02, 0.375], [0.062, 0.17, 0.0015], 0.005, i % 2 ? 0.2 : -0.2)] })),
  },
  kamera: {
    ...stand(0.115), skin: '#835036', shirt: '#dfe3dc', vest: '#0b6f7b', trousers: '#5a4a39', hat: 'topi', hatColor: '#d5dccf',
    left: { elbow: [0.25, 1.24, 0.17], wrist: [0.07, 1.485, 0.24], ...fist([0.07, 1.485, 0.24], [-0.4, 0.75, 0.2], [0, 0.1, 1]) },
    right: { elbow: [-0.29, 1.3, 0.14], wrist: [-0.11, 1.52, 0.18], ...fist([-0.11, 1.52, 0.18], [0.35, 0.8, 0.15], [0, 0, 1]) },
    extra: [{ color: '#20272b', cell: 0.007, shapes: [block([0, 1.6, 0.17], [0.062, 0.038, 0.026], 0.008), block([0, 1.648, 0.165], [0.02, 0.012, 0.02], 0.006)] }, { color: '#30393e', cell: 0.007, shapes: [limb([0, 1.597, 0.2], [0, 1.597, 0.29], 0.036, 0.039)] }, { color: '#79a9b4', cell: 0.007, shapes: [ball([0, 1.597, 0.322], [0.029, 0.029, 0.012])] }],
  },
  // Satu tangan di pinggang, tangan lain mengangkat dua jari, satu kaki menyilang santai.
  gaya: {
    feet: [[-0.075, 0, 0], [0.16, 0, 0.1]], knees: [[-0.085, 0.49, 0.02], [0.155, 0.5, 0.09]], short: true, smile: true,
    skin: '#9a6442', shirt: '#f2efe4', vest: '#16405c', trousers: '#3f4650', hat: 'rambut', hatColor: '#000000',
    left: { elbow: [0.4, 1.2, -0.03], wrist: [0.2, 1.055, 0.075], ...palm([0.2, 1.055, 0.075], [-0.62, -0.45, 0.4], [0.3, 0.2, 0.75]) },
    right: { elbow: [-0.36, 1.22, 0.1], wrist: [-0.31, 1.475, 0.17], fingers: [[-0.355, 1.655, 0.185], [-0.275, 1.655, 0.19], [-0.29, 1.55, 0.215], [-0.27, 1.54, 0.21]], thumb: [-0.315, 1.535, 0.225] },
    extra: [
      { color: '#15191c', cell: 0.0055, blend: 0.006, shapes: [-1, 1].map((s) => block([s * 0.033, 1.607, 0.1], [0.018, 0.011, 0.002], 0.006, s * 0.28)).concat(limb([-0.02, 1.612, 0.106], [0.02, 1.612, 0.106], 0.004), ...[-1, 1].map((s) => limb([s * 0.056, 1.612, 0.092], [s * 0.082, 1.612, 0.0], 0.004))) },
      { color: '#e2ab3c', cell: 0.007, blend: 0.02, shapes: [flat(limb([-0.05, 1.425, 0.02], [0.05, 1.425, 0.02], 0.055), 1.25), ball([0.02, 1.385, 0.098], [0.028, 0.045, 0.018])] },
    ],
  },
}

await MeshoptSimplifier.ready
const parts = Object.entries(people).map(([name, look]) => {
  const all = body(look).map(mesh)
  const g = mergeGeometries(all)
  occlude([g], new MeshBVH(g.clone()), 0.42, 0.22, 0.006)
  const a = g.attributes
  return { name, mesh: { position: a.position.array as Float32Array, normal: a.normal.array as Float32Array, color: a.color.array as Float32Array, index: Uint32Array.from(g.index!.array) }, material: { name: 'orang', roughness: 0.82 } }
})
console.log(await writeGlb('public/aset/orang.glb', parts, 14), Object.fromEntries(parts.map((p) => [p.name, p.mesh.index.length / 3])))

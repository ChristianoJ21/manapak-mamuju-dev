// Bentuk satuan untuk rumah dan vegetasi. Ilustratif: belum ada pustaka rumah atau foto dari survei.
import type { Mesh } from './glb.ts'

type V = [number, number, number]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** Kumpulan bidang datar: tiap segi empat atau segitiga punya normalnya sendiri. */
function faces(list: V[][], shade: (p: V) => number = () => 1): Mesh {
  const m = { position: [] as number[], normal: [] as number[], color: [] as number[], index: [] as number[] }
  for (const face of list) {
    const n = unit(cross(minus(face[1], face[0]), minus(face[2], face[0])))
    const base = m.position.length / 3
    for (const p of face) {
      const s = shade(p)
      m.position.push(...p)
      m.normal.push(...n)
      m.color.push(s, s, s)
    }
    for (let i = 2; i < face.length; i++) m.index.push(base, base + i - 1, base + i)
  }
  return m
}

const E = 0.6 // tinggi dinding terhadap bubungan
export const walls = faces(
  [
    [[-0.5, -0.8, 0.5], [0.5, -0.8, 0.5], [0.5, E, 0.5], [-0.5, E, 0.5]],
    [[0.5, -0.8, -0.5], [-0.5, -0.8, -0.5], [-0.5, E, -0.5], [0.5, E, -0.5]],
    [[0.5, -0.8, 0.5], [0.5, -0.8, -0.5], [0.5, E, -0.5], [0.5, 1, 0], [0.5, E, 0.5]],
    [[-0.5, -0.8, -0.5], [-0.5, -0.8, 0.5], [-0.5, E, 0.5], [-0.5, 1, 0], [-0.5, E, -0.5]],
  ],
  (p) => (p[1] < 0 ? 0.55 : 1),
)
const o = 0.57 // tepi atap menjorok
const low = 1.04 - (1.04 - E) * (o / 0.5)
export const roof = faces([
  [[-o, low, o], [o, low, o], [o, 1.04, 0], [-o, 1.04, 0]],
  [[o, low, -o], [-o, low, -o], [-o, 1.04, 0], [o, 1.04, 0]],
])

/** Tajuk bulat rendah: cincin yang diputar, gelap di bawah dan terang di atas. */
function crown(rings: [r: number, y: number, shade: number][], sides: number, wobble = 0.12): Mesh {
  const m = { position: [] as number[], normal: [] as number[], color: [] as number[], index: [] as number[] }
  rings.forEach(([r, y, shade], ring) => {
    for (let i = 0; i < sides; i++) {
      const a = ((i + (ring % 2) / 2) / sides) * Math.PI * 2
      const k = 1 + wobble * Math.sin(i * 2.4 + ring * 1.7)
      const p: V = [Math.cos(a) * r * k, y, Math.sin(a) * r * k]
      m.position.push(...p)
      m.normal.push(...unit([p[0], (y - 0.55) * 1.2 + 0.25, p[2]]))
      m.color.push(shade, shade, shade)
    }
  })
  const top = m.position.length / 3
  m.position.push(0, 1, 0)
  m.normal.push(0, 1, 0)
  m.color.push(1.15, 1.15, 1.15)
  for (let ring = 0; ring < rings.length - 1; ring++)
    for (let i = 0; i < sides; i++) {
      const a = ring * sides + i
      const b = ring * sides + ((i + 1) % sides)
      const [c, d] = [a + sides, b + sides]
      m.index.push(a, c, b, b, c, d)
    }
  const last = (rings.length - 1) * sides
  for (let i = 0; i < sides; i++) m.index.push(last + i, top, last + ((i + 1) % sides))
  return m
}
export const broadleaf = crown([[0.16, 0.12, 0.4], [0.5, 0.42, 0.62], [0.44, 0.78, 0.95]], 6)

/** Kelapa: batang agak miring dan delapan pelepah yang melengkung turun. */
export const palm: Mesh = (() => {
  const list: V[][] = []
  const lean = (y: number): V => [0.1 * y * y, y * 0.84, 0]
  const at = (y: number, i: number): V => {
    const c = lean(y)
    const a = (i / 3) * Math.PI * 2
    const r = 0.022 - 0.008 * y
    return [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r]
  }
  for (const [y0, y1] of [[0, 0.5], [0.5, 1]]) for (let i = 0; i < 3; i++) list.push([at(y0, i), at(y1, i), at(y1, i + 1), at(y0, i + 1)])
  const trunk = list.length
  const head = lean(1)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2
    const rise = i % 2 ? 0.1 : 0.02
    const along = (r: number, y: number, side: number): V => [head[0] + Math.cos(a) * r - Math.sin(a) * side, head[1] + y, head[2] + Math.sin(a) * r + Math.cos(a) * side]
    const [p, q, r] = [along(0, 0, 0), along(0.2, rise + 0.06, 0.065), along(0.2, rise + 0.06, -0.065)]
    const tip = along(0.4, rise - 0.14, 0)
    list.push([p, q, r], [r, q, tip])
  }
  const m = faces(list) as { position: number[]; normal: number[]; color: number[]; index: number[] }
  // Pelepah diterangi seperti tajuk, batang cokelat kusam.
  const vertices = m.position.length / 3
  for (let v = 0; v < vertices; v++) {
    const isTrunk = v < trunk * 4
    const c: V = isTrunk ? [1.5, 1.05, 0.95] : [1, 1, 0.9]
    m.color.splice(v * 3, 3, ...c)
    if (!isTrunk) m.normal.splice(v * 3, 3, ...unit([m.normal[v * 3] * 0.3, 1, m.normal[v * 3 + 2] * 0.3]))
  }
  return m
})()

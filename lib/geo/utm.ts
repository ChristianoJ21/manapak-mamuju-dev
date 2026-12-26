// WGS84 ↔ UTM 50S (EPSG:32750), deret Krüger orde 3. Dunia Three.js: X = E−E0, Y = H−H0, Z = N0−N, satuan meter.
const f = 1 / 298.257223563
const n = f / (2 - f)
const A = (6378137 / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64)
const K = 0.9996 * A
const LON0 = (117 * Math.PI) / 180
const FALSE_E = 500000
const FALSE_N = 10000000
const alpha = [n / 2 - (2 / 3) * n ** 2 + (5 / 16) * n ** 3, (13 / 48) * n ** 2 - (3 / 5) * n ** 3, (61 / 240) * n ** 3]
const beta = [n / 2 - (2 / 3) * n ** 2 + (37 / 96) * n ** 3, n ** 2 / 48 + n ** 3 / 15, (17 / 480) * n ** 3]
const delta = [2 * n - (2 / 3) * n ** 2 - 2 * n ** 3, (7 / 3) * n ** 2 - (8 / 5) * n ** 3, (56 / 15) * n ** 3]

export type Origin = { E0: number; N0: number; H0: number }

export function toUtm(lon: number, lat: number): [E: number, N: number] {
  const phi = (lat * Math.PI) / 180
  const lam = (lon * Math.PI) / 180 - LON0
  const c = (2 * Math.sqrt(n)) / (1 + n)
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - c * Math.atanh(c * Math.sin(phi)))
  const xi = Math.atan2(t, Math.cos(lam))
  const eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t))
  let E = eta
  let N = xi
  alpha.forEach((a, i) => {
    const j = 2 * (i + 1)
    E += a * Math.cos(j * xi) * Math.sinh(j * eta)
    N += a * Math.sin(j * xi) * Math.cosh(j * eta)
  })
  return [FALSE_E + K * E, FALSE_N + K * N]
}

export function fromUtm(E: number, N: number): [lon: number, lat: number] {
  const xi = (N - FALSE_N) / K
  const eta = (E - FALSE_E) / K
  let x = xi
  let e = eta
  beta.forEach((b, i) => {
    const j = 2 * (i + 1)
    x -= b * Math.sin(j * xi) * Math.cosh(j * eta)
    e -= b * Math.cos(j * xi) * Math.sinh(j * eta)
  })
  const chi = Math.asin(Math.sin(x) / Math.cosh(e))
  const phi = delta.reduce((sum, d, i) => sum + d * Math.sin(2 * (i + 1) * chi), chi)
  return [((LON0 + Math.atan2(Math.sinh(e), Math.cos(x))) * 180) / Math.PI, (phi * 180) / Math.PI]
}

export function toWorld([lon, lat, h = 0]: [number, number, number?], o: Origin): [x: number, y: number, z: number] {
  const [E, N] = toUtm(lon, lat)
  return [E - o.E0, h - o.H0, o.N0 - N]
}

export function fromWorld([x, y, z]: [number, number, number], o: Origin): [lon: number, lat: number, h: number] {
  return [...fromUtm(x + o.E0, o.N0 - z), y + o.H0]
}

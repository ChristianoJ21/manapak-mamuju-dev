import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { expect, test } from '@playwright/test'
import { MeshoptDecoder } from 'meshoptimizer'
import { readFileSync } from 'node:fs'
import { ground } from '../../geo/medan.ts'
import { ORIGIN } from '../../geo/konfigurasi.ts'
import { coastDistance, isLand } from '../../geo/sumber.ts'
import { checkManifest } from '../../lib/geo/manifestCheck.ts'
import { fromUtm, fromWorld, toUtm, toWorld } from '../../lib/geo/utm.ts'

const manifest = JSON.parse(readFileSync('public/geo/manifest.json', 'utf8'))

test('GIS02 titik asal ke [0,0,0], timur ke +X, utara ke −Z', () => {
  const at = (dE: number, dN: number, h = 0) => toWorld([...fromUtm(ORIGIN.E0 + dE, ORIGIN.N0 + dN), h], ORIGIN)
  const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 3))
  near(at(0, 0), [0, 0, 0])
  near(at(10, 0), [10, 0, 0])
  near(at(0, 10), [0, 0, -10])
  near(at(0, 0, 25), [0, 25, 0])
  expect(manifest.koordinat.asal).toEqual(ORIGIN)
  expect(manifest.koordinat.skalaTinggi).toBe(1)
})

test('GIS03 proyeksi cocok dengan proj4 dan uji balik di bawah 0,1 m', () => {
  // Nilai acuan dihitung dengan proj4js, bukan dengan kode situs ini.
  const reference: [[number, number], [number, number]][] = [
    [[118.786325, -2.6782517], [698589.826, 9703825.861]],
    [[118.8022, -2.653], [700359.354, 9706615.793]],
    [[117, 0], [500000, 10000000]],
    [[118.865, -2.745], [707327.966, 9696431.051]],
  ]
  for (const [lonLat, utm] of reference) {
    const got = toUtm(...lonLat)
    expect(Math.hypot(got[0] - utm[0], got[1] - utm[1])).toBeLessThan(0.01)
    const back = toUtm(...(fromWorld(toWorld([...lonLat, 12], ORIGIN), ORIGIN).slice(0, 2) as [number, number]))
    expect(Math.hypot(back[0] - utm[0], back[1] - utm[1])).toBeLessThan(0.1)
  }
})

test('GIS03 muka air bertemu garis pantai', () => {
  let checked = 0
  for (let x = -2000; x < 1500; x += 37)
    for (let z = -3000; z < 3000; z += 53) {
      if (Math.abs(coastDistance(x, z)) > 60) continue
      expect(ground(x, z) > 0).toBe(isLand(x, z))
      checked++
    }
  expect(checked).toBeGreaterThan(100)
})

test('GIS04 sambungan petak bertemu di semua tingkat detail', async () => {
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const seam = async (file: string) => {
    const node = (await io.read(`public/geo/${file}.glb`)).getRoot().listNodes().find((n) => n.getMesh())!
    const position = node.getMesh()!.listPrimitives()[0].getAttribute('POSITION')!
    const [m, out] = [node.getWorldMatrix(), new Map<number, number>()]
    for (let i = 0; i < position.getCount(); i++) {
      const p = position.getElement(i, [0, 0, 0])
      const [x, y, z] = [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r])
      // Titik di bawah permukaan laut tidak terlihat, jadi tidak ikut dinilai.
      if (Math.abs(z) < 0.6 && y > -1) out.set(Math.round(x / 15), y)
    }
    return out
  }
  const [a, ...others] = await Promise.all(['tapandullu-medan-0', 'tapandullu-medan-1', 'sumare-medan-0', 'sumare-medan-1'].map(seam))
  expect(a.size).toBeGreaterThan(400)
  for (const b of others) for (const [x, y] of a) expect(Math.abs((b.get(x) ?? Infinity) - y)).toBeLessThan(0.6)
})

test('GIS01, GIS05, GIS06 manifest lengkap, presisi dan batas masih ditahan', () => {
  expect(checkManifest(manifest, 'public')).toEqual([])
  expect(checkManifest({ ...manifest, lapisan: manifest.lapisan.map((l: any, i: number) => (i ? l : { ...l, asal: [{ ...l.asal[0], lisensi: '' }] })) }, 'public')).toHaveLength(1)
  for (const desa of Object.values<any>(manifest.desa)) {
    expect(desa.presisi).toBe(desa.titikKendali.length >= 3)
    expect(desa.batas).toBeNull()
  }
})

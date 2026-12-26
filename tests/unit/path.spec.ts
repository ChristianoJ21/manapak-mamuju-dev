import { expect, test } from '@playwright/test'
import { ground } from '../../geo/medan.ts'
import { coastDistance } from '../../geo/sumber.ts'
import { CHAPTERS, chapterAt, progressToScroll, scrollToProgress } from '../../lib/story/chapters.ts'
import { cameraPose, LAYERS, onShip, ships, splitPose, sunAt, SHIP_CUT } from '../../lib/story/path.ts'

const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)
const tops = [0, 1500, 3100, 4700, 6600, 8500, 13000, 15200, 16600]

test('gulir dan kemajuan saling membalik di semua bab', () => {
  for (const y of [0, 10, 1499, 1500, 7000, 12999, 16600, 17500, 18000]) expect(progressToScroll(scrollToProgress(y, tops, 18000), tops, 18000)).toBeCloseTo(y, 3)
  tops.forEach((t, i) => {
    expect(scrollToProgress(t, tops, 18000)).toBeCloseTo(CHAPTERS[i].from, 9)
    expect(chapterAt(CHAPTERS[i].from)).toBe(i)
    expect(chapterAt(scrollToProgress(t - 0.8, tops, 18000)), 'gulir dibulatkan peramban').toBe(i)
  })
})

test('AT07: kapal tidak pernah melintasi darat, termasuk saat digambar lebih besar', () => {
  for (const p of steps(1500))
    for (const s of ships(p))
      for (const bow of [-13, 0, 13]) {
        const [x, , z] = onShip(s, [bow * s.scale, 0, 0])
        expect(coastDistance(x, z), `p=${p}`).toBeLessThan(-40)
      }
})

test('AT07: kamera selalu di atas medan dan laut, pada layar lebar, potret dan ponsel mendatar', () => {
  for (const [aspect, wide] of [[1.6, true], [1.2, true], [1, false], [0.46, false], [2.2, false]] as const)
    for (const p of steps(1500)) {
      const { position: [x, y, z] } = cameraPose(p, aspect, wide)
      const floor = Math.max(0, x > -6400 && x < 7700 && z > -6500 && z < 8600 ? ground(x, z) : 0)
      expect(y - floor, `p=${p} rasio=${aspect}`).toBeGreaterThan(1.5)
    }
})

test('AT07: lintasan maju dan mundur identik dan tidak melompat saat kanvas terlihat', () => {
  const forward = steps(2000).map((p) => cameraPose(p, 1.6))
  const backward = steps(2000).reverse().map((p) => cameraPose(p, 1.6)).reverse()
  expect(backward).toEqual(forward)
  const all = steps(20000)
  for (let i = 1; i < all.length; i++) {
    if (all[i - 1] < SHIP_CUT && all[i] >= SHIP_CUT) continue // tertutup bab Tim dan Dokumentasi
    const [a, b] = [cameraPose(all[i - 1], 1.6), cameraPose(all[i], 1.6)]
    const far = Math.hypot(...a.position.map((v, k) => v - a.target[k]))
    expect(Math.hypot(...a.position.map((v, k) => v - b.position[k])) / far, `p=${all[i]}`).toBeLessThan(0.05)
  }
})

test('bab 01 melihat kapal pertama 35–45° dari belakang kiri', () => {
  const [ship] = ships(0)
  const { position } = cameraPose(0, 1.6)
  const back = (Math.atan2(position[0] - ship.x, -(position[2] - ship.z)) * 180) / Math.PI
  const fromStern = (((back - (ship.heading + 180)) % 360) + 540) % 360 - 180
  expect(fromStern).toBeGreaterThan(35)
  expect(fromStern).toBeLessThan(45)
})

test('matahari bergerak dari timur ke barat dan rendah saat senja', () => {
  expect(sunAt(0)[0]).toBeGreaterThan(0.8)
  expect(sunAt(1)[0]).toBeLessThan(-0.8)
  expect(sunAt(1)[1]).toBeLessThan(0.05)
  expect(splitPose(0.62).position[1]).toBeGreaterThan(2)
  expect(Object.values(LAYERS).every(([a, b]) => a < b)).toBe(true)
})

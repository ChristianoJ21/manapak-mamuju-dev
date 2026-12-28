'use client'
// Membaca kemajuan tiap bingkai, lalu mengatur kamera, kapal, cahaya, zona dan label.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Village } from '@/lib/content/public.ts'
import { air, lamp, setAir } from '@/lib/scene/air.ts'
import { seaHeight, shipUniforms, type createSea } from '@/lib/scene/sea.ts'
import type { Quality, Stage } from '@/lib/scene/stage.ts'
import { clamp } from '@/lib/story/chapters.ts'
import { journey } from '@/lib/story/journey.ts'
import { cameraPose, LAYERS, NEAR_TERRAIN, ramp, SHIP_CUT, ships, splitAt, splitPose, WIDE, type Pose, type Vec3 } from '@/lib/story/path.ts'

type Props = { stage: Stage; sea: ReturnType<typeof createSea>; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; centres: Record<Village, Vec3>; quality: Quality; onSlow: () => void; onBusy: () => void }
const RAD = Math.PI / 180
const v = new THREE.Vector3()

export function SceneDirector({ stage, sea, sun, hemi, centres, quality, onSlow, onBusy }: Props) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const frames = useRef<number[]>([])
  const lastShadow = useRef(-1)
  const busy = useRef({ time: 0, count: 0, p: 0 })
  const wide = useMemo(() => matchMedia(WIDE), [])
  useEffect(() => {
    frames.current = []
  }, [quality])

  useFrame(({ gl, scene, size, viewport }, delta) => {
    // Median di bawah 24 bingkai per detik selama tiga detik berarti perangkat kewalahan (NFR02).
    const list = frames.current
    if (delta < 1) list.push(delta)
    if (list.reduce((a, b) => a + b, 0) > 3) {
      const median = list.sort((a, b) => a - b)[list.length >> 1]
      frames.current = []
      if (median > 1 / 24) onSlow()
    }

    const p = journey.p
    // Selama bergerak, rata-rata di bawah 50 bingkai per detik menurunkan ketajaman setingkat, bukan mematikan animasi.
    const b = busy.current
    if (p !== b.p && delta < 0.1) {
      b.time += delta
      if (++b.count === 40) {
        if (b.time / 40 > 1 / 50 && viewport.dpr > 1) onBusy()
        b.time = b.count = 0
      }
    }
    b.p = p
    air.uWaktu.value += Math.min(delta, 0.1)
    const time = air.uWaktu.value
    setAir(p)
    sun.color.copy(air.uCahaya.value)
    sun.intensity = lamp.sun
    hemi.color.copy(lamp.sky)
    hemi.groundColor.copy(lamp.ground)
    hemi.intensity = lamp.ambient
    scene.environmentIntensity = lamp.ambient ** 2 * 0.45

    ships(p).forEach((s, i) => {
      const o = stage.ships[i]
      if (!o) return
      const [sin, cos] = [Math.sin(s.heading * RAD), Math.cos(s.heading * RAD)]
      const at = (a: number, b: number) => seaHeight(s.x + a * sin + b * cos, s.z - a * cos + b * sin, time)
      const calm = 1 / s.scale
      o.position.set(s.x, ((at(8, 0) + at(-8, 0) + at(0, 0)) / 3) * 0.7 * calm, s.z)
      o.rotation.set(Math.atan((at(0, -3) - at(0, 3)) / 6) * 0.5 * calm, (90 - s.heading) * RAD, Math.atan((at(9, 0) - at(-9, 0)) / 18) * 0.7 * calm, 'YXZ')
      o.scale.setScalar(s.scale)
      shipUniforms.uKapal.value[i].set(s.x, s.z, sin, cos)
      shipUniforms.uJejak.value[i].set(s.wake, s.scale)
    })
    stage.ships[0]?.getObjectByName('meja')?.traverse((o) => void (o.visible = p >= SHIP_CUT))
    for (const c of stage.crew) {
      const star = c.name === 'gaya'
      c.visible = p < 0.22 || (star && p >= SHIP_CUT)
      if (!star) continue
      // Tokoh yang bergaya pindah ke pagar kiri untuk bab Mitra, dan selalu bergoyang kecil.
      const late = p >= SHIP_CUT
      late ? c.position.set(-0.45, 2.13, -2.45) : c.position.set(3.3, 2.27, -0.55)
      const facing = Math.atan2(camera.position.x - c.getWorldPosition(v).x, camera.position.z - v.z) - (c.parent?.rotation.y ?? 0)
      c.rotation.set(0, facing + 0.12 + Math.sin(time * 1.3) * 0.1, Math.sin(time * 2.6) * 0.025)
    }
    for (const [name, o] of stage.layers) {
      const [from, to] = LAYERS[name]
      const twin = name.includes('-medan-') ? stage.layers.has(name.replace(/\d$/, (d) => (d === '0' ? '1' : '0'))) : false
      // Tanpa kembarannya yang sudah dimuat, tingkat detail yang ada tetap dipakai.
      o.visible = name.includes('-medan-') ? p < SHIP_CUT && (!twin || (name.endsWith('0') ? p >= NEAR_TERRAIN : p < NEAR_TERRAIN)) : p >= from && p <= to
    }

    const { width, height } = size
    const draw = (pose: Pose, x: number, w: number) => {
      const [px, py, pz] = pose.position
      const reach = Math.hypot(px - pose.target[0], py - pose.target[1], pz - pose.target[2])
      camera.position.set(px, py, pz)
      camera.up.set(0, 1, 0)
      camera.lookAt(...pose.target)
      camera.fov = pose.fov
      camera.aspect = w / height
      camera.near = clamp(reach * 0.05, 0.05, 45)
      camera.far = 60000
      // setViewOffset juga menghitung ulang matriks proyeksi.
      camera.setViewOffset(w, height, -pose.shift[0] * w, -pose.shift[1] * height, w, height)
      camera.updateMatrixWorld()
      sea.follow(px, pz)

      if (sun.castShadow) {
        const radius = clamp(reach * 0.8, 24, 1500)
        const cam = sun.shadow.camera
        cam.left = cam.bottom = -radius
        cam.right = cam.top = radius
        cam.near = 1
        cam.far = radius * 6
        cam.updateProjectionMatrix()
        sun.shadow.normalBias = radius / 700
        sun.target.position.set(...pose.target)
        // Matahari rendah tetap memberi bayangan yang masuk akal.
        v.copy(air.uArah.value).setY(Math.max(air.uArah.value.y, 0.12)).normalize()
        sun.position.copy(sun.target.position).addScaledVector(v, radius * 3)
        sun.target.updateMatrixWorld()
        // Bayangan medan hanya dihitung saat kemajuan berubah; kapal bergerak terus.
        gl.shadowMap.needsUpdate = reach < 200 || Math.abs(lastShadow.current - p) > 1e-5 || w < width
        lastShadow.current = p
      } else {
        sun.position.copy(air.uArah.value).multiplyScalar(1000).add(sun.target.position)
      }
      gl.setViewport(x, 0, w, height)
      gl.setScissor(x, 0, w, height)
      gl.setScissorTest(w < width)
      gl.render(scene, camera)
    }

    const split = splitAt(p)
    const pose = cameraPose(p, split > 0 ? Math.max(0.5, (width * (1 - split)) / height) : width / height, wide.matches)
    if (split > 0.004) {
      const gap = 3
      const left = Math.round(width * split)
      const fit = (q: Pose, w: number): Pose => {
        const back = Math.max(1, 0.78 / (w / height)) // bidang sempit: mundur sampai seluruh kapal muat
        return { ...q, position: q.position.map((c, i) => q.target[i] + (c - q.target[i]) * back) as Vec3 }
      }
      draw(fit(splitPose(p), left), 0, Math.max(1, left - gap))
      draw(fit(pose, width - left), left + gap, width - left - gap)
    } else draw(pose, 0, width)

    for (const village of Object.keys(centres) as Village[]) {
      const mark = journey.marks[village]
      if (!mark) continue
      const shown = ramp(p, 0.214, 0.232) * (1 - ramp(p, 0.285, 0.315))
      v.set(...centres[village]).project(camera)
      mark.style.visibility = shown > 0.02 ? 'visible' : 'hidden'
      mark.style.opacity = String(shown)
      mark.style.transform = `translate(${(((v.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - v.y) / 2) * height).toFixed(1)}px)`
    }
  }, 1)
  return null
}

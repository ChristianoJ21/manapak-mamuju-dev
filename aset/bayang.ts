import * as THREE from 'three'
import type { MeshBVH } from 'three-mesh-bvh'
import { random } from '../geo/medan.ts'

/** Bayangan kontak: 40 sinar per titik, disimpan di warna titik supaya gratis saat dijalankan. */
export function occlude(list: THREE.BufferGeometry[], bvh: MeshBVH, floor: number, reach = 3.2, lift = 0.04) {
  const r = random(3)
  const rays = Array.from({ length: 40 }, () => { const [a, k] = [r() * Math.PI * 2, r()]; return new THREE.Vector3(Math.cos(a) * Math.sqrt(k), Math.sqrt(1 - k), Math.sin(a) * Math.sqrt(k)) })
  const [ray, q, up] = [new THREE.Ray(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
  for (const g of list) {
    const [p, n, c] = [g.attributes.position, g.attributes.normal, g.attributes.color]
    for (let i = 0; i < p.count; i++) {
      const normal = new THREE.Vector3().fromBufferAttribute(n, i)
      q.setFromUnitVectors(up, normal)
      ray.origin.fromBufferAttribute(p, i).addScaledVector(normal, lift)
      let hit = 0
      for (const d of rays) {
        ray.direction.copy(d).applyQuaternion(q)
        const h = bvh.raycastFirst(ray, THREE.DoubleSide)
        if (h && h.distance < reach) hit += 1 - h.distance / reach
      }
      const k = THREE.MathUtils.lerp(1, floor, Math.min(1, (hit / rays.length) * 1.5))
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
    }
  }
}

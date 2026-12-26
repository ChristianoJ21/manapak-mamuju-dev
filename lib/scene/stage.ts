// Bahan dan benda di panggung. Dibuat sekali, dibaca SceneDirector.
import * as THREE from 'three'
import { WORLD } from '../geo/world.ts'
import type { Vec3 } from '../story/path.ts'
import { air, haze } from './air.ts'

export type Quality = 'tinggi' | 'rendah'
export type Stage = {
  layers: Map<string, THREE.Object3D>
  ships: THREE.Object3D[]
  crew: THREE.Object3D[]
}

const lambert = (o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial(o)

/** Tajuk hutan dari dekat: permukaan medan diberi lekuk halus, tanpa mengubah bentuk bukitnya. */
const CANOPY = `vec2 lekuk = (texture2D(uDerau, vDunia.xz / 210.).xy - .5) * 1.1 + (texture2D(uDerau, vDunia.zx / 67.).xy - .5) * .8 * exp(-distance(vDunia, cameraPosition) / 3200.);
  normal = normalize(normal + (viewMatrix * vec4(lekuk.x, 0., lekuk.y, 0.)).xyz * smoothstep(3., 14., vDunia.y));`

export function createMaterials(landCover: THREE.Texture) {
  const span = (n: number) => n.toFixed(1)
  const ground = haze(lambert({ map: landCover }), {
    vertex: `vec2 petak = (modelMatrix * vec4(position, 1.)).xz;
      vMapUv = vec2((petak.x - ${span(WORLD.minX)}) / ${span(WORLD.maxX - WORLD.minX)}, 1. - (petak.y - ${span(WORLD.minZ)}) / ${span(WORLD.maxZ - WORLD.minZ)});`,
    fragment: `float jauh = distance(vDunia, cameraPosition);
      float kasar = texture2D(uDerau, vDunia.xz / 61.).z * .5 + texture2D(uDerau, vDunia.zx / 17.).w * .5;
      float luas = texture2D(uDerau, vDunia.xz / 640.).z;
      diffuseColor.rgb *= 1. + (kasar - .5) * .7 * exp(-jauh / 2600.) + (luas - .5) * .28;
      diffuseColor.rgb = mix(vec3(.80, .70, .50), diffuseColor.rgb, smoothstep(1.2, 3.4, vDunia.y + (kasar - .5) * 1.6));`,
    normal: CANOPY,
  })
  const far = haze(lambert({ color: '#5f8f6c' }), { fragment: 'diffuseColor.rgb *= .8 + .5 * texture2D(uDerau, vDunia.xz / 5200.).z;' })
  const plain = haze(lambert({ vertexColors: true }))
  const flat = haze(lambert())
  const thin = haze(lambert({ side: THREE.DoubleSide }))
  const leaf = haze(lambert({ side: THREE.DoubleSide }), { fragment: 'diffuseColor.rgb *= .84 + .34 * texture2D(uDerau, vDunia.xz / 90.).w;' })
  return { ground, far, plain, flat, thin, leaf } as const
}
export type Materials = ReturnType<typeof createMaterials>

/** Memasang bahan bersama ke lapisan geodata menurut nama simpul. */
export function dressLayer(name: string, root: THREE.Object3D, m: Materials, quality: Quality) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const kind = name === 'horizon' ? 'horizon' : (o.name.replace(/_?\d+$/, '') || name)
    o.material = kind === 'horizon' ? m.far : kind.startsWith('medan') ? m.ground : kind.startsWith('jalan') ? m.plain : kind.startsWith('dinding') ? m.flat : kind.startsWith('atap') ? m.thin : m.leaf
    o.receiveShadow = kind.startsWith('medan')
    o.castShadow = o instanceof THREE.InstancedMesh || kind.startsWith('medan')
    // Pohon tersimpan dalam empat gelombang acak: gelombang pertama saja sudah merata.
    if (o instanceof THREE.InstancedMesh && name.endsWith('vegetasi') && quality === 'rendah') o.count = Math.floor(o.count / 4)
  })
  return root
}

export function dressShip(root: THREE.Object3D) {
  const done = new Set<THREE.Material>()
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const material = o.material as THREE.MeshStandardMaterial
    o.castShadow = o.receiveShadow = true
    if (done.has(material)) return
    done.add(material)
    if (material.map) material.map.anisotropy = 8
    if (material.name !== 'layar') return void haze(material)
    material.side = THREE.DoubleSide
    haze(material, {
      vertexHead: '#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nuniform float uWaktu;',
      vertex: 'transformed += objectNormal * uv1.x * (.11 * sin(uWaktu * 1.9 + position.y * .55 + position.x * .4) + .04 * sin(uWaktu * 4.3 - position.y * 1.7));',
      // Kain diterangi dari belakang ikut menyala.
      fragment: 'vec3 kainN = normalize(cross(dFdx(vDunia), dFdy(vDunia))); float tembus = dot(kainN, uArah) * sign(dot(kainN, vDunia - cameraPosition)); totalEmissiveRadiance += diffuseColor.rgb * uCahaya * max(tembus, 0.) * .62 * uTembus + diffuseColor.rgb * uFajar * .14 * uTembus;',
    })
  })
  return root
}

/** Anggota di dek: bidang tegak dari gambar yang sudah berbayang, selalu menghadap kamera. */
export function person(texture: THREE.Texture, at: Vec3) {
  texture.colorSpace = THREE.SRGBColorSpace
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.725).translate(0, 0.86, 0), haze(lambert({ map: texture, alphaTest: 0.5, alphaToCoverage: true })))
  mesh.position.set(...at)
  mesh.castShadow = true
  return mesh
}

export function disposeAll(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.geometry.dispose()
    for (const m of [o.material].flat() as THREE.Material[]) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose()
      m.dispose()
    }
  })
  air.uDerau.value?.dispose()
}

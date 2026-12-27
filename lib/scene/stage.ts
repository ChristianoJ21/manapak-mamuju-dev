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

/** Citra 10 m diberi rincian dari dekat: lekuk tajuk, tanah dan rumput, tanpa mengubah bentuk bukitnya. */
const CANOPY = `vec2 lekuk = (texture2D(uDerau, vDunia.xz / 210.).xy - .5) * .8 + (texture2D(uDerau, vDunia.zx / 67.).xy - .5) * .9 * exp(-jauh / 3200.) + (texture2D(uDerau, vDunia.xz / 19.).xy - .5) * .8 * exp(-jauh / 700.);
  normal = normalize(normal + (viewMatrix * vec4(lekuk.x, 0., lekuk.y, 0.)).xyz * smoothstep(2., 12., vDunia.y));`

export function createMaterials(satellite: THREE.Texture) {
  const span = (n: number) => n.toFixed(1)
  const ground = haze(lambert({ map: satellite }), {
    vertex: `vec2 petak = (modelMatrix * vec4(position, 1.)).xz;
      vMapUv = vec2((petak.x - ${span(WORLD.minX)}) / ${span(WORLD.maxX - WORLD.minX)}, 1. - (petak.y - ${span(WORLD.minZ)}) / ${span(WORLD.maxZ - WORLD.minZ)});`,
    fragment: `float jauh = distance(vDunia, cameraPosition);
      float kasar = texture2D(uDerau, vDunia.xz / 47.).z * .45 + texture2D(uDerau, vDunia.zx / 13.).w * .35 + texture2D(uDerau, vDunia.xz / 3.7).z * .2;
      diffuseColor.rgb *= 1. + (kasar - .5) * 1.1 * exp(-jauh / 1800.);
      diffuseColor.rgb = mix(vec3(.60, .51, .37) * (.8 + .4 * kasar), diffuseColor.rgb, smoothstep(.7, 2.2, vDunia.y + (kasar - .5) * 1.4));`,
    normal: CANOPY,
  })
  const far = haze(lambert({ color: '#4d6f4c' }), { fragment: 'diffuseColor.rgb *= .7 + .6 * texture2D(uDerau, vDunia.xz / 5200.).z;' })
  const plain = haze(lambert({ vertexColors: true }))
  const flat = haze(lambert())
  // Atap seng bergelombang dan berkarat di sana-sini.
  const thin = haze(lambert({ side: THREE.DoubleSide }), { fragment: 'float karat = texture2D(uDerau, vDunia.xz / 9.).z * .6 + texture2D(uDerau, vDunia.zx / 31.).w * .4; diffuseColor.rgb *= .72 + .5 * karat;' })
  // Tiap tajuk digembungkan derau berbeda, celah daunnya lebih gelap daripada puncaknya.
  const leaf = haze(lambert({ side: THREE.DoubleSide }), {
    vertexHead: 'uniform sampler2D uDerau;',
    vertex: `#ifdef USE_INSTANCING
      vec4 gumpal = texture2D(uDerau, instanceMatrix[3].xz / 71. + position.xz * .43 + position.y * .31);
      transformed *= .82 + .42 * gumpal.z;
    #endif`,
    fragment: `float daun = texture2D(uDerau, vDunia.xz / 5.3 + vDunia.y / 7.).z * .55 + texture2D(uDerau, vDunia.zy / 2.3 + vDunia.x / 5.).w * .45;
      float dekat = exp(-distance(vDunia, cameraPosition) / 1500.);
      diffuseColor.rgb *= mix(1., smoothstep(.22, .74, daun) * 1.15 + .3, dekat);`,
    normal: `vec2 ranting = (texture2D(uDerau, vDunia.xz / 6.1 + vDunia.y / 9.).xy - .5) * 1.7 * dekat;
      normal = normalize(normal + (viewMatrix * vec4(ranting.x, ranting.y * .6, ranting.y, 0.)).xyz);`,
  })
  return { ground, far, plain, flat, thin, leaf } as const
}
export type Materials = ReturnType<typeof createMaterials>

/** Memasang bahan bersama ke lapisan geodata menurut nama simpul. */
export function dressLayer(name: string, root: THREE.Object3D, m: Materials, quality: Quality) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const kind = name === 'horizon' ? 'horizon' : (o.name.replace(/_?\d+$/, '') || name)
    o.material = kind === 'horizon' ? m.far : kind.startsWith('medan') ? m.ground : kind.startsWith('jalan') ? m.plain : kind.startsWith('dinding') ? m.flat : kind.startsWith('atap') ? m.thin : m.leaf
    o.receiveShadow = true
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
    if (material.map) material.map.anisotropy = 16
    // Serat dan sela papan yang sama ikut menonjol.
    material.bumpMap = material.map
    material.bumpScale = material.name === 'layar' ? 0.6 : 2.4
    material.envMapIntensity = material.name === 'layar' ? 0.35 : 0.6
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

/** Tokoh di dek berdiri sebagai benda 3D penuh, jadi tetap halus di layar rapat. Letak dalam koordinat kapal. */
export function dressCrew(root: THREE.Object3D, name: string, at: Vec3, heading: number) {
  const mesh = root.getObjectByName(name)!.clone()
  mesh.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true
  })
  const holder = new THREE.Group().add(mesh)
  holder.name = name
  holder.position.set(...at)
  holder.rotation.y = heading
  return holder
}

/** Pantulan langit untuk bahan kapal dan tokoh, diambil dari kubah yang sama. */
export function skyLight(gl: THREE.WebGLRenderer, sky: THREE.Object3D) {
  const maker = new THREE.PMREMGenerator(gl)
  const room = new THREE.Scene().add(sky.clone())
  const target = maker.fromScene(room, 0.03, 0.1, 10)
  maker.dispose()
  return target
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

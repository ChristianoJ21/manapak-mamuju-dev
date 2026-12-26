// Penulis GLB kecil: geometri biasa atau berinstans, dikompresi meshopt.
import { Document, Logger, NodeIO, type Material } from '@gltf-transform/core'
import { EXTMeshGPUInstancing, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { statSync } from 'node:fs'

export type Mesh = { position: number[] | Float32Array; normal: number[] | Float32Array; color?: number[] | Float32Array; uv?: number[] | Float32Array; uv1?: number[] | Float32Array; index: number[] | Uint32Array }
export type Instances = { translation: number[]; rotation: number[]; scale: number[]; color: number[] }
export type Part = { name: string; mesh: Mesh; instances?: Instances; material?: { name: string; roughness?: number; doubleSided?: boolean; texture?: Uint8Array } }

export async function writeGlb(file: string, parts: Part[], positionBits = 16) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN))
  const buffer = doc.createBuffer()
  const scene = doc.createScene()
  const instancing = doc.createExtension(EXTMeshGPUInstancing)
  const materials = new Map<string, Material>()
  const accessor = (type: 'VEC2' | 'VEC3' | 'VEC4', data: ArrayLike<number>) => doc.createAccessor().setType(type).setArray(Float32Array.from(data)).setBuffer(buffer)

  for (const { name, mesh, instances, material } of parts) {
    const primitive = doc
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', mesh.position))
      .setAttribute('NORMAL', accessor('VEC3', mesh.normal))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(mesh.index)).setBuffer(buffer))
    if (mesh.color) primitive.setAttribute('COLOR_0', accessor('VEC3', mesh.color))
    if (mesh.uv) primitive.setAttribute('TEXCOORD_0', accessor('VEC2', mesh.uv))
    if (mesh.uv1) primitive.setAttribute('TEXCOORD_1', accessor('VEC2', mesh.uv1))
    if (material) {
      let m = materials.get(material.name)
      if (!m) {
        m = doc.createMaterial(material.name).setRoughnessFactor(material.roughness ?? 0.9).setMetallicFactor(0).setDoubleSided(material.doubleSided ?? false)
        if (material.texture) {
          doc.createExtension(EXTTextureWebP).setRequired(true)
          m.setBaseColorTexture(doc.createTexture(material.name).setImage(material.texture).setMimeType('image/webp'))
        }
        materials.set(material.name, m)
      }
      primitive.setMaterial(m)
    }
    const node = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive))
    if (instances) {
      // Dibulatkan ke 25 cm dan delapan bit: cukup untuk pohon dan rumah, jauh lebih kecil.
      const round = (v: number) => Math.round(v * 4) / 4
      // Warna empat komponen: GLTFLoader salah membaca warna berinstans yang langkahnya tidak rapat.
      const small = (type: 'VEC4', data: Int8Array<ArrayBuffer> | Uint8Array<ArrayBuffer>) => doc.createAccessor().setType(type).setArray(data).setNormalized(true).setBuffer(buffer)
      node.setExtension(
        'EXT_mesh_gpu_instancing',
        instancing
          .createInstancedMesh()
          .setAttribute('TRANSLATION', accessor('VEC3', instances.translation.map(round)))
          .setAttribute('ROTATION', small('VEC4', Int8Array.from(instances.rotation, (v) => Math.round(v * 127))))
          .setAttribute('SCALE', accessor('VEC3', instances.scale.map(round)))
          .setAttribute('_COLOR_0', small('VEC4', Uint8Array.from({ length: (instances.color.length / 3) * 4 }, (_, i) => (i % 4 === 3 ? 255 : Math.round(instances.color[Math.floor(i / 4) * 3 + (i % 4)] * 255))))),
      )
    }
    scene.addChild(node)
  }
  await MeshoptEncoder.ready
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: positionBits, quantizeNormal: 8, quantizeColor: 8 }))
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, EXTMeshGPUInstancing, EXTTextureWebP])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  await io.write(file, doc)
  return { bytes: statSync(file).size, segitiga: parts.reduce((n, p) => n + (p.mesh.index.length / 3) * (p.instances ? p.instances.translation.length / 3 : 1), 0) }
}

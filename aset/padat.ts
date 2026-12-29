// Memadatkan GLB mentah dari Blender untuk web: tekstur WebP dan geometri meshopt, ukuran bit sama dengan geo/glb.ts.
//   node aset/padat.ts pinisi orang        aset/blender/keluaran/<nama>-mentah.glb → public/aset/<nama>.glb
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, KHRTextureTransform } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, textureCompress } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { statSync } from 'node:fs'
import sharp from 'sharp'

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
for (const name of process.argv.slice(2)) {
  const doc = await io.read(`aset/blender/keluaran/${name}-mentah.glb`)
  doc.setLogger(new Logger(Logger.Verbosity.WARN))
  // Pengekspor Blender menambah ekstensi bahan yang membuat shader three lebih berat tanpa terlihat bedanya.
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName.startsWith('KHR_materials')) e.dispose()
  // Koordinat tekstur yang berulang melewati 0..1, sehingga tidak bisa dibulatkan. Diperkecil di sini, dibesarkan lagi oleh bahannya.
  for (const material of doc.getRoot().listMaterials()) {
    const uvs = new Set(doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).filter((q) => q.getMaterial() === material).flatMap((q) => q.getAttribute('TEXCOORD_0') ?? []))
    const all = [...uvs].flatMap((a) => [...a.getArray()!])
    if (!all.length || !material.getBaseColorTexture()) continue
    const low = Math.floor(all.reduce((a, b) => Math.min(a, b)))
    const span = Math.ceil(all.reduce((a, b) => Math.max(a, b))) - low
    for (const a of uvs) a.setArray(Float32Array.from(a.getArray()!, (v) => (v - low) / span))
    const transform = doc.createExtension(KHRTextureTransform).createTransform().setScale([span, span])
    material.getBaseColorTextureInfo()!.setExtension('KHR_texture_transform', transform)
    material.getNormalTextureInfo()?.setExtension('KHR_texture_transform', transform)
  }
  await doc.transform(
    dedup(),
    prune({ keepAttributes: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor/, quality: 82 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, quality: 86 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16, quantizeColor: 8 }),
  )
  const file = `public/aset/${name}.glb`
  await io.write(file, doc)
  const triangles = Object.fromEntries(doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n.getName(), n.getMesh()!.listPrimitives().reduce((t, p) => t + p.getIndices()!.getCount() / 3, 0)]))
  console.log(file, `${(statSync(file).size / 1024).toFixed(0)} KB`, triangles)
}

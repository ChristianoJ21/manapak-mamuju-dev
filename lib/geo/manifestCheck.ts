import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** Lapisan tanpa sumber atau lisensi, dan berkas yang tidak tercatat, menggagalkan build (GIS01). */
export function checkManifest(manifest: any, root: string) {
  const errors: string[] = []
  for (const layer of manifest.lapisan) {
    const path = join(root, layer.file)
    if (!existsSync(path)) errors.push(`${layer.file}: berkas tidak ada`)
    else if (statSync(path).size !== layer.bytes) errors.push(`${layer.file}: ukuran tidak sesuai manifest`)
    if (!layer.asal?.length || layer.asal.some((a: any) => !a.sumber || !a.lisensi || !a.tahun)) errors.push(`${layer.file}: sumber, lisensi atau tahun kosong`)
  }
  const listed = new Set(manifest.lapisan.map((l: any) => l.file))
  for (const file of readdirSync(join(root, 'geo'))) if (file !== 'manifest.json' && !listed.has(`/geo/${file}`)) errors.push(`/geo/${file}: tidak tercatat di manifest`)
  return errors
}

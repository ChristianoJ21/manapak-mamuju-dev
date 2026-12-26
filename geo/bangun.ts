// Membangun aset geodata ke public/geo. Jalankan: npm run geo:bangun
import { spawn } from 'node:child_process'
import type { Village } from '../lib/content/public.ts'
import { buildVillage } from './medan.ts'
import { buildRasters } from './raster.ts'

const part = process.argv[2]
if (part === 'raster') await buildRasters()
else if (part) await buildVillage(part as Village)
else {
  // Tiap bagian berdiri sendiri, jadi dijalankan bersamaan.
  const run = (name: string) =>
    new Promise<void>((resolve, reject) =>
      spawn(process.execPath, ['geo/bangun.ts', name], { stdio: 'inherit' }).on('exit', (code) => (code ? reject(new Error(`${name} gagal`)) : resolve())),
    )
  await Promise.all(['Tapandullu', 'Sumare', 'raster'].map(run))
  const { writeManifest } = await import('./manifest.ts')
  writeManifest()
}

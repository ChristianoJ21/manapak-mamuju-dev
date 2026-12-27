// "Tentang peta": utara, skala, sumber, tahun dan ketelitian dari manifest geodata.
import { VILLAGES } from '@/lib/content/public.ts'
import { WORLD } from '@/lib/geo/world.ts'
import manifest from '@/public/geo/manifest.json'

const [W, H] = [WORLD.maxX - WORLD.minX, WORLD.maxZ - WORLD.minZ]
const percent = (n: number) => `${(n * 100).toFixed(2)}%`
const kind: Record<string, string> = { medan: 'Medan', 'garis pantai': 'Garis pantai', jalan: 'Jalan', bangunan: 'Bangunan', vegetasi: 'Vegetasi', 'tutupan lahan': 'Tutupan lahan', 'peta ringkas': 'Peta ringkas', 'citra satelit': 'Citra satelit', kontur: 'Kontur' }

const sources = () => {
  const list = new Map<string, { sumber: string; lisensi: string; tahun: string; resolusi: string; untuk: Set<string> }>()
  for (const layer of manifest.lapisan)
    for (const a of layer.asal) {
      const row = list.get(a.sumber) ?? { ...a, untuk: new Set<string>() }
      row.untuk.add(kind[layer.jenis] ?? layer.jenis)
      list.set(a.sumber, row)
    }
  return [...list.values()]
}

export const MapCredit = () => (
  <p className="kredit-peta">
    Ilustrasi wilayah. ©{' '}
    <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">
      OpenStreetMap contributors
    </a>
    , Copernicus DEM, ESA WorldCover. Contains modified Copernicus Sentinel data 2026.
  </p>
)

export function FlatMap() {
  return (
    <figure className="peta-datar">
      <div className="peta-bidang">
        <img src="/geo/peta.webp" alt="Peta ringkas pesisir barat Simboro. Tapandullu di selatan dan Sumare di utara, keduanya di tepi laut di sisi barat." width={768} height={826} loading="lazy" decoding="async" />
        {VILLAGES.map((v) => {
          const [x, z] = manifest.desa[v].pusat
          return (
            <a key={v} href={`/#${v.toLowerCase()}`} className="peta-titik" style={{ left: percent((x - WORLD.minX) / W), top: percent((z - WORLD.minZ) / H) }}>
              {v}
            </a>
          )
        })}
        <span className="peta-utara" aria-hidden>
          U
        </span>
        <span className="peta-skala" style={{ width: percent(2000 / W) }}>
          2 km
        </span>
      </div>
      <figcaption>Utara di atas, garis kuning setara 2 km. Penanda menunjukkan wilayah desa, bukan titik kegiatan.</figcaption>
    </figure>
  )
}

export function MapInfo({ open }: { open: boolean }) {
  return (
    <details className="tentang-peta" open={open || undefined}>
      <summary>Tentang peta</summary>
      <FlatMap />
      <p>
        {manifest.status} Skala tinggi medan 1:1. Batas desa tidak digambar karena sumber resminya belum ditinjau. Pelayaran di halaman ini ilustrasi, bukan rute navigasi, dan dari udara kapal digambar
        lebih besar dari ukuran sebenarnya.
      </p>
      <dl>
        {sources().map((s) => (
          <div key={s.sumber}>
            <dt>{[...s.untuk].join(', ')}</dt>
            <dd>
              {s.sumber} Tahun: {s.tahun}. Ketelitian: {s.resolusi}. Lisensi: {s.lisensi}.
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

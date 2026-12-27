// Menulis public/geo/manifest.json: sumber, lisensi, tahun, cakupan dan kekosongan tiap lapisan.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { fromUtm } from '../lib/geo/utm.ts'
import { ORIGIN, VILLAGE_POINTS, WORLD } from './konfigurasi.ts'
import { source, world } from './sumber.ts'

const DIR = 'public/geo'
const COPERNICUS = {
  sumber: 'Copernicus DEM GLO-30. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
  lisensi: 'Copernicus DEM GLO-30 Public (bebas pakai dengan atribusi)',
  tahun: 'akuisisi 2010–2015',
  resolusi: '±30 m',
  datum: 'WGS84, tinggi EGM2008',
}
const WORLDCOVER = {
  sumber: '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
  lisensi: 'CC BY 4.0',
  tahun: '2021',
  resolusi: '±10 m',
  datum: 'WGS84',
}
const SENTINEL = {
  sumber: `Contains modified Copernicus Sentinel data ${source.citra.tanggal.slice(0, 4)}. Citra Sentinel-2 L2A diambil ${source.citra.tanggal}.`,
  lisensi: 'Data Sentinel Copernicus, bebas pakai dengan atribusi',
  tahun: source.citra.tanggal,
  resolusi: '±10 m',
  datum: 'WGS84',
}
const OSM = {
  sumber: '© OpenStreetMap contributors, https://www.openstreetmap.org/copyright',
  lisensi: 'ODbL 1.0',
  tahun: source.osm.timestamp.slice(0, 10),
  resolusi: 'digitasi relawan, tidak seragam',
  datum: 'WGS84',
}
const LAYERS: Record<string, { jenis: string; asal: (typeof COPERNICUS)[]; kosong: string }> = {
  'medan-0': { jenis: 'medan', asal: [COPERNICUS, OSM], kosong: 'Model permukaan: tajuk pohon dan atap ikut terukur. Dasar laut tidak ada datanya dan tidak ditampilkan.' },
  'medan-1': { jenis: 'medan', asal: [COPERNICUS, OSM], kosong: 'Versi ringan untuk pandangan jauh.' },
  jalan: { jenis: 'jalan', asal: [OSM], kosong: 'Lebar jalan memakai kelas OSM, bukan pengukuran. Jalan setapak tidak digambar.' },
  bangunan: { jenis: 'bangunan', asal: [OSM], kosong: 'Letak, arah dan ukuran tapak dari OSM. Bentuk atap, tinggi dan warna ilustratif karena pustaka rumah dari survei belum ada.' },
  vegetasi: { jenis: 'vegetasi', asal: [WORLDCOVER, SENTINEL], kosong: 'Hanya kelas pohon. Jenis, jumlah dan letak tiap pohon ilustratif.' },
  horizon: { jenis: 'medan', asal: [COPERNICUS], kosong: 'Latar jauh, tidak untuk pengukuran.' },
  citra: { jenis: 'citra satelit', asal: [SENTINEL], kosong: 'Diterangkan dan warnanya disesuaikan untuk layar. Benda di bawah 10 m tidak terbaca.' },
  kontur: { jenis: 'kontur', asal: [COPERNICUS], kosong: 'Garis tiap 25 m dari model permukaan, tajuk pohon ikut terukur.' },
  jaringan: { jenis: 'jalan', asal: [OSM], kosong: 'Lebar garis bukan lebar jalan.' },
  atap: { jenis: 'bangunan', asal: [OSM], kosong: 'Tapak bangunan tanpa nama atau pemilik.' },
  pantai: { jenis: 'garis pantai', asal: [OSM], kosong: 'Jarak mendatar ke garis pantai, bukan kedalaman laut.' },
  peta: { jenis: 'peta ringkas', asal: [SENTINEL, OSM], kosong: 'Batas desa tidak digambar karena belum ditinjau.' },
}

/** Jumlah segitiga yang digambar, termasuk instans, dibaca dari berkas GLB. */
function triangles(file: string) {
  const data = readFileSync(file)
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString())
  return gltf.nodes.reduce((sum: number, node: any) => {
    if (node.mesh === undefined) return sum
    const instances = node.extensions?.EXT_mesh_gpu_instancing?.attributes.TRANSLATION
    const each = gltf.meshes[node.mesh].primitives.reduce((n: number, p: any) => n + gltf.accessors[p.indices].count / 3, 0)
    return sum + each * (instances === undefined ? 1 : gltf.accessors[instances].count)
  }, 0)
}

export function writeManifest() {
  const corner = (x: number, z: number) => fromUtm(x + ORIGIN.E0, ORIGIN.N0 - z).map((v) => +v.toFixed(5))
  const box = (z0: number, z1: number) => [...corner(WORLD.minX, z1), ...corner(WORLD.maxX, z0)]
  const lapisan = readdirSync(DIR)
    .filter((f) => f !== 'manifest.json')
    .sort()
    .map((file) => {
      const [name] = file.split('.')
      const desa = name.startsWith('tapandullu-') ? 'Tapandullu' : name.startsWith('sumare-') ? 'Sumare' : null
      const kind = desa ? name.slice(desa.length + 1) : name
      const layer = LAYERS[kind]
      if (!layer) throw new Error(`Berkas ${file} tidak dikenal. Tanpa sumber dan lisensi, lapisan tidak boleh ikut build.`)
      return {
        id: name,
        jenis: layer.jenis,
        desa,
        lod: /-\d$/.test(name) ? Number(name.at(-1)) : null,
        file: `/geo/${file}`,
        bytes: statSync(`${DIR}/${file}`).size,
        segitiga: file.endsWith('.glb') ? triangles(`${DIR}/${file}`) : null,
        kompresi: file.endsWith('.glb') ? 'EXT_meshopt_compression' : file.endsWith('.svg') ? 'SVG' : 'WebP',
        bbox: name === 'horizon' ? [118.6, -3, 119.35, -2] : box(desa === 'Tapandullu' ? 0 : WORLD.minZ, desa === 'Sumare' ? 0 : WORLD.maxZ),
        asal: layer.asal,
        kosong: layer.kosong,
      }
    })
  const manifest = {
    versi: '1.0.0',
    dibuat: source.diunduh,
    status: 'Ilustrasi wilayah dari data terbuka. Belum diperiksa tim GIS dan belum diuji di lapangan.',
    koordinat: { masukan: 'EPSG:4326 [bujur, lintang]', proyek: 'EPSG:32750', asal: ORIGIN, datumTinggi: 'EGM2008', skalaTinggi: 1, rumus: 'X = E − E0, Y = H − H0, Z = N0 − N' },
    dunia: WORLD,
    desa: Object.fromEntries(
      Object.entries(VILLAGE_POINTS).map(([name, v]) => [
        name,
        {
          pusat: world([...v.lonLat]).map(Math.round),
          sumber: v.source,
          ketelitian: 'wilayah',
          // Isi setelah survei: minimal tiga titik kendali independen per desa (GIS05).
          titikKendali: [],
          presisi: false,
          // Isi path GeoJSON hanya setelah poligon BIG ditinjau (GIS06).
          batas: null,
        },
      ]),
    ),
    lapisan,
  }
  writeFileSync(`${DIR}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n')
  console.log('manifest', lapisan.length, 'lapisan,', (lapisan.reduce((n, l) => n + l.bytes, 0) / 1e6).toFixed(2), 'MB')
}

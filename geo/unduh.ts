// Mengunduh potongan data terbuka ke geo/sumber. Jalankan: npm run geo:unduh
import { fromUrl } from 'geotiff'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { BBOX } from './konfigurasi.ts'

const RASTERS = {
  dem: 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S03_00_E118_00_DEM/Copernicus_DSM_COG_10_S03_00_E118_00_DEM.tif',
  tutupan: 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_S03E117_Map.tif',
}

async function raster(name: keyof typeof RASTERS) {
  const image = await (await fromUrl(RASTERS[name])).getImage()
  const [ox, oy] = image.getOrigin()
  const [rx, ry] = image.getResolution()
  const window = [
    Math.floor((BBOX.west - ox) / rx) - 2,
    Math.floor((BBOX.north - oy) / ry) - 2,
    Math.ceil((BBOX.east - ox) / rx) + 2,
    Math.ceil((BBOX.south - oy) / ry) + 2,
  ]
  const [data] = (await image.readRasters({ window })) as unknown as [Float32Array | Uint8Array]
  writeFileSync(`geo/sumber/${name}.bin.gz`, gzipSync(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), { level: 9 }))
  return { url: RASTERS[name], width: window[2] - window[0], height: window[3] - window[1], lon0: ox + window[0] * rx, lat0: oy + window[1] * ry, dLon: rx, dLat: ry }
}

async function osm() {
  const box = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`
  const query = `[out:json][timeout:120];(way["natural"="coastline"](${box});way["highway"](${box});way["building"](${box}););out tags geom;`
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'geo-fetch-script/1.0' },
    body: new URLSearchParams({ data: query }),
  })
  if (!response.ok) throw new Error(`Overpass ${response.status}`)
  const json: any = await response.json()
  const line = (way: any) => way.geometry.map((p: any) => [+p.lon.toFixed(6), +p.lat.toFixed(6)])
  const pick = (key: string) => json.elements.filter((e: any) => e.tags[key])
  // Hanya geometri dan kelas jalan yang disimpan: nama bangunan dan pemilik tidak ikut.
  const out = {
    coast: json.elements.filter((e: any) => e.tags.natural === 'coastline').map(line),
    roads: pick('highway').map((w: any) => ({ kind: w.tags.highway, line: line(w) })),
    buildings: pick('building').map(line),
  }
  writeFileSync('geo/sumber/osm.json.gz', gzipSync(JSON.stringify(out), { level: 9 }))
  return { url: 'https://overpass-api.de', timestamp: json.osm3s.timestamp_osm_base, roads: out.roads.length, buildings: out.buildings.length }
}

// Horizon: DEM yang sama pada resolusi ±120 m, supaya tepi medan tidak terpotong di bentang peta.
async function horizon() {
  const parts = await Promise.all(
    ['E118', 'E119'].map(async (lon) => {
      const tile = `Copernicus_DSM_COG_10_S03_00_${lon}_00_DEM`
      const image = await (await fromUrl(`https://copernicus-dem-30m.s3.amazonaws.com/${tile}/${tile}.tif`)).getImage(2)
      const [data] = (await image.readRasters()) as unknown as [Float32Array]
      return { data, size: image.getWidth() }
    }),
  )
  const n = parts[0].size
  const from = Math.floor(n * 0.6)
  const to = Math.floor(n * 1.35)
  const out = new Float32Array((to - from) * n)
  for (let j = 0; j < n; j++) for (let i = from; i < to; i++) out[j * (to - from) + i - from] = parts[i < n ? 0 : 1].data[j * n + (i % n)]
  writeFileSync('geo/sumber/horizon.bin.gz', gzipSync(Buffer.from(Int16Array.from(out).buffer), { level: 9 }))
  return { width: to - from, height: n, lon0: 118 + from / n, lat0: -2, dLon: 1 / n, dLat: -1 / n }
}

const [dem, tutupan, vector, jauh] = await Promise.all([raster('dem'), raster('tutupan'), osm(), horizon()])
writeFileSync('geo/sumber/sumber.json', JSON.stringify({ diunduh: new Date().toISOString().slice(0, 10), dem, tutupan, osm: vector, horizon: jauh }, null, 2) + '\n')
console.log(dem, tutupan, vector, jauh)

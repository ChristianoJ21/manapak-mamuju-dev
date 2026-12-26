import type { Origin } from '../lib/geo/utm.ts'

// Gabungan dua desa, horizon dan ruang gerak kamera.
export const BBOX = { west: 118.735, south: -2.745, east: 118.865, north: -2.605 }

// Titik tengah antara kedua desa, dibulatkan ke meter. EPSG:32750, tinggi terhadap EGM2008.
export const ORIGIN: Origin = { E0: 699475, N0: 9705221, H0: 0 }

// Penanda tingkat wilayah dari koordinat sekolah negeri di Wikidata (CC0). Belum diperiksa di lapangan.
export const VILLAGE_POINTS = {
  Tapandullu: { lonLat: [118.786325, -2.6782517], source: 'Wikidata Q124126927, CC0' },
  Sumare: { lonLat: [118.8022, -2.653], source: 'Wikidata Q124126939, CC0' },
} as const

// Seluruhnya di dalam BBOX.
export { WORLD } from '../lib/geo/world.ts'

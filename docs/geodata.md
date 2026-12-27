# Geodata

Peta 3D dan peta datar dibangun dari data terbuka. Statusnya **ilustrasi wilayah**: belum diperiksa tim GIS dan belum diuji di lapangan.

Catatan resmi tiap lapisan ada di [public/geo/manifest.json](../public/geo/manifest.json): sumber, lisensi, tahun, resolusi, datum, cakupan, kompresi, ukuran berkas dan kekosongan datanya. Bagian “Tentang peta” di situs membaca berkas yang sama. Build gagal bila ada berkas di `public/geo/` yang tidak tercatat, ukurannya berbeda, atau sumber dan lisensinya kosong.

## Sumber yang dipakai

| Lapisan | Sumber | Lisensi | Ketelitian |
| --- | --- | --- | --- |
| Medan dan horizon | Copernicus DEM GLO-30, akuisisi 2010–2015 | Bebas pakai dengan atribusi | ±30 m, tinggi EGM2008. Model permukaan: tajuk pohon ikut terukur. |
| Garis pantai, jalan, tapak bangunan | OpenStreetMap, 26 Desember 2026 | ODbL 1.0 | Digitasi relawan, tidak seragam |
| Warna lahan, laut dangkal, peta ringkas dan peta desa | Sentinel-2 L2A, 11 Agustus 2026, tanpa awan | Bebas pakai dengan atribusi “Contains modified Copernicus Sentinel data 2026” | 10 m |
| Sebaran vegetasi | ESA WorldCover 2021 v200 | CC BY 4.0 | ±10 m |
| Titik penanda desa | Wikidata Q124126927 dan Q124126939 | CC0 | Tingkat wilayah |

Spesifikasi meminta DEMNAS dan garis pantai BIG. Keduanya perlu akun dan pemeriksaan hak pakai, jadi versi ini memakai pengganti di atas. Tidak ada tekstur dari peta komersial.

## Peta berlapis di bab desa

Tiap desa punya empat berkas berbingkai sama, 2,8 km persegi: `-citra.webp`, `-kontur.svg` (selang 25 m), `-jaringan.svg` (jalan) dan `-atap.svg` (tapak bangunan). Semuanya ditulis `geo/citra.ts` saat `geo:bangun`. Batas desa tidak digambar.

## Koordinat

- Masukan: WGS84 `[bujur, lintang]`, EPSG:4326.
- Proyeksi: UTM 50S, EPSG:32750.
- Titik asal: E0 = 699475, N0 = 9705221, H0 = 0. Letaknya di antara kedua desa.
- Dunia 3D dalam meter: `X = E − E0`, `Y = H − H0`, `Z = N0 − N`. Timur ke +X, utara ke −Z.
- Skala tinggi 1:1. Muka air di Y = 0 bertemu garis pantai.

## Membangun ulang

```bash
npm run geo:unduh     # mengambil potongan data ke geo/sumber/, butuh internet
node geo/unduh.ts citra   # hanya citra satelit, data lain tidak berubah
npm run geo:bangun    # menulis GLB, WebP dan manifest.json ke public/geo/
npm run test:unit     # memeriksa sumbu, proyeksi, muka air, sambungan petak dan manifest
npm run dev           # biarkan menyala, lalu di terminal lain:
npm run aset:poster   # poster mengikuti medan yang baru
```

`geo/sumber/` ikut disimpan di Git (1,4 MB), jadi `geo:bangun` bisa dijalankan tanpa internet.

## Mengganti dengan DEMNAS, BIG atau hasil survei

1. Simpan hak pakai dan tahun datanya. Lapisan tanpa keterangan ini tidak boleh ikut build.
2. **Medan:** ganti bagian `dem` di `geo/unduh.ts` dengan potongan DEMNAS. Hasilnya harus tetap raster lintang-bujur dengan ukuran dan titik awal yang dicatat di `geo/sumber/sumber.json`. Periksa datum tingginya, karena DEMNAS juga memakai EGM2008.
3. **Garis pantai, jalan dan bangunan:** ganti isi `coast`, `roads` atau `buildings` di `geo/sumber/osm.json.gz` dengan koordinat `[bujur, lintang]`.
4. **Rumah:** ukuran atap dan warnanya ada di `geo/bentuk.ts`. Sesuaikan dengan pustaka rumah dari survei.
5. Perbarui keterangan sumber di `geo/manifest.ts` dan naikkan `versi`.
6. Jalankan langkah “Membangun ulang” di atas.

## Yang masih ditahan

| Hal | Syarat untuk membukanya |
| --- | --- |
| Penanda presisi | Sedikitnya tiga titik kendali tersebar per desa, simpangan dan toleransinya tercatat di `titikKendali` |
| Batas desa | Poligon yang sudah ditinjau, lengkap dengan sumber dan tahunnya. Selama kosong, tidak ada batas yang digambar. |
| Titik kegiatan | `verified: true` dan `visibility: "exact"` pada pelaksanaan. Tidak untuk rumah pribadi, lokasi sarang dan penerima layanan. |

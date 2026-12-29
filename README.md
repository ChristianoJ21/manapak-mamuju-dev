# Manapak Mamuju

Situs cerita KKN-PPM UGM Periode II 2027 di Tapandullu dan Sumare, Kecamatan Simboro, Kabupaten Mamuju, Sulawesi Barat. Pengunjung mengikuti dua pinisi menyusuri pesisir, lalu membuka program, anggota tim dan dokumentasi. Semua isi juga bisa dibuka tanpa 3D.

![Beranda: dua pinisi di depan pesisir Simboro](docs/tangkapan/desktop-1-beranda.webp)

Tangkapan layar setiap bab di 1440×900 dan 390×844 ada di [docs/tangkapan/](docs/tangkapan/).

> **Repositori ini publik.** Isinya kode, aset ilustrasi dan data contoh buatan ("Anggota 01", "Program Contoh 03"). Nama anggota, program asli, foto dan bukti izin disimpan di luar Git, di folder `content/private/`.

## Mulai

Butuh Node.js 22.18 atau lebih baru.

```bash
npm install
npm run dev
```

Buka http://127.0.0.1:3000. Tanpa `content/private/`, situs memakai data contoh dari `content/contoh/`.

## Pratinjau dan publik

| | Pratinjau | Publik |
| --- | --- | --- |
| Perintah | `npm run build:pratinjau` | `npm run build` |
| Hasil | `dist/pratinjau/` | `dist/publik/` |
| Isi | Semua rekaman, dengan label “Pratinjau • usulan” | Hanya rekaman yang disetujui |
| Mesin pencari | Ditolak | Boleh, lewat `sitemap.xml` |

Pratinjau memuat data yang belum disetujui. Jangan unggah ke alamat yang bisa dibuka orang lain.

Kalau belum ada satu pun rekaman yang disetujui, versi publik tetap bisa dibangun. Situs menampilkan cerita, kedua desa dan peta, tanpa nama anggota atau program.

## Perintah

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Pratinjau dengan muat ulang otomatis |
| `npm run build` | Build publik, lalu pemeriksaan kebocoran |
| `npm run build:pratinjau` | Build pratinjau |
| `npm start` | Menyajikan `dist/publik` di http://127.0.0.1:4173 |
| `npm run start:pratinjau` | Menyajikan `dist/pratinjau` |
| `npm run periksa` | Mengulang pemeriksaan kebocoran pada `dist/publik` |
| `npm run tipe` | Pemeriksaan TypeScript |
| `npm run test:unit` | Uji data, geodata dan lintasan kamera, sekitar 6 detik |
| `npm test` | Semua uji di tiga peramban, sekitar 3 menit di Apple M3 |
| `npm run ukur -- dist/publik` | Mengukur transfer, LCP, CLS dan laju bingkai, sekitar 1 menit |

Uji peramban perlu dipasang sekali: `npx playwright install chromium firefox webkit`.

Pengaturan yang tersedia ada di [.env.example](.env.example). Tidak ada kunci rahasia.

## Memperbarui isi

Semua isi ada di satu folder yang tidak masuk Git:

```text
content/private/
  data.json        anggota, program, pelaksanaan, media, mitra, kontak, kalender
  register.json    bukti persetujuan dan riwayat status
  media/           foto, logo dan video asli
  dokumen/         PDF yang boleh diunduh
```

Minta folder ini ke pengelola data tim. Untuk mencoba tanpa data asli, salin `content/contoh` menjadi `content/private`.

Setiap build memeriksa data lebih dahulu. Data yang rusak menghentikan build dengan pesan yang menyebut rekamannya, dan hasil build lama tidak disentuh.

### Menyetujui rekaman untuk publik

Perlu dua hal: `approved: true` di `data.json` dan satu baris bukti di `register.json`. Tanpa bukti, build gagal.

```json
{ "ref": "members/M15", "by": "Nama pemberi izin", "date": "2027-01-10", "evidence": "tempat bukti disimpan" }
```

| Yang disetujui | `ref` |
| --- | --- |
| Nama anggota | `members/M15` |
| Foto anggota, izinnya terpisah dari nama | `members/M15/portrait` |
| Judul dan ringkasan program | `programs/P03` |
| Rencana program di satu desa | `implementations/P03/Tapandullu` |
| Foto atau video | `media/F01` |
| Mitra dan logonya | `partners/X1`, `partners/X1/logo` |
| Bentuk dukungan di bab Mitra | `supports/D1` |
| Media sosial, surel atau narahubung (nomor `telepon` membuka WhatsApp) | `socials/S1` |
| Acara di kalender | `events/E01` |
| Tautan kontak khusus dan proposal | `config/contactUrl`, `config/proposalUrl` |

Program tampil di versi publik setelah **program** dan sedikitnya satu **pelaksanaan** disetujui. Program dengan `needsReview: true` (sekarang P19) tetap ditahan walaupun sudah disetujui.

Isi `by` dan `evidence` tidak pernah ikut terbit.

### Peran anggota

Bab Tim mengelompokkan anggota menurut `division` di `data.json`, misalnya "Humas & IT". `role` adalah peran orangnya, misalnya "IT", dan tampil di profil. Bila `division` kosong, `role` dipakai sebagai kelompok. Urutan kelompok mengikuti kemunculannya di daftar `members`. Anggota tanpa keduanya berkumpul di kelompok "Anggota". Desa penempatan tampil di profil masing-masing.

### Kalender

Halaman `/kalender` membaca `events`. Acara dengan `sample: true` ditandai "Contoh" dan memunculkan pemberitahuan bahwa jadwalnya belum resmi. Untuk jadwal asli, tulis tanggal yang disepakati dan ubah `sample` menjadi `false`.

Keterangan yang muncul saat acara diketuk diambil dari `note`. `plan.activities` menyimpan rencana per minggu dari proposal sebagai bahan jadwal, dan tidak ditampilkan.

### Mengubah status kegiatan

Urutannya `usulan` → `terjadwal` → `berlangsung` → `selesai`. `batal` bisa dipilih sebelum selesai. Ubah `status` di `data.json`, lalu catat di `statusLog`:

```json
{ "ref": "implementations/P03/Tapandullu", "from": "usulan", "to": "terjadwal", "date": "2027-06-01" }
```

Untuk memperbaiki status yang keliru atau melompati urutan, tambahkan `note` berisi alasannya.

### Menambah hasil

`target` dan `result` ditulis terpisah untuk setiap desa. `result` hanya diterima bila statusnya `berlangsung` atau `selesai` dan `evidenceRef` terisi. Bagian yang kosong tidak ditampilkan. Angka nol ditampilkan, karena nol berbeda dengan belum ada data.

### Menambah foto dan video

1. Simpan berkas asli di `content/private/media/`.
2. Tambahkan ke `media` dengan teks alternatif, keterangan, tanggal dan kredit. Bila hanya rentang tanggalnya yang diketahui, isi `until`. Isi `ratio` (lebar dibagi tinggi) supaya foto tampil utuh di galeri. Urutan di `media` adalah urutan tampil; sepuluh foto pertama masuk panggung foto.
3. Bila terkait program, isi `programId` dan `village`, lalu masukkan ID-nya ke `mediaIds` pada pelaksanaan yang sama.

Foto ditulis ulang tanpa EXIF dan GPS saat build. Video yang memuat lokasi ditolak, dan pesannya berisi perintah untuk membersihkannya. `category: "bersama"` menjadi foto sampul bab Dokumentasi.

### Data yang tidak boleh dimasukkan

NIM, nomor telepon dan surel di luar `socials`, anggaran, rencana perjalanan, hasil kesehatan perorangan dan mitra yang masih dijajaki. Kolom yang tidak dikenal ditolak. Pola NIM, telepon dan surel pada rekaman yang disetujui juga menggagalkan build.

Titik lokasi hanya tampil bila `verified: true` dan `visibility: "exact"`. Jangan pakai `exact` untuk rumah pribadi, lokasi sarang atau penerima layanan.

## Menerbitkan, memulihkan dan menarik izin

Versi publik ada di <https://manapak-mamuju.pages.dev> (Cloudflare Pages). Tidak ada penerbitan otomatis di repositori ini.

**Menerbitkan**

1. Perbarui data, lalu jalankan `npm run build:pratinjau` dan minta perwakilan kedua subunit memeriksanya.
2. Catat persetujuan di `register.json`.
3. Jalankan uji yang belum dikerjakan di [docs/uji/hasil.md](docs/uji/hasil.md). Bila peta atau kinerja di ponsel gagal, tahan 3D dengan mengisi `NEXT_PUBLIC_TAHAN_3D=1` di `.env`. Pengunjung mendapat poster dan peta datar, isinya tetap lengkap.
4. Jalankan `SITUS_URL=https://manapak-mamuju.pages.dev npm run build`. Build ditolak bila ada data internal yang ikut.
5. Unggah hanya `dist/publik/`: `npx wrangler@4.177.0 pages deploy dist/publik --project-name manapak-mamuju --branch main`. Jangan pernah mengunggah `dist/pratinjau`.
6. Catat tanggal, commit dan pemeriksa di catatan revisi internal.

**Memulihkan versi sebelumnya**

Bangun ulang commit lama dengan **data terbaru**. Jangan mengunggah ulang folder `dist` lama, karena foto yang izinnya sudah dicabut akan ikut kembali.

**Menarik izin**

1. Ubah `approved` menjadi `false`.
2. Bangun ulang, lalu unggah dengan opsi menghapus berkas lama di hosting.
3. Kosongkan cache CDN, lalu buka alamat berkas lama. Hasilnya harus 404.

## Mengganti aset

| Aset | Cara mengganti |
| --- | --- |
| Foto anggota | Isi `portrait.src` dengan PNG tanpa latar, kepala di tengah, minimal 512×512. Sebelum ada foto, inisial yang tampil. |
| Foto bersama | Tambahkan media berkategori `bersama`. Yang pertama di daftar menjadi sampul. |
| Kapal pinisi | Ubah `aset/blender/pinisi.py` (tekstur: `aset/blender/tekstur.py`), lalu `npm run aset:pinisi`. Perlu Blender 5.3 (`brew install --cask blender`). Haluan di +X, permukaan air di Y = 0, satuan meter. |
| Tokoh di dek dan di geladak Mitra | Ubah `aset/blender/orang.py`, lalu `npm run aset:orang` dan `npm run aset:potret`. Perlu Blender 5.3. |
| Poster tiap bab | Jalankan `npm run dev`, lalu di terminal lain `npm run aset:poster`. Lakukan setiap kali kapal, kamera atau peta berubah. |
| Medan, jalan, rumah, pohon | Lihat [docs/geodata.md](docs/geodata.md). |
| Logo mitra | Simpan logo di `content/private/media/`, tambahkan mitra ke `partners` dengan `confirmed: true`, lalu setujui `partners/X1` dan `partners/X1/logo`. Ukurannya mengikuti paket sponsor: `tier` berisi `besar`, `sedang` atau `kecil`. Logo mengisi ruang bergaris putus lebih dahulu; jumlah ruang per ukuran ada di `SLOTS` di `components/Partners.tsx`. |
| Merek, periode | Kolom `brand` dan `period` di `data.json`. |
| Profil desa | `PROFILE` di `components/Story.tsx`. Sertakan sumber untuk setiap angka. |

Daftar aset yang masih kurang ada di [docs/peta-konten.md](docs/peta-konten.md).

## Pengujian

Hasil terakhir untuk setiap kasus AT01–AT10, perangkat yang dipakai dan yang belum diuji ada di [docs/uji/hasil.md](docs/uji/hasil.md). Angka kinerja mentah ada di [docs/uji/kinerja.json](docs/uji/kinerja.json).

Uji memakai data contoh. Bila `content/private/` tersedia, jumlah anggota, program dan relasi di data asli ikut diperiksa.

## Batasan yang perlu diketahui

- **Belum diuji di ponsel sungguhan.** Laju bingkai diukur di laptop Apple M3. Ponsel yang lambat akan turun kualitas, lalu beralih ke poster, tetapi batasnya perlu dicoba di perangkat nyata.
- **Peta adalah ilustrasi wilayah.** Medan memakai Copernicus DEM ±30 m, bukan DEMNAS. Belum ada titik kendali lapangan, jadi penanda desa menunjukkan wilayah dan tidak ada batas desa yang digambar.
- **Bentuk rumah belum mengikuti survei.** Letak dan ukuran tapak dari OpenStreetMap; atap, tinggi dan warnanya ilustratif.
- **Belum ada foto anggota, logo mitra, proposal dan jadwal resmi.** Bagian terkait menampilkan pengganti yang jelas atau disembunyikan.
- **Pembaca layar belum diuji langsung.** Pemeriksaan otomatis axe lolos, tetapi VoiceOver, TalkBack dan NVDA perlu dicoba orang.

## Susunan kode

```text
app/            halaman, gaya dan huruf
components/     Story, SceneDirector, GeoScene, VillageLayers, TeamPortraits, Gallery, Partners, Calendar
lib/content/    ContentValidator dan daftar kolom yang boleh terbit
lib/story/      urutan bab, satu pengendali gulir, lintasan kamera
lib/scene/      langit, laut, bahan dan mutu gambar
lib/geo/        proyeksi UTM 50S dan pemeriksaan manifest
geo/            mengunduh dan membangun aset peta
aset/           membangun kapal dan tokoh
skrip/          build, media, pemeriksaan kebocoran, peladen, poster, pengukuran
tests/          uji unit, peramban dan 3D
```

HTML memuat semua isi publik. Kanvas 3D dimuat sesudahnya dan hanya membaca posisi cerita. Bila WebGL gagal, pengguna menekan **Matikan animasi 3D** di kaki halaman, hemat data aktif atau gerak dikurangi, poster menggantikan kanvas tanpa mengubah alamat.

## Kredit

- Peta: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0), Copernicus DEM GLO-30, © ESA WorldCover 2021 (CC BY 4.0), Wikidata (CC0). Contains modified Copernicus Sentinel data 2026. Rinciannya di [public/geo/manifest.json](public/geo/manifest.json).
- Huruf: Brygada 1918 dan Source Sans 3, SIL Open Font License. Lisensinya di [app/huruf/](app/huruf/).
- Kapal, tokoh dan poster dibuat untuk situs ini.

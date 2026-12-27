# Hasil uji

27 Desember 2026, memakai data contoh.

- **Jalur ringan lulus** semua kasus AT01–AT10 yang bisa diuji otomatis.
- **3D belum layak dinyatakan lulus.** Titik kendali lapangan (AT07) dan kinerja di ponsel (AT08) belum diuji. Sampai keduanya selesai, tim memutuskan apakah rilis pertama memakai 3D atau menahannya. Caranya ada di [README](../../README.md#menerbitkan-memulihkan-dan-menarik-izin).

Semua uji dijalankan pengembang di satu laptop: Apple M3 8 GB, macOS 26.6.2, Node 22.23.4, Playwright 1.61.1 dengan Chromium 149, Firefox 151 dan WebKit 26.5. Belum ada pemeriksa yang ditetapkan dari tim. Setelah ada, catat nama dan tanggalnya di catatan revisi internal, karena repositori ini publik.

## Kasus penerimaan

“3 peramban” berarti Chromium, Firefox dan WebKit (mesin Safari) pada jalur ringan. “3D” berarti Chromium dengan GPU. Adegan 3D juga dibuka dan dilihat satu per satu di Firefox dan WebKit: kesembilan bab tampil sama, tanpa kesalahan.

| Kasus | Hasil | Yang terbukti | Dijalankan di | Bukti |
| --- | --- | --- | --- | --- |
| AT01 | Lulus | Tanpa WebGL, Sumare bisa dibuka dari peta hanya dengan papan ketik. Judul dan profil desa tetap ada. Bila berkas 3D diblokir, kedua tombol utama tetap bekerja. | 3 peramban, 3D | [cerita](../../tests/e2e/cerita.spec.ts), [3d](../../tests/e2e/3d.spec.ts) |
| AT02 | Lulus | 24 judul, 47 pasangan, 23 di Tapandullu, 24 di Sumare. P01 kosong di Tapandullu, lalu satu di Sumare setelah filter dihapus. | Unit, 3 peramban | [content](../../tests/unit/content.spec.ts), [program](../../tests/e2e/program.spec.ts) |
| AT03 | Lulus | Hasil dan album fiktif P03 hanya muncul di Tapandullu. Panel dibuka dan ditutup tiga kali berturut-turut lewat Escape, Kembali dan tombol. Posisi, filter dan fokus kembali. | Unit, 3 peramban | [content](../../tests/unit/content.spec.ts), [program](../../tests/e2e/program.spec.ts) |
| AT04 | Lulus | Anggota dikelompokkan menurut divisi, profil menyebut desa penempatan. Jumlah 30, 2 dan nol diikuti formasi. Pencarian anggota dihapus atas permintaan tim. | Unit, 3 peramban | [content](../../tests/unit/content.spec.ts), [tim-galeri](../../tests/e2e/tim-galeri.spec.ts) |
| AT05 | Lulus | Galeri tanpa foto, dengan satu foto dan dengan dua desa. Geser tidak keluar dari filter. Panggung foto bisa dipindah dengan tombol, dan tiap baris mosaik sama tinggi. Menyaring di mode 3D tidak merusak halaman. Escape mengembalikan fokus dan filter. | Unit, 3 peramban, 3D | [tim-galeri](../../tests/e2e/tim-galeri.spec.ts) |
| AT06 | Lulus | Calon mitra dan proposal kosong tidak tertaut. “Ulangi perjalanan” memindahkan fokus ke judul dan mengosongkan filter. | Unit, 3 peramban | [content](../../tests/unit/content.spec.ts), [cerita](../../tests/e2e/cerita.spec.ts) |
| AT07 | **Sebagian** | Sumbu dan proyeksi benar, galat balik di bawah 0,1 m. Muka air bertemu garis pantai. Kapal tidak melintasi darat, kamera tidak menembus medan, lintasan maju dan mundur sama. Penanda kedua desa utuh di delapan bentuk layar. Batas desa tidak digambar. **Kendali lapangan belum diuji.** | Unit, 3D | [geo](../../tests/unit/geo.spec.ts), [path](../../tests/unit/path.spec.ts), [3d](../../tests/e2e/3d.spec.ts) |
| AT08 | **Sebagian** | Empat lebar layar, orientasi, kontras, ukuran sentuh, papan ketik, hemat data dan minim gerak. Transfer dan laju bingkai ada di bawah. **Belum di ponsel sungguhan.** | 3 peramban, 3D | [akses](../../tests/e2e/akses.spec.ts), [3d](../../tests/e2e/3d.spec.ts), [kinerja.json](kinerja.json) |
| AT09 | Lulus | Build tanpa izin tidak memuat rekaman internal. Setelah izin dicabut, berkas foto dan keterangannya hilang. Pemeriksa kebocoran mengenali NIM, GPS, PDF, source map, sitemap dan JSON mentah. | Unit, Chromium | [berkas](../../tests/e2e/berkas.spec.ts), [content](../../tests/unit/content.spec.ts) |
| AT10 | Lulus | Semua alamat bisa dibuka langsung dan dimuat ulang. ID asing dan rekaman privat mendapat 404 yang sama. Data ganda atau relasi rusak menghentikan build. P19 tertahan. | Unit, 3 peramban | [rute](../../tests/e2e/rute.spec.ts), [berkas](../../tests/e2e/berkas.spec.ts) |

## Kinerja

Tiga kali muat dengan cache kosong, layar 390×844, jaringan “Slow 4G” (1,47 Mbps, latensi 562,5 ms), prosesor diperlambat empat kali. Diukur pada build publik.

| Halaman | Transfer | LCP tiap percobaan | LCP median | CLS | Hasil |
| --- | --- | --- | --- | --- | --- |
| `/` | 614 KB | 1.656, 1.644, 1.672 ms | 1.656 ms | 0 | Lulus |
| `/program/P01` | 239 KB | 1.536, 1.540, 1.540 ms | 1.540 ms | 0 | Lulus |
| `/tim/M01` | 240 KB | 1.548, 1.552, 1.548 ms | 1.548 ms | 0 | Lulus |

| Lintasan 20 detik, beranda sampai Sumare | Median | 5% bingkai paling lambat | Mode di akhir |
| --- | --- | --- | --- |
| 390×844, kerapatan piksel 3, prosesor diperlambat 4 kali | 119 fps | 60 fps | 3D tetap aktif |
| 1440×900, kerapatan piksel 2 | 63 fps | 41 fps | 3D tetap aktif |

Layar lebar pernah mencapai 119 fps. Saat angkanya turun, laptop sedang dibebani proses sistem lain, dan situs contoh yang tidak memuat galeri juga mendapat 61 fps. Transfer beranda berkisar 610 sampai 880 KB, tergantung berkas yang sempat dimuat selama pengukuran.

Batasnya 1,5 MB, 2,5 detik, CLS 0,1 dan 30 fps. Laju bingkai di atas memakai GPU laptop, jadi **tidak mewakili ponsel**. Perlambatan prosesor hanya meniru sebagian beban.

Yang juga terbukti otomatis: kualitas gambar turun lalu beralih ke poster saat laju bingkai rendah, dan render berhenti ketika tab tersembunyi atau panel terbuka.

## Persyaratan mutu

| Kode | Hasil | Catatan |
| --- | --- | --- |
| NFR01 | Lulus di simulasi | Persentil 75 untuk LCP, CLS dan INP menunggu data pengunjung nyata. |
| NFR02 | Belum lulus | Perlu lintasan 20 detik di ponsel uji. |
| NFR03 | Sebagian | Lebar 360, 390, 768 dan 1440 px bersih di tiga peramban desktop. Teks 200% baru diuji di Chromium. |
| NFR04 | Sebagian | Pemeriksaan axe WCAG 2.2 AA tanpa pelanggaran. Kontras setiap baris teks di atas gambar diukur dari piksel. Pembaca layar belum dicoba orang. |
| NFR05 | Lulus | HTML, JSON, gambar, PDF, source map dan sitemap diperiksa setiap build. |
| NFR06 | Lulus di simulasi lokal | Versi baru dipasang, izin satu foto dan satu potret dicabut, lalu versi lama dibangun ulang dengan data terbaru. Versi lama kembali, sedangkan foto, potret dan keterangannya tetap hilang (404). Mengunggah ulang folder `dist` lama mengembalikan keduanya, jadi jangan dilakukan. Hosting dan cache CDN belum diuji. |

## Yang belum diuji

| Uji | Cara menjalankan | Lulus bila |
| --- | --- | --- |
| Ponsel: Safari iOS dan Chrome Android | Buka pratinjau, gulir dari beranda sampai Sumare selama 20 detik, putar layar, besarkan teks | Median 30 fps atau lebih, tidak ada teks terpotong, bab tidak berpindah saat layar diputar |
| Titik kendali lapangan (AT07, GIS05) | Ukur sedikitnya tiga titik GPS tersebar per desa. Tetapkan toleransi sebelum membandingkan. | Simpangan tiap titik di bawah toleransi. Catat di `titikKendali` pada `geo/manifest.ts`. |
| Pembaca layar | VoiceOver, TalkBack dan NVDA: dari beranda ke P01, lalu ke satu anggota | Judul, status, panel dan jumlah hasil terbaca benar |
| Uji pengguna dari PRD | Lima orang di luar tim: temukan P01, bedakan dua catatan P03, temukan satu anggota, temukan kontak mitra | Empat dari lima orang selesai dalam 60 detik per tugas |
| Hosting | Unggah pratinjau tertutup, buka alamat yang tidak ada, cabut satu izin, bersihkan cache | Halaman 404 tampil, alamat foto lama tidak bisa dibuka |

## Mengulang uji

```bash
npx playwright install chromium firefox webkit   # sekali saja
npm test
npm run build:pratinjau && npm run ukur -- dist/pratinjau
```

Hasil terakhir:

- Jalur ringan: 219 lulus, 0 gagal, 8 dilewati. Yang dilewati adalah uji teks 200% di Firefox dan WebKit, karena setelan itu hanya bisa diatur lewat Chromium.
- 3D: 20 dari 20 lulus.
- Unit: 53 dari 53 lulus. Enam di antaranya memeriksa data asli dan hanya berjalan bila `content/private/` tersedia.

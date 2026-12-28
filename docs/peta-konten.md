# Peta konten dan aset yang belum tersedia

## Isi tiap bab

Persentase adalah letak bab di lintasan cerita. Teks tetap berada di `components/Story.tsx` dan `components/Partners.tsx`; selebihnya berasal dari `data.json`.

| Bab | Alamat | Bagian cerita | Pesan | Tindakan utama | Data yang dipakai |
| --- | --- | --- | --- | --- | --- |
| Beranda | `/` | 0–12% | Siapa kami dan di mana | Mulai pelayaran, Lihat program | `brand`, `period` |
| Tentang | `/#tentang` | 12–23% | Bahari Terjaga, Masyarakat Berdaya, Pesisir Sejahtera | Lanjut ke peta | Tetap: tema utama dan penjelasan KKN-PPM UGM |
| Peta | `/#peta` | 23–34% | Satu pesisir, dua desa | Pilih desa | Jumlah program per desa, `manifest.json` |
| Tapandullu | `/#tapandullu` | 34–48% | Letak, gambaran, hal menarik, dan peta berlapis | Semua program Tapandullu | `PROFILE` di `components/Story.tsx` (monografi IPB 2022), `public/geo/tapandullu-*`, `media` desa itu |
| Sumare | `/#sumare` | 48–62% | Letak, gambaran, hal menarik, dan peta berlapis | Semua program Sumare | `PROFILE` di `components/Story.tsx` (monografi IPB 2022), `public/geo/sumare-*`, `media` desa itu |
| Tim | `/#tim` | 62–78% | Kelompok menurut divisi | Buka anggota | `members` |
| Dokumentasi | `/#dokumentasi` | 78–89% | Catatan perjalanan | Buka foto, atau lihat rencana program | `media` |
| Mitra | `/#mitra` | 89–96% | Mari bekerja sama | Unduh proposal (nonaktif sampai berkasnya ada), atau hubungi tim | `supports`, `proposalUrl`, `contactUrl`, `socials` |
| Senja | `/#senja` | 96–100% | Terima kasih | Ulangi perjalanan | Kredit peta, `contactUrl`, `socials` |

Halaman mandiri: `/program`, `/kalender`, `/program/P03?desa=sumare`, `/tim/M15` dan 404.

## Aset dan data yang belum tersedia

| Yang kurang | Yang tampil sekarang | Yang diperlukan |
| --- | --- | --- |
| Foto anggota | Inisial di tubuh ilustrasi | Potongan kepala tanpa latar dan izin tertulis tiap orang |
| Peran dan foto yang belum lengkap | Kelompok “Anggota” dan inisial nama | Peran dan foto anggota yang tersisa |
| Jadwal resmi | Contoh jadwal dengan pemberitahuan | Tanggal yang disepakati dengan kedua desa |
| Izin nama anggota | Nama hanya ada di pratinjau | Persetujuan tiap orang di `register.json` |
| Foto bersama dan foto kegiatan | Sampul “Catatan perjalanan” dan penjelasan | Foto, keterangan, tanggal, kredit dan izin |
| Rencana rinci program | Bagian kosong disembunyikan | Tujuan, kebutuhan, rencana, sasaran, jadwal dan target per desa |
| Penanggung jawab program | Tidak ditampilkan | Penetapan tim dan izin orangnya |
| Proposal kerja sama | Tautan ke deskripsi program | PDF versi publik tanpa anggaran dan data pribadi |
| Mitra dan logo | Dua belas ruang bergaris putus dalam tiga ukuran, sebelum kaki halaman (`partners`) | Konfirmasi kemitraan dan izin memakai logo |
| Bentuk dukungan (opsional) | Disembunyikan | Diisi bila tim ingin menawarkannya |
| Narasi P19 | Ditahan dari versi publik | Konfirmasi tim, lalu `needsReview: false` |
| Titik kendali lapangan | Penanda tingkat wilayah | Sedikitnya tiga titik GPS tersebar per desa |
| Pustaka rumah | Atap dan warna ilustratif | Foto lapangan bentuk atap, bahan dan warna |
| DEMNAS dan garis pantai BIG | Copernicus DEM dan OpenStreetMap | Unduhan resmi dan pemeriksaan hak pakai |
| Adegan sumur dan mangrove | Tidak digambar | Foto rujukan dari lapangan |
| Rujukan pinisi setempat | Proporsi umum pinisi Sulawesi Selatan | Foto atau ukuran kapal rujukan |

## Keputusan yang menunggu tim

1. Isi profil desa. Perlu dibaca perangkat desa, terutama letak Pantai Tapandullu: media menempatkannya di desa yang berbeda, jadi belum ditulis.
2. Daftar mitra yang sudah dikonfirmasi dan izin memakai logonya.
3. Alamat situs dan tempat hosting.
4. Siapa yang memeriksa izin untuk tiap subunit sebelum rilis.

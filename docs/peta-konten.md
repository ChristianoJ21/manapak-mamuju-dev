# Peta konten dan aset yang belum tersedia

## Isi tiap bab

Persentase adalah letak bab di lintasan cerita. Teks tetap berada di `components/Story.tsx` dan `components/Partners.tsx`; selebihnya berasal dari `data.json`.

| Bab | Alamat | Bagian cerita | Pesan | Tindakan utama | Data yang dipakai |
| --- | --- | --- | --- | --- | --- |
| Beranda | `/` | 0–12% | Siapa kami dan di mana | Mulai pelayaran, Lihat program | `brand`, `period` |
| Tentang | `/#tentang` | 12–23% | Dua Desa, Satu Perjalanan | Lanjut ke peta | Jumlah anggota dan program per klaster |
| Peta | `/#peta` | 23–34% | Satu pesisir, dua desa | Pilih desa | Jumlah program per desa, `manifest.json` |
| Tapandullu | `/#tapandullu` | 34–48% | Apa yang ingin dijaga bersama warga | Semua program Tapandullu | `highlights.Tapandullu` |
| Sumare | `/#sumare` | 48–62% | Mengenali risiko lereng dan laut | Semua program Sumare | `highlights.Sumare` |
| Tim | `/#tim` | 62–78% | Dua subunit | Buka anggota | `members` |
| Dokumentasi | `/#dokumentasi` | 78–89% | Catatan perjalanan | Buka foto, atau lihat rencana program | `media` |
| Mitra | `/#mitra` | 89–96% | Mari bekerja sama | Unduh proposal, atau baca deskripsi program | `supports`, `partners`, `proposalUrl`, `contactUrl` |
| Senja | `/#senja` | 96–100% | Terima kasih | Ulangi perjalanan | Kredit peta, `contactUrl` |

Halaman mandiri: `/program`, `/program/P03?desa=sumare`, `/tim/M15` dan 404.

## Aset dan data yang belum tersedia

| Yang kurang | Yang tampil sekarang | Yang diperlukan |
| --- | --- | --- |
| Foto anggota | Inisial di tubuh ilustrasi | Potongan kepala tanpa latar dan izin tertulis tiap orang |
| Izin nama anggota | Nama hanya ada di pratinjau | Persetujuan tiap orang di `register.json` |
| Foto bersama dan foto kegiatan | Sampul “Catatan perjalanan” dan penjelasan | Foto, keterangan, tanggal, kredit dan izin |
| Rencana rinci program | Bagian kosong disembunyikan | Tujuan, kebutuhan, rencana, sasaran, jadwal dan target per desa |
| Penanggung jawab program | Tidak ditampilkan | Penetapan tim dan izin orangnya |
| Proposal kerja sama | Tautan ke deskripsi program | PDF versi publik tanpa anggaran dan data pribadi |
| Kontak resmi | “Kontak resmi ditampilkan setelah disahkan” | Satu alamat resmi yang disahkan tim |
| Mitra dan logo | Disembunyikan | Konfirmasi kemitraan dan izin memakai logo |
| Bentuk dukungan | Tiga usulan, hanya di pratinjau | Persetujuan atau perbaikan tim untuk D1–D3 |
| Narasi P19 | Ditahan dari versi publik | Konfirmasi tim, lalu `needsReview: false` |
| Titik kendali lapangan | Penanda tingkat wilayah | Sedikitnya tiga titik GPS tersebar per desa |
| Pustaka rumah | Atap dan warna ilustratif | Foto lapangan bentuk atap, bahan dan warna |
| DEMNAS dan garis pantai BIG | Copernicus DEM dan OpenStreetMap | Unduhan resmi dan pemeriksaan hak pakai |
| Adegan sumur dan mangrove | Tidak digambar | Foto rujukan dari lapangan |
| Rujukan pinisi setempat | Proporsi umum pinisi Sulawesi Selatan | Foto atau ukuran kapal rujukan |

## Keputusan yang menunggu tim

1. Program sorotan tiap desa. Sekarang memakai contoh dari dokumen perencanaan.
2. Isi D1–D3 di bab Mitra.
3. Alamat situs dan tempat hosting.
4. Siapa yang memeriksa izin untuk tiap subunit sebelum rilis.

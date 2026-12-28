'use client'
// Sembilan bab sebagai HTML biasa. Poster dan kanvas hanya latar di belakangnya.
import dynamic from 'next/dynamic'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { VILLAGES, type Media, type PublicContent, type Village } from '@/lib/content/public.ts'
import { usePanelAddress } from '@/lib/riwayat.ts'
import type { ChapterId } from '@/lib/story/chapters.ts'
import { journey } from '@/lib/story/journey.ts'
import { span } from '@/lib/teks.ts'
import { useJourney } from '@/lib/story/useJourney.ts'
import { useRenderer } from '@/lib/story/useRenderer.ts'
import { Album } from './Album'
import { Contacts } from './Contacts'
import { Gallery } from './Gallery'
import { MapCredit, MapInfo } from './MapInfo'
import { Institutions, LINKS } from './Header'
import { RendererToggle } from './Kendali'
import { PanelHost } from './Panel'
import { Partners, Sponsors } from './Partners'
import { Poster } from './Poster'
import { TeamPortraits } from './TeamPortraits'
import { VillageLayers } from './VillageLayers'

const GeoScene = dynamic(() => import('./GeoScene'), { ssr: false })

/** Jaringan atau GPU gagal: kembali ke jalur ringan, isi tidak terganggu. */
class Safe extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

const Title = ({ id, children, top }: { id: string; children: ReactNode; top?: boolean }) => {
  const Tag = top ? 'h1' : 'h2'
  return (
    <Tag id={`judul-${id}`} tabIndex={-1}>
      {children}
    </Tag>
  )
}
/** `langit` dan `laut`: teks berdiri di atas adegan. `layar`: teks di atas kain layar yang tidak tembus. */
const Chapter = ({ id, on, children }: { id: ChapterId; on: 'langit' | 'laut' | 'layar'; children: ReactNode }) => (
  <section id={id} className="bab" data-latar={on} aria-labelledby={`judul-${id}`}>
    <Poster id={id} />
    <div className="isi">{children}</div>
  </section>
)
const count = (n: number, noun: string) => `${n.toLocaleString('id-ID')} ${noun}`

/** Angka dan batas dari monografi Data Desa Presisi IPB, pendataan 2022. Letak Pantai Tapandullu tidak ditulis: sumbernya berselisih desa. */
const PROFILE: Record<Village, { about: string; place: string; size: string; facts: string; source: string }> = {
  Tapandullu: {
    about: 'Desa pesisir yang langsung menanjak ke perbukitan. Rumah warga menyebar di antara kebun campuran, kelapa dan jati.',
    place: 'Kecamatan Simboro, Kabupaten Mamuju. Selat Makassar di barat, Sumare di utara dan timur, Tappalang Barat di selatan.',
    size: '654 hektar, 4 dusun, 213 keluarga, 731 jiwa.',
    facts: 'Hutan menutupi sekitar 65% desa, dengan lereng curam hingga 450 meter. Di pesisirnya tumbuh hampir 9 hektar mangrove.',
    source: 'https://repository.ipb.ac.id/handle/123456789/117041',
  },
  Sumare: {
    about: 'Desa pesisir yang menghadap Selat Makassar, bertetangga dengan Tapandullu dan lebih dari dua kali luasnya.',
    place: 'Kecamatan Simboro, Kabupaten Mamuju. Tapandullu dan Selat Makassar di barat, Rangas di timur.',
    size: '1.492 hektar, 12 dusun, 692 keluarga, 2.498 jiwa.',
    facts: 'Nelayan adalah pekerjaan utama terbanyak. Warganya berasal dari 11 etnis, dan yang terbesar Mandar.',
    source: 'https://repository.ipb.ac.id/handle/123456789/116995',
  },
}

function VillageChapter({ village, media, animated }: { village: Village; media: Media[]; animated: boolean }) {
  const other = VILLAGES.find((v) => v !== village)!
  const low = village.toLowerCase() as Lowercase<Village>
  const { about, place, size, facts, source } = PROFILE[village]
  return (
    <Chapter id={low} on="laut">
      <Title id={low}>{village}</Title>
      <p className="kalimat">{about}</p>
      <dl className="profil-desa">
        <dt>Letak</dt>
        <dd>{place}</dd>
        <dt>Luas dan warga</dt>
        <dd>{size}</dd>
        <dt>Yang menarik</dt>
        <dd>{facts}</dd>
      </dl>
      <p className="sumber-desa">
        Sumber: <a href={source}>Monografi Desa {village}, IPB 2022</a>
      </p>
      <p className="aksi">
        <a className="tombol" href={`/program?desa=${low}`}>
          Semua program {village}
        </a>
      </p>
      <nav className="antar-desa" aria-label={`Pindah dari ${village}`}>
        <a href="/#peta">Kembali ke peta</a>
        <a href={`/#${low}`} aria-current="true">
          {village}
        </a>
        <a href={`/#${other.toLowerCase()}`}>{other}</a>
      </nav>
      <VillageLayers village={village} media={media} animated={animated} />
    </Chapter>
  )
}

export function Story({ content }: { content: PublicContent }) {
  const root = useRef<HTMLDivElement>(null)
  const { renderer, quality, message, ready, fail, slow } = useRenderer()
  const light = renderer === 'ringan'
  const { chapter, covered, goTo } = useJourney(root, !light)
  const panelOpen = usePanelAddress() !== ''
  const [hidden, setHidden] = useState(false)
  const [run, setRun] = useState(0)
  useEffect(() => {
    const check = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  const { members, programs, media } = content
  // Foto bersama pertama menjadi sampul Dokumentasi, yang kedua tampil di Tentang.
  const [together, crew] = media.filter((m) => m.kind === 'foto' && m.category === 'bersama')
  const inVillage = (v: Village) => programs.filter((p) => p.implementations.some((i) => i.village === v)).length
  const replay = () => {
    setRun((n) => n + 1) // memasang ulang tim dan galeri: filter galeri kembali kosong
    goTo('beranda')
  }

  return (
    <div className="cerita" ref={root} data-renderer={renderer}>
      <div className="panggung" aria-hidden>
        {(renderer === 'memuat' || renderer === 'interaktif') && (
          <div className="kanvas" data-siap={renderer === 'interaktif' || undefined}>
            <Safe onError={fail}>
              <GeoScene chapter={chapter} quality={quality} paused={panelOpen || hidden || covered} onReady={ready} onSlow={slow} onLost={fail} />
            </Safe>
          </div>
        )}
        <div className="penanda" hidden={renderer !== 'interaktif'}>
          {VILLAGES.map((v) => (
            <a key={v} ref={(el) => void (journey.marks[v] = el)} href={`/#${v.toLowerCase()}`} tabIndex={-1}>
              {v}
            </a>
          ))}
        </div>
      </div>

      <main id="isi">
        <Chapter id="beranda" on="langit">
          <div>
            <Title id="beranda" top>
              <img src="/aset/logo-gelap.svg" alt="" width={1812} height={482} fetchPriority="high" />
              <span className="khusus-pembaca">{content.brand}</span>
            </Title>
            <p className="anak-judul">Dua desa, satu perjalanan.</p>
            <p className="lokasi">
              {content.period} bersama warga Tapandullu dan Sumare, Kecamatan Simboro, Kabupaten Mamuju, Sulawesi Barat.
            </p>
          </div>
          <p className="aksi">
            <a className="tombol" href="/#tentang" data-halus>
              Mulai pelayaran
            </a>
            <a className="tombol tombol--gelap" href="/program">
              Lihat program
            </a>
          </p>
        </Chapter>

        <Chapter id="tentang" on="layar">
          <Title id="tentang">Bahari Terjaga, Masyarakat Berdaya, Pesisir Sejahtera</Title>
          <p className="tema">
            Pemberdayaan Masyarakat Pesisir Berbasis Potensi Lokal melalui Penguatan Ekonomi, Peningkatan Kualitas Hidup, dan Mitigasi Bencana di Desa Sumare dan Desa Tapandullu, Kecamatan Simboro, Kabupaten Mamuju,
            Provinsi Sulawesi Barat
          </p>
          {crew && (
            <figure className="foto-tentang">
              <img src={crew.src} alt={crew.alt} style={{ aspectRatio: crew.ratio ?? undefined }} loading="lazy" decoding="async" />
              <figcaption>
                {crew.caption} {span(crew.date, crew.until)}. Foto: {crew.credit}.
              </figcaption>
            </figure>
          )}
          <h3>Apa itu KKN-PPM UGM?</h3>
          <p>
            Kuliah Kerja Nyata Pembelajaran Pemberdayaan Masyarakat dijalani setiap mahasiswa UGM. Mahasiswa tinggal dan bekerja bersama warga di berbagai daerah, dari Sabang sampai Merauke, dengan kegiatan yang disusun menurut
            kebutuhan warga dan mitra setempat.
          </p>
          <p>
            Asasnya tiga: pemberdayaan kepribadian, pengembangan kelembagaan, dan pemberdayaan masyarakat. Pada Periode II 2027, tim Manapak Mamuju menjalankannya di Tapandullu dan Sumare.
          </p>
          <p className="sumber-desa">
            Sumber: <a href="https://scs-cel.kkn.ugm.ac.id/frontpage/about-ugm-scs-cel/">SCS-CEL, Universitas Gadjah Mada</a>
          </p>
          <p className="aksi">
            <a className="tombol" href="/#peta" data-halus>
              Lanjut ke peta
            </a>
            <a className="tautan" href="/#tim">
              Kenali tim
            </a>
          </p>
        </Chapter>

        <Chapter id="peta" on="laut">
          <Title id="peta">Satu pesisir, dua desa</Title>
          <p className="kalimat">Pilih satu desa, atau terus menggulir menyusuri pantai dari Tapandullu ke Sumare.</p>
          <ul className="pilihan-desa">
            {VILLAGES.map((v) => (
              <li key={v}>
                <a href={`/#${v.toLowerCase()}`}>
                  <strong>{v}</strong>
                  {programs.length > 0 && <span>{count(inVillage(v), 'program')}</span>}
                </a>
              </li>
            ))}
          </ul>
          <MapInfo open={light} />
          <MapCredit />
        </Chapter>

        {VILLAGES.map((v) => (
          <VillageChapter key={v} village={v} media={media} animated={renderer === 'interaktif'} />
        ))}

        <div className="kertas">
          <section id="tim" className="bab-kertas bab-tim" aria-labelledby="judul-tim">
            <Poster id="tim" />
            <div className="jendela" aria-hidden />
            <div className="layar-kain" data-menutup>
              <div className="lebar">
                <Title id="tim">{members.length > 0 ? `Kenali ${count(members.length, 'anggota')} tim` : 'Tim kami'}</Title>
                <p className="kalimat">Ketuk wajah atau nama untuk melihat peran, bidang dan desa penempatannya.</p>
                <TeamPortraits key={run} members={members} animated={renderer === 'interaktif'} />
              </div>
            </div>
          </section>

          <section id="dokumentasi" className="bab-kertas" aria-labelledby="judul-dokumentasi">
            <div className="lebar dokumentasi">
              <Album together={together} animated={renderer === 'interaktif'} />
              <div>
                <Title id="dokumentasi">Catatan perjalanan</Title>
                <p className="kalimat">
                  {media.length > 0 ? 'Foto dan video dari persiapan dan kegiatan, dengan tanggal dan kreditnya.' : 'Dokumentasi akan ditambahkan setelah kegiatan berlangsung.'}
                </p>
                <p className="aksi">
                  <a className={media.length > 0 ? 'tautan' : 'tombol'} href="/program">
                    Lihat rencana program
                  </a>
                </p>
              </div>
              <Gallery key={run} content={content} animated={renderer === 'interaktif'} />
            </div>
          </section>
        </div>

        <Chapter id="mitra" on="layar">
          <Title id="mitra">{content.releasePhase === 'pasca' ? 'Terima kasih kepada semua pihak yang bekerja sama.' : 'Mari bekerja sama dengan warga pesisir Mamuju.'}</Title>
          <p className="kalimat">Mitra bisa mengikuti rencana, jadwal dan hasil setiap kegiatan per desa di situs ini.</p>
          <Partners content={content} />
        </Chapter>

        <Chapter id="senja" on="laut">
          <Title id="senja">Terima kasih sudah ikut menelusuri Tapandullu dan Sumare.</Title>
          <p className="aksi">
            <button type="button" className="tombol" onClick={replay}>
              Ulangi perjalanan
            </button>
          </p>
        </Chapter>
        <Sponsors content={content} />
      </main>

      <footer className="kaki">
        <div className="lebar kaki-isi">
          <div>
            <div className="kaki-merek">
              <img src="/aset/logo.svg" alt={content.brand} width={1812} height={482} loading="lazy" />
              <Institutions />
            </div>
            <p>{content.period}, Desa Tapandullu dan Desa Sumare, Kecamatan Simboro, Kabupaten Mamuju.</p>
          </div>
          <nav aria-labelledby="kaki-navigasi">
            <h2 id="kaki-navigasi">Navigasi</h2>
            <ul>
              <li>
                <a href="/#beranda">Beranda</a>
              </li>
              {LINKS.map(([id, href, label]) => (
                <li key={id}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2>Kontak</h2>
            <p className="kaki-letak">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                <path d="M12 21.5s7-6.300 7-11.500a7 7 0 0 0-14 0c0 5.200 7 11.500 7 11.500z" />
                <circle cx="12" cy="10" r="2.500" />
              </svg>
              Kecamatan Simboro, Kabupaten Mamuju, Provinsi Sulawesi Barat
            </p>
            {content.contactUrl && <a href={content.contactUrl}>Hubungi tim</a>}
            {content.socials.length > 0 && <Contacts socials={content.socials} />}
            {!content.contactUrl && content.socials.length === 0 && <p>Kontak resmi ditampilkan setelah disahkan.</p>}
          </div>
        </div>
        <div className="lebar kaki-akhir">
          <p>
            © {content.brand}, {content.period}
          </p>
          <RendererToggle />
        </div>
      </footer>

      <p role="status" className="kabar">
        {message}
      </p>
      <PanelHost content={content} />
    </div>
  )
}

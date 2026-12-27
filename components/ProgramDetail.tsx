// Isi rincian program, dipakai panel dan halaman mandiri. Hanya memakai data desa yang dipilih.
import { VILLAGES, type Implementation, type Outcome, type Program, type PublicContent } from '@/lib/content/public.ts'
import { date, number, programHref, span } from '@/lib/teks.ts'
import { Photo } from './Foto'
import { StatusTag } from './Status'

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div>
    <dt>{title}</dt>
    <dd>{children}</dd>
  </div>
)
const Outcomes = ({ outcome }: { outcome: Outcome }) => (
  <>
    <p>{outcome.summary}</p>
    {outcome.metrics.length > 0 && (
      <ul className="angka">
        {outcome.metrics.map((m) => (
          <li key={m.label}>
            <strong>{number(m.value)}</strong> {m.unit} <span>{m.label}</span>
          </li>
        ))}
      </ul>
    )}
  </>
)

type Props = { program: Program; desa: string | null; content: PublicContent; titleId: string; level: 1 | 2; inPanel?: boolean }
export function ProgramDetail({ program, desa, content, titleId, level, inPanel }: Props) {
  const Title = level === 1 ? 'h1' : 'h2'
  const choices = program.implementations.map((i) => i.village)
  // Program satu desa langsung memuat desanya. Yang dua desa menunggu pilihan pembaca.
  const village = !desa && choices.length === 1 ? choices[0] : VILLAGES.find((v) => v.toLowerCase() === desa?.toLowerCase())
  const active = program.implementations.find((i) => i.village === village)

  return (
    <article className="rincian">
      <p className="rincian-tema">{program.topic}</p>
      <Title id={titleId} tabIndex={-1}>
        {program.name}
      </Title>
      {program.held && <p className="catatan">Ditahan. Program ini tidak ikut terbit sampai narasinya dikonfirmasi.</p>}
      <p className="rincian-ringkas">{program.brief}</p>

      {desa && !active && <p className="catatan">Program ini belum tersedia untuk desa tersebut. Pilih desa yang tersedia.</p>}
      <nav className="pilih-desa" aria-label="Desa pelaksanaan">
        {!desa && !active && <p>Pilih desa untuk melihat rencananya.</p>}
        <ul>
          {choices.map((v) => (
            <li key={v}>
              <a id={`desa-${v.toLowerCase()}`} href={programHref(program.id, v)} data-tab={inPanel ? '' : undefined} aria-current={v === village ? 'true' : undefined}>
                {v}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {active && <VillageRecord key={active.village} program={program} record={active} content={content} />}
      <p className="rincian-kaki">
        <a href={village && active ? `/program?desa=${village.toLowerCase()}` : '/program'}>{active ? `Semua program ${active.village}` : 'Semua program'}</a>
      </p>
    </article>
  )
}

function VillageRecord({ program, record, content }: { program: Program; record: Implementation; content: PublicContent }) {
  const people = record.memberIds.flatMap((id) => content.members.find((m) => m.id === id) ?? [])
  const album = record.mediaIds.flatMap((id) => content.media.find((m) => m.id === id) ?? [])
  const { dates, point } = record
  return (
    <dl className="catatan-desa">
      <Section title="Status">
        <StatusTag status={record.status} /> di {record.village}
      </Section>
      {record.purpose && <Section title="Tujuan">{record.purpose}</Section>}
      {record.need && <Section title="Kebutuhan">{record.need}</Section>}
      {record.plan && <Section title="Rencana">{record.plan}</Section>}
      {record.audience && <Section title="Sasaran">{record.audience}</Section>}
      <Section title="Klaster">{program.clusters.join(', ')}</Section>
      {dates && (
        <Section title="Jadwal">
          {date(dates.start)}
          {dates.end && ` sampai ${date(dates.end)}`}
        </Section>
      )}
      <Section title="Lokasi">
        {point ? (
          <>
            {point.lat.toFixed(5)}, {point.lon.toFixed(5)} (ketelitian ±{number(point.accuracyM)} m, {point.source}, {date(point.surveyedAt)})
          </>
        ) : (
          `Desa ${record.village}, Kecamatan Simboro. Titik kegiatan ditampilkan setelah diverifikasi.`
        )}
      </Section>
      {record.target && (
        <Section title="Ditargetkan">
          <Outcomes outcome={record.target} />
        </Section>
      )}
      {record.result && (
        <Section title="Hasil">
          <Outcomes outcome={record.result} />
        </Section>
      )}
      {people.length > 0 && (
        <Section title="Penanggung jawab">
          <ul className="nama-nama">
            {people.map((m) => (
              <li key={m.id}>
                <a href={`/tim/${m.id}`} id={`pj-${m.id}`} data-panel>
                  {m.name}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {album.length > 0 && (
        <Section title="Album">
          <ul className="album-kecil">
            {album.map((m) => (
              <li key={m.id}>
                <figure>
                  {m.kind === 'foto' ? <Photo src={m.src} alt={m.alt} /> : <video src={m.src} controls preload="none" aria-label={m.alt} />}
                  <figcaption>
                    {m.caption} {span(m.date, m.until)}. {m.credit}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </dl>
  )
}

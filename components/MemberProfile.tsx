// Profil anggota, dipakai panel dan halaman mandiri. Yang belum disetujui tidak disebut sama sekali.
import type { Member, PublicContent } from '@/lib/content/public.ts'
import { programHref } from '@/lib/teks.ts'
import { Photo } from './Foto'

export const initial = (name: string) => name.trim().slice(0, 1).toUpperCase()

export function MemberProfile({ member, content, titleId, level }: { member: Member; content: PublicContent; titleId: string; level: 1 | 2 }) {
  const Title = level === 1 ? 'h1' : 'h2'
  const programs = content.programs.flatMap((p) => p.implementations.filter((i) => i.memberIds.includes(member.id)).map((i) => ({ p, village: i.village })))
  return (
    <article className="rincian profil">
      <div className="profil-wajah" data-klaster={member.cluster}>
        {member.portrait ? <Photo src={member.portrait} alt={`Foto ${member.name}`} loading="eager" /> : <span aria-hidden>{initial(member.name)}</span>}
      </div>
      <Title id={titleId} tabIndex={-1}>
        {member.name}
      </Title>
      <dl className="catatan-desa">
        {(member.role ?? member.division) && (
          <div>
            <dt>Peran</dt>
            <dd>{member.role ?? member.division}</dd>
          </div>
        )}
        <div>
          <dt>Penempatan</dt>
          <dd>Desa {member.village}</dd>
        </div>
        <div>
          <dt>Bidang</dt>
          <dd>{member.field}</dd>
        </div>
        <div>
          <dt>Klaster</dt>
          <dd>{member.cluster}</dd>
        </div>
        {programs.length > 0 && (
          <div>
            <dt>Program</dt>
            <dd>
              <ul className="nama-nama">
                {programs.map(({ p, village }) => (
                  <li key={p.id + village}>
                    <a href={programHref(p.id, village)} id={`prog-${p.id}-${village}`} data-panel>
                      {p.name}, {village}
                    </a>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
      <p className="rincian-kaki">
        <a href="/#tim">Daftar tim</a>
      </p>
    </article>
  )
}

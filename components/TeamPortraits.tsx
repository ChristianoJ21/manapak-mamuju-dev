'use client'
// Tiap kelompok peran datang dari sisi berbeda, lalu berfoto di depan layar. Bentuk formasi mengikuti jumlah data.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef } from 'react'
import { groupByRole, type Member } from '@/lib/content/public.ts'
import { Photo } from './Foto'
import { initial } from './MemberProfile'

gsap.registerPlugin(ScrollTrigger)

/** Tubuh ilustrasi netral: tiga variasi baju, warna mengikuti klaster. Kepala selalu dari data. */
function Bodies() {
  const base = (
    <>
      <path d="M45 98 43 150M75 98 77 150" stroke="var(--celana)" strokeWidth="19" strokeLinecap="round" />
      <path d="M33 158q0-10 10-10 9 0 10 10zM67 158q0-10 10-10 10 0 10 10z" fill="#052833" />
      <path d="M53-6h14v20H53z" fill="var(--kulit)" />
      <path d="M32 26 21 62 25 88" stroke="var(--baju)" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="25.500" cy="95" r="7" fill="var(--kulit)" />
      <path d="M60 10c-13 0-24 3-30 11-2 3 5 26 5 44 0 17-3 40-3 43 16 5 40 5 56 0 0-3-3-26-3-43 0-18 7-41 5-44-6-8-17-11-30-11z" fill="var(--baju)" />
    </>
  )
  return (
    <svg className="gudang" aria-hidden width="0" height="0">
      <defs>
        <g id="badan-0">
          {base}
          <path d="M44 11 40 107q-7-1-8-1 3-28 3-41 0-18-5-41 5-9 14-13zM76 11l4 96q7-1 8-1-3-28-3-41 0-18 5-41-5-9-14-13z" fill="var(--rompi)" />
          <path d="M42 70h-6v14h6zM78 70h6v14h-6z" fill="#fff" opacity=".28" />
        </g>
        <g id="badan-1">
          {base}
          <path d="M34 38q26 7 52 0M35 54q25 7 50 0M35 70q25 7 50 0M34 86q26 7 52 0" stroke="#fff" strokeOpacity=".5" strokeWidth="5" fill="none" />
        </g>
        <g id="badan-2">
          {base}
          <path d="M48 12 60 58 72 12" stroke="#fff9ec" strokeWidth="3" fill="none" />
          <rect x="50" y="56" width="20" height="26" rx="2" fill="#fff9ec" />
          <path d="M54 72h12M54 76h8" stroke="var(--celana)" strokeWidth="2" />
        </g>
        <g id="lengan">
          <path d="M88 26 101 4 103-24" stroke="var(--baju)" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="103.500" cy="-33" r="8" fill="var(--kulit)" />
        </g>
        <g id="lengan-turun">
          <path d="M88 26 99 62 95 88" stroke="var(--baju)" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="94.500" cy="95" r="7" fill="var(--kulit)" />
        </g>
      </defs>
    </svg>
  )
}

function Figure({ member, order }: { member: Member; order: number }) {
  // Variasi tetap mengikuti ID, jadi tidak berubah ketika susunan kelompok berganti.
  const look = [...member.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 3
  return (
    <li className="tokoh-tempat" style={{ '--i': order } as React.CSSProperties}>
      <button
        type="button"
        className="tokoh"
        id={`wajah-${member.id}`}
        data-panel
        data-href={`/tim/${member.id}`}
        data-klaster={member.cluster}
        aria-label={`${member.name}, ${member.role ?? member.division ? `${member.role ?? member.division}, ` : ''}${member.field}, penempatan ${member.village}`}
      >
        <svg className="tokoh-badan" viewBox="0 0 120 160" aria-hidden>
          <ellipse cx="60" cy="157" rx="40" ry="6" fill="#083849" opacity=".16" />
          <use href="#lengan-turun" className="lengan-diam" />
          <g className="lambai">
            <use href="#lengan" />
          </g>
          <use href={`#badan-${look}`} />
        </svg>
        <span className="tokoh-kepala">{member.portrait ? <Photo src={member.portrait} alt="" /> : initial(member.name)}</span>
        <span className="tokoh-nama">{member.name}</span>
      </button>
    </li>
  )
}

export function TeamPortraits({ members, animated }: { members: Member[]; animated: boolean }) {
  const frame = useRef<HTMLDivElement>(null)
  const groups = groupByRole(members)

  useEffect(() => {
    if (!animated) return
    const context = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.rombongan').forEach((group, i) => {
        const side = i % 2 ? 1 : -1
        gsap.from(group.querySelectorAll('.tokoh-tempat'), {
          x: () => side * window.innerWidth * 0.55,
          y: -46,
          ease: 'none',
          stagger: { each: 0.07, from: side < 0 ? 'end' : 'start' },
          scrollTrigger: { trigger: group, start: 'top 96%', end: 'top 45%', scrub: true },
        })
      })
    }, frame)
    return () => context.revert()
  }, [animated])

  if (members.length === 0) return <p className="kosong">Nama anggota ditampilkan di sini setelah masing-masing menyetujuinya.</p>

  let order = 0
  return (
    <div className="tim-isi">
      <Bodies />
      <div className="formasi" ref={frame} style={{ '--n': members.length } as React.CSSProperties}>
        {groups.map(({ role, people }) => (
          <section key={role} className="rombongan" data-peran={role} aria-label={role}>
            <h3>{role}</h3>
            <ul>
              {people.map((m) => (
                <Figure key={m.id} member={m} order={order++} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="keterangan">Tubuh dan baju digambar sebagai ilustrasi.</p>
    </div>
  )
}

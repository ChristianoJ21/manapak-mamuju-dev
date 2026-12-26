'use client'
// Katalog program. Filter desa, tema, klaster dan status hidup di URL; pencarian nama hanya lokal.
import { useEffect, useMemo, useState } from 'react'
import { CLUSTERS, filterPrograms, NO_PROGRAM_FILTERS, parseProgramFilters, programFiltersToQuery, slug, STATUSES, TOPICS, VILLAGES, type ProgramFilters, type PublicContent } from '@/lib/content/public.ts'
import { pushUrl, rememberPlace, replaceUrl, saved, useAddress } from '@/lib/riwayat.ts'
import { programHref, STATUS_LABEL } from '@/lib/teks.ts'
import { PanelHost } from './Panel'
import { StatusTag } from './Status'

const FIELDS = [
  ['desa', 'Desa', 'Semua desa', VILLAGES],
  ['tema', 'Tema', 'Semua tema', TOPICS],
  ['klaster', 'Klaster', 'Semua klaster', CLUSTERS],
  ['status', 'Status', 'Semua status', STATUSES],
] as const

export function ProgramExplorer({ content }: { content: PublicContent }) {
  const address = useAddress()
  const [q, setQ] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  // Saat panel terbuka alamatnya milik panel; daftar di belakang tetap memakai filter terakhir.
  useEffect(() => {
    if (address.startsWith('/program/') || !address.startsWith('/program')) return
    setQuery(address.split('?')[1] ?? '')
  }, [address])
  const { filters, invalid } = useMemo(() => parseProgramFilters(new URLSearchParams(query)), [query])
  const active: ProgramFilters = { ...filters, q }
  const results = filterPrograms(content.programs, active)
  const filtered = !!programFiltersToQuery(filters) || q.trim() !== ''

  useEffect(() => rememberPlace(() => ({ filters: { ...filters, q } })), [filters, q])
  useEffect(() => {
    const before = saved().filters as { q?: string } | undefined
    if (before?.q) setQ(before.q)
    const { scrollY } = saved()
    if (scrollY) requestAnimationFrame(() => window.scrollTo({ top: scrollY, behavior: 'instant' }))
  }, [])
  useEffect(() => {
    if (!invalid.length) return
    setNotice(`Filter tidak dikenal dihapus: ${invalid.join(', ')}.`)
    // Setelah semua efek selesai, supaya Next sempat memasang pengelola riwayatnya.
    queueMicrotask(() => replaceUrl(`/program${programFiltersToQuery(filters)}`))
  }, [invalid, filters])

  const change = (next: ProgramFilters) => {
    setNotice('')
    pushUrl(`/program${programFiltersToQuery(next)}`)
  }
  const reset = () => {
    setQ('')
    change(NO_PROGRAM_FILTERS)
    document.getElementById('cari-program')?.focus()
  }

  return (
    <>
      <form className="saringan" role="search" aria-label="Saring program" onSubmit={(e) => e.preventDefault()}>
        <label className="saringan-cari">
          Cari nama program
          <input id="cari-program" type="search" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </label>
        {FIELDS.map(([key, label, all, options]) => (
          <label key={key}>
            {label}
            <select id={`filter-${key}`} value={filters[key] ? slug(filters[key]) : ''} onChange={(e) => change({ ...filters, q, [key]: options.find((o) => slug(o) === e.target.value) ?? null })}>
              <option value="">{all}</option>
              {options.map((o) => (
                <option key={o} value={slug(o)}>
                  {key === 'status' ? STATUS_LABEL[o as keyof typeof STATUS_LABEL] : o}
                </option>
              ))}
            </select>
          </label>
        ))}
      </form>

      <div className="hasil-saring">
        <p role="status">
          {notice && `${notice} `}
          {results.length} program{filters.desa && ` di ${filters.desa}`}
        </p>
        {filtered && (
          <button type="button" className="tombol-teks" onClick={reset}>
            Hapus filter
          </button>
        )}
      </div>

      {content.programs.length === 0 ? (
        <p className="kosong">Program ditampilkan di sini setelah disetujui untuk dipublikasikan.</p>
      ) : results.length === 0 ? (
        <p className="kosong">Tidak ada program yang cocok dengan pencarian dan filter ini.</p>
      ) : (
        TOPICS.filter((t) => results.some((p) => p.topic === t)).map((topic) => (
          <section key={topic} className="kelompok" aria-labelledby={`tema-${slug(topic)}`}>
            <h2 id={`tema-${slug(topic)}`}>{topic}</h2>
            <ul>
              {results
                .filter((p) => p.topic === topic)
                .map((p) => {
                  const shown = p.implementations.filter((i) => (!filters.desa || i.village === filters.desa) && (!filters.status || i.status === filters.status))
                  return (
                    <li key={p.id} className="baris-program">
                      <h3>
                        <a id={`buka-${p.id}`} href={programHref(p.id, shown.length === 1 ? shown[0].village : null)} data-panel>
                          {p.name}
                        </a>
                      </h3>
                      <p>{p.brief}</p>
                      <ul className="baris-desa">
                        {shown.map((i) => (
                          <li key={i.village}>
                            <a id={`buka-${p.id}-${i.village}`} href={programHref(p.id, i.village)} data-panel aria-label={`${p.name} di ${i.village}, ${STATUS_LABEL[i.status]}`}>
                              {i.village}
                            </a>
                            <StatusTag status={i.status} />
                          </li>
                        ))}
                      </ul>
                      <p className="baris-klaster">
                        {p.clusters.join(', ')}
                        {p.held && <span className="status" data-status="batal">Ditahan</span>}
                      </p>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))
      )}
      <PanelHost content={content} />
    </>
  )
}

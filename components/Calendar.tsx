'use client'
import { useEffect, useState } from 'react'
import { monthsOf, type Event } from '@/lib/content/public.ts'
import { span } from '@/lib/teks.ts'

const WEEK = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Satu bulan sekali tampil. Rincian acara muncul di dekat acaranya setelah diketuk. */
export function Calendar({ events }: { events: Event[] }) {
  const months = monthsOf(events)
  const [at, setAt] = useState(0)
  // Selama kegiatan berlangsung, kalender terbuka di bulan berjalan.
  useEffect(() => {
    const now = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Makassar' }).slice(0, 7)
    setAt(Math.max(0, months.findIndex((m) => m.key === now)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!months.length) return <p className="kosong">Jadwal ditampilkan di sini setelah disepakati bersama warga.</p>
  const { key, weeks } = months[at]

  return (
    <>
      {events.some((e) => e.sample) && (
        <p className="catatan">
          <strong>Ini contoh jadwal.</strong> Tanggal dan acaranya belum resmi, dan akan diganti setelah disepakati bersama warga.
        </p>
      )}
      <section className="bulan" aria-labelledby="nama-bulan">
        <div className="bulan-kepala">
          <button type="button" aria-label="Bulan sebelumnya" disabled={at === 0} onClick={() => setAt(at - 1)}>
            ←
          </button>
          <h2 id="nama-bulan" aria-live="polite">
            {monthName.format(new Date(`${key}-01T00:00:00Z`))}
          </h2>
          <button type="button" aria-label="Bulan berikutnya" disabled={at === months.length - 1} onClick={() => setAt(at + 1)}>
            →
          </button>
          <ul className="kalender-kunci" aria-label="Warna menurut desa">
            <li data-desa="Tapandullu">Tapandullu</li>
            <li data-desa="Sumare">Sumare</li>
            <li>Kedua desa</li>
          </ul>
        </div>
        <table className="kisi" key={key}>
          <thead>
            <tr>
              {WEEK.map((d) => (
                <th key={d} scope="col">
                  <abbr title={d}>{d.slice(0, 3)}</abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, w) => (
              <tr key={w}>
                {week.map((day, d) => (
                  <td key={d} style={{ '--i': w * 7 + d } as React.CSSProperties}>
                    {day && <span className="kisi-tanggal">{+day.slice(8)}</span>}
                    {day &&
                      events
                        .filter((e) => e.start <= day && e.end >= day)
                        .map((e) => {
                          // Hari lanjutan tetap bisa diketuk, tetapi papan ketik dan pembaca layar cukup bertemu acaranya sekali per baris.
                          const next = e.start !== day && week[d - 1]
                          return (
                            <button
                              key={e.id}
                              type="button"
                              className="kisi-acara"
                              popoverTarget={`acara-${e.id}`}
                              data-desa={e.village ?? undefined}
                              data-awal={e.start === day || undefined}
                              data-akhir={e.end === day || undefined}
                              tabIndex={next ? -1 : undefined}
                              aria-hidden={next ? true : undefined}
                            >
                              {!next && <span>{e.title}</span>}
                            </button>
                          )
                        })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="keterangan">Ketuk acara untuk membaca keterangannya.</p>
        {events
          .filter((e) => e.start.slice(0, 7) <= key && e.end.slice(0, 7) >= key)
          .map((e) => (
            <div key={e.id} id={`acara-${e.id}`} popover="auto" role="dialog" aria-labelledby={`judul-${e.id}`} className="acara" data-desa={e.village ?? undefined}>
              <button type="button" className="acara-tutup" popoverTarget={`acara-${e.id}`} popoverTargetAction="hide" aria-label="Tutup">
                ×
              </button>
              <h3 id={`judul-${e.id}`}>{e.title}</h3>
              <p className="acara-tanggal">{span(e.start, e.end)}</p>
              <p>{e.village ? `Desa ${e.village}` : 'Desa Tapandullu dan Sumare'}</p>
              <p className="acara-isi">{e.note ?? 'Keterangan menyusul.'}</p>
              {e.sample && <p className="acara-contoh">Contoh</p>}
            </div>
          ))}
      </section>
    </>
  )
}

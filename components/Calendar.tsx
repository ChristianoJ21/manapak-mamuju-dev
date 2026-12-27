// Kisi per bulan untuk melihat sebaran, daftar di sampingnya untuk membaca rinciannya.
import { monthsOf, type Activity, type Event } from '@/lib/content/public.ts'
import { span } from '@/lib/teks.ts'

const WEEK = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function Weeks({ plan }: { plan: Activity[] }) {
  const last = Math.max(...plan.flatMap((a) => a.weeks))
  return (
    <section aria-labelledby="rencana-mingguan">
      <h2 id="rencana-mingguan">Rencana per minggu</h2>
      <p className="kalimat">Urutan kegiatan menurut proposal. Tanggal dan desanya ditetapkan kemudian bersama warga.</p>
      <ol className="mingguan">
        {Array.from({ length: last }, (_, i) => i + 1).map((week) => (
          <li key={week}>
            <h3>Minggu {week}</h3>
            <ul>
              {plan
                .filter((a) => a.weeks.includes(week))
                // Yang baru mulai minggu ini di atas, yang berlanjut menyusul.
                .sort((a, b) => Number(a.weeks[0] !== week) - Number(b.weeks[0] !== week))
                .map((a) => (
                  <li key={a.title} data-lanjut={a.weeks[0] !== week || undefined}>
                    {a.title}
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function Calendar({ events, plan }: { events: Event[]; plan: Activity[] }) {
  return (
    <>
      {plan.length > 0 && <Weeks plan={plan} />}
      <Months events={events} />
    </>
  )
}

function Months({ events }: { events: Event[] }) {
  if (!events.length) return <p className="kosong">Jadwal ditampilkan di sini setelah disepakati bersama warga.</p>
  const sample = events.some((e) => e.sample)
  return (
    <>
      <p className="kalimat">Kegiatan bersama warga Tapandullu dan Sumare, per bulan.</p>
      {sample && (
        <p className="catatan">
          <strong>Ini contoh jadwal.</strong> Tanggal dan acaranya belum resmi, dan akan diganti setelah disepakati bersama warga.
        </p>
      )}
      <ul className="kalender-kunci" aria-label="Warna menurut desa">
        <li data-desa="Tapandullu">Tapandullu</li>
        <li data-desa="Sumare">Sumare</li>
        <li>Kedua desa</li>
      </ul>
      {monthsOf(events).map(({ key, weeks }) => {
        const inMonth = events.filter((e) => e.start.slice(0, 7) <= key && e.end.slice(0, 7) >= key)
        return (
          <section key={key} className="bulan" aria-labelledby={`bulan-${key}`}>
            <h2 id={`bulan-${key}`}>{monthName.format(new Date(`${key}-01T00:00:00Z`))}</h2>
            <div className="bulan-isi">
              <table className="kisi">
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
                      {week.map((day, d) => {
                        const today = day ? events.filter((e) => e.start <= day && e.end >= day) : []
                        return (
                          <td key={d} data-ada={today.length > 0 || undefined} style={{ '--i': w * 7 + d } as React.CSSProperties}>
                            {day && <span className="kisi-tanggal">{+day.slice(8)}</span>}
                            {today.map((e) => (
                              <span key={e.id} className="kisi-acara" data-desa={e.village ?? undefined} data-lanjut={(e.start !== day && d > 0) || undefined}>
                                <span>{e.title}</span>
                              </span>
                            ))}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {inMonth.length > 0 ? (
                <ul className="acara">
                  {inMonth.map((e) => (
                    <li key={e.id} data-desa={e.village ?? undefined}>
                      <p className="acara-tanggal">{span(e.start, e.end)}</p>
                      <h3>{e.title}</h3>
                      <p>
                        {e.village ?? 'Tapandullu dan Sumare'}
                        {e.note && `. ${e.note}`}
                      </p>
                      {e.sample && <p className="acara-contoh">Contoh</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="kosong">Belum ada kegiatan bulan ini.</p>
              )}
            </div>
          </section>
        )
      })}
    </>
  )
}

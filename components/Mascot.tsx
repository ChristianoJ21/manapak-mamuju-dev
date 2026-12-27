'use client'
import { useState } from 'react'
import type { Mascot as Data } from '@/lib/content/public.ts'

/** Tokoh ilustrasi. Tiap ketukan mengganti gaya dan kalimatnya. */
export function Mascot({ mascot }: { mascot: Data }) {
  const [n, setN] = useState(0)
  return (
    <div className="maskot">
      <p className="maskot-kata" role="status">
        {mascot.lines[n % mascot.lines.length]}
      </p>
      <button type="button" onClick={() => setN(n + 1)} aria-label={`${mascot.name}, ganti gaya`}>
        <img key={n} src="/aset/orang-gaya.webp" alt="" width={866} height={1832} data-gaya={n % 3} loading="lazy" decoding="async" />
        <span>{mascot.name}</span>
      </button>
    </div>
  )
}

'use client'
import { useState } from 'react'

/** Foto yang gagal dimuat diganti teksnya, bukan ikon rusak. */
export function Photo({ src, alt, ...rest }: { src: string; alt: string; className?: string; loading?: 'eager' | 'lazy' }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <span className="foto-rusak">Foto tidak dapat dimuat. {alt}</span>
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      {...rest}
      ref={(el) => {
        if (el?.complete && el.naturalWidth === 0) setBroken(true) // gagal sebelum React siap
      }}
      onError={() => setBroken(true)}
    />
  )
}

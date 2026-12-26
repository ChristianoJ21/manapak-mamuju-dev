import type { ChapterId } from '@/lib/story/chapters.ts'

/** Gambar diam dari adegan yang sama. Menempel selama babnya dibaca, lalu diganti kanvas bila 3D siap. */
export function Poster({ id }: { id: ChapterId }) {
  const first = id === 'beranda'
  return (
    <picture className="latar" aria-hidden>
      {/* Jendela bab Tim lebih pendek dari layar, jadi gambar lebar sudah pas sejak tablet. */}
      <source media={id === 'tim' ? '(max-aspect-ratio: 3/4)' : '(max-aspect-ratio: 1/1)'} srcSet={`/poster/${id}-tinggi.webp`} />
      <img src={`/poster/${id}-lebar.webp`} alt="" loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : 'auto'} decoding={first ? 'sync' : 'async'} />
    </picture>
  )
}

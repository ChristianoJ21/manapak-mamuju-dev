'use client'
import type { Program, PublicContent } from '@/lib/content/public.ts'
import { useAddress } from '@/lib/riwayat.ts'
import { ProgramDetail } from './ProgramDetail'

/** Halaman mandiri. Desa dibaca dari URL, jadi tautan yang dibagikan dan muat ulang tetap menunjuk desa yang sama. */
export function ProgramPage({ program, content }: { program: Program; content: PublicContent }) {
  const desa = new URLSearchParams(useAddress().split('?')[1]).get('desa')
  return <ProgramDetail program={program} desa={desa} content={content} titleId="judul" level={1} />
}

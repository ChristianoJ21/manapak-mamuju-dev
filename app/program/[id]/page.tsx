import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProgramPage } from '@/components/ProgramPage'
import { loadContent, pageIds } from '@/lib/content/load.ts'

type Props = { params: Promise<{ id: string }> }
const find = async ({ params }: Props) => {
  const { id } = await params
  return loadContent().programs.find((p) => p.id === id)
}
export const dynamicParams = false
export const generateStaticParams = () => pageIds(loadContent().programs)

export async function generateMetadata(props: Props): Promise<Metadata> {
  const program = await find(props)
  return program ? { title: program.name, description: program.brief, alternates: { canonical: `/program/${program.id}` } } : {}
}

export default async function Page(props: Props) {
  const program = await find(props)
  if (!program) notFound()
  return (
    <main id="isi" className="halaman halaman--sempit">
      <a className="kembali" href="/program">
        Daftar program
      </a>
      <ProgramPage program={program} content={loadContent()} />
    </main>
  )
}

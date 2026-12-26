import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MemberProfile } from '@/components/MemberProfile'
import { loadContent, pageIds } from '@/lib/content/load.ts'

type Props = { params: Promise<{ id: string }> }
const find = async ({ params }: Props) => {
  const { id } = await params
  return loadContent().members.find((m) => m.id === id)
}
export const dynamicParams = false
export const generateStaticParams = () => pageIds(loadContent().members)

export async function generateMetadata(props: Props): Promise<Metadata> {
  const member = await find(props)
  return member ? { title: member.name, description: `${member.field}, klaster ${member.cluster}, subunit ${member.village}.`, alternates: { canonical: `/tim/${member.id}` } } : {}
}

export default async function Page(props: Props) {
  const member = await find(props)
  if (!member) notFound()
  return (
    <main id="isi" className="halaman halaman--sempit">
      <a className="kembali" href="/#tim">
        Daftar tim
      </a>
      <MemberProfile member={member} content={loadContent()} titleId="judul" level={1} />
    </main>
  )
}

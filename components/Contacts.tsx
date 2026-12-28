import type { Social } from '@/lib/content/public.ts'

const ICON: Record<Social['kind'], React.ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.200" />
      <circle cx="17.200" cy="6.800" r=".6" />
    </>
  ),
  tiktok: <path d="M13.500 3v12.200a3.700 3.700 0 1 1-3.700-3.700M13.500 3c.3 3 2.200 4.900 5.200 5.200" />,
  surel: <path d="M3 5.500h18v13H3zM3.500 6l8.500 7 8.500-7" />,
  telepon: (
    <>
      <path d="M3.200 20.800l1.300-4.500a8.900 8.900 0 1 1 3.300 3.200z" />
      <path d="M9.300 7.800l1.200 2.100-.9 1.200a6 6 0 0 0 3.300 3.300l1.200-.9 2.100 1.200c-.3 1.500-1.600 2-2.800 1.700a8 8 0 0 1-5.800-5.800c-.3-1.200.200-2.500 1.700-2.800z" />
    </>
  ),
}

export const Contacts = ({ socials }: { socials: Social[] }) => (
  <ul className="kontak">
    {socials.map((s) => (
      <li key={s.id}>
        <a href={s.href} rel={s.href.startsWith('https:') ? 'noreferrer' : undefined}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {ICON[s.kind]}
          </svg>
          <span>
            {s.kind === 'surel' ? s.value : s.kind === 'telepon' ? `${s.label} ${s.value}` : s.label}
            {s.kind === 'telepon' && <span className="khusus-pembaca"> lewat WhatsApp</span>}
          </span>
        </a>
      </li>
    ))}
  </ul>
)

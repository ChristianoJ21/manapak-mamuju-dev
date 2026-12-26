import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'export',
  // Setiap mode punya folder sendiri supaya pratinjau tidak pernah tercampur ke hasil publik.
  distDir: process.env.KELUARAN || '.next',
  images: { unoptimized: true },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
}
export default config

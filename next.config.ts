import type { NextConfig } from 'next'

const config: NextConfig = {
  // the share images read the font files at request time on Vercel
  outputFileTracingIncludes: { '/**': ['./assets/*.otf'] },
}
export default config

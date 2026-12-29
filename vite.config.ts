import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Changes whenever the saved data does. The page asks for its data with it, see `fetchJson`. */
function dataVersion(folder = join(import.meta.dirname, 'public/data')): string {
  const hash = createHash('sha256')
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.json')).sort()
  for (const file of files) hash.update(file).update(readFileSync(join(folder, file)))
  return hash.digest('hex').slice(0, 10)
}

export default defineConfig({
  // Relative, so the site works at tyriabuilds.com and at mewleafs.github.io/tyria-builds.
  base: './',
  define: { 'import.meta.env.DATA_VERSION': JSON.stringify(dataVersion()) },
  plugins: [react()],
})

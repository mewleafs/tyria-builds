import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative, so the site works at tyriabuilds.com and at mewleafs.github.io/tyria-builds.
  base: './',
  plugins: [react()],
})

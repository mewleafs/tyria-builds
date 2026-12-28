import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves the site from a folder named after the repository.
  base: '/tyria-builds/',
  plugins: [react()],
})

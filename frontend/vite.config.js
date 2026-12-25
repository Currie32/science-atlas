import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import firstPicture from './scripts/first-picture-plugin.mjs'

export default defineConfig({
  plugins: [react(), firstPicture()],
  server: {
    host: '127.0.0.1',
  },
})

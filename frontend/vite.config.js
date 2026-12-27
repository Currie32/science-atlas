import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import firstPicture from './scripts/first-picture-plugin.mjs'
import levelAhead from './scripts/level-ahead-plugin.mjs'

export default defineConfig({
  plugins: [react(), firstPicture(), levelAhead()],   // the order: the still picture is asked for first
  server: {
    host: '127.0.0.1',
  },
})

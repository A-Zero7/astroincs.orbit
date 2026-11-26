import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Strictly disable production source maps so DevTools cannot reconstruct the src/ tree
    sourcemap: false,
    reportCompressedSize: false,
  },
})

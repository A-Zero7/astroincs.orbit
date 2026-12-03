import { spawn, type ChildProcess } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

function isPortListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => {
      socket.destroy()
      resolve(false)
    })
  })
}

function avrCompilerDevPlugin(): Plugin {
  let compilerProc: ChildProcess | null = null
  return {
    name: 'orbit-avr-compiler-dev',
    configureServer(server) {
      if (process.env.VITEST) return
      const rootDir = path.dirname(fileURLToPath(import.meta.url))
      const serverScript = path.join(rootDir, 'compiler-service', 'server.mjs')
      void isPortListening(8787).then((listening) => {
        if (listening || compilerProc) return
        compilerProc = spawn(process.execPath, [serverScript], {
          cwd: rootDir,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        compilerProc.stdout?.on('data', (chunk: Buffer) => {
          server.config.logger.info(`[avr-compiler] ${chunk.toString().trim()}`)
        })
        compilerProc.stderr?.on('data', (chunk: Buffer) => {
          server.config.logger.warn(`[avr-compiler] ${chunk.toString().trim()}`)
        })
        compilerProc.once('exit', () => {
          compilerProc = null
        })
      })
      server.httpServer?.once('close', () => {
        if (compilerProc && !compilerProc.killed) {
          compilerProc.kill()
          compilerProc = null
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), avrCompilerDevPlugin()],
  build: {
    // Strictly disable production source maps so DevTools cannot reconstruct the src/ tree
    sourcemap: false,
    reportCompressedSize: false,
  },
})

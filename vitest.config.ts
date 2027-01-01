import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  define: { __BUILD_ID__: JSON.stringify('test') },
  test: {
    css: false,
    projects: [
      {
        // Every file still gets its own globals and modules, but workers are reused: creating a
        // browser page for each file took most of the time.
        extends: true,
        test: {
          name: 'app',
          environment: 'jsdom',
          pool: 'vmThreads',
          setupFiles: ['./src/test/setup.ts'],
          include: ['src/**/*.test.{ts,tsx}'],
        },
      },
      {
        // Server code: no browser around it, and real WebCrypto.
        extends: true,
        test: {
          name: 'server',
          environment: 'node',
          include: ['api/**/*.test.ts', 'worker/**/*.test.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/**/*.d.ts', 'src/sw.ts'],
      reporter: ['text-summary', 'lcov', 'html'],
    },
  },
})

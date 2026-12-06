import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Station 用户中心门户（:5174）——所有接口经 DubheHub 网关（:19080）进入。
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})

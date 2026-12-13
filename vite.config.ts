import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Station 用户中心门户（:5174）——所有接口经 DubheHub 网关（:19080）进入。
 *
 * 开发期走**同源代理**：浏览器只与 :5174 交互，`/gw/**` 转发到网关
 * （剥离前缀）——AS 会话 Cookie 落同源（免第三方 Cookie 限制），也免跨域预检；
 * SPA 路由（/login /callback /admin）留在本地，不与代理前缀撞名。
 * 生产构建则直连 `VITE_API_BASE_URL` 指定的网关地址。
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const gatewayTarget = env.VITE_DEV_PROXY_TARGET ?? 'http://127.0.0.1:19080'
  const proxied = {
    target: gatewayTarget,
    // 保留 Host（localhost:5174）——AS 的相对回跳（/oauth/authorize 等）留在同源
    changeOrigin: false,
    // 代理前缀 /gw 剥离后转发到网关：SPA 路由（/admin /login /callback）留在本地，
    // 不会被代理吞掉（否则整页跳转 /admin 会落到网关 404）。
    rewrite: (path: string) => path.replace(/^\/gw/, ''),
  }
  return {
    plugins: [react()],
    server: {
      allowedHosts: true,
      port: 5174,
      strictPort: true,
      proxy: {
        '/gw': proxied,
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})

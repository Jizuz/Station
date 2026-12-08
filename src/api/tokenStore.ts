/**
 * 令牌存储（task 13.5）。
 *
 * - **access 令牌**：tab 级会话存储（sessionStorage）——刷新页面不丢、登出即清；
 * - **refresh 令牌**：本地持久化（localStorage）——浏览器重启后可静默续期。
 *
 * 两者都不落 Cookie（避免 XSS 可读 HttpOnly 之外的口令面），且都可在登出时清空。
 */

/** access 令牌存储键（会话级）。 */
const ACCESS_KEY = 'station-access'
/** refresh 令牌存储键（持久化）。 */
const REFRESH_KEY = 'station-refresh'

/** 无 Web Storage 环境（SSR / 单测）时的内存兜底。 */
const fallbackSession = new Map<string, string>()
const fallbackLocal = new Map<string, string>()

/** 存储访问器（不可用时返回 null）。 */
interface StorageLike {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

/** 取会话级存储。 */
function sessionStore(): StorageLike | null {
  const candidate = (globalThis as { sessionStorage?: StorageLike }).sessionStorage
  if (candidate) return candidate
  return {
    getItem: (key) => fallbackSession.get(key) ?? null,
    setItem: (key, value) => {
      fallbackSession.set(key, value)
    },
    removeItem: (key) => {
      fallbackSession.delete(key)
    },
  }
}

/** 取持久化存储。 */
function localStore(): StorageLike | null {
  const candidate = (globalThis as { localStorage?: StorageLike }).localStorage
  if (candidate) return candidate
  return {
    getItem: (key) => fallbackLocal.get(key) ?? null,
    setItem: (key, value) => {
      fallbackLocal.set(key, value)
    },
    removeItem: (key) => {
      fallbackLocal.delete(key)
    },
  }
}

/** access 令牌内存缓存（同一标签页内免读存储）。 */
let accessToken: string | null = null

/** 取 access 令牌。 */
export function getAccessToken(): string | null {
  if (accessToken) return accessToken
  accessToken = sessionStore()?.getItem(ACCESS_KEY) ?? null
  return accessToken
}

/** 写 access 令牌（null 表示清除）。 */
export function setAccessToken(token: string | null): void {
  accessToken = token
  const store = sessionStore()
  if (!store) return
  if (token) store.setItem(ACCESS_KEY, token)
  else store.removeItem(ACCESS_KEY)
}

/** 保存 refresh 令牌。 */
export function saveRefreshToken(token: string): void {
  localStore()?.setItem(REFRESH_KEY, token)
}

/** 取 refresh 令牌。 */
export function loadRefreshToken(): string | null {
  return localStore()?.getItem(REFRESH_KEY) ?? null
}

/** 清空本地令牌态（登出 / 续期失败）。 */
export function clearTokens(): void {
  accessToken = null
  sessionStore()?.removeItem(ACCESS_KEY)
  localStore()?.removeItem(REFRESH_KEY)
}

/**
 * OIDC 客户端会话管理（task 13.5：管理台自身也是 OIDC RP）。
 *
 * 链路（授权码 + PKCE）：
 *
 * - **发起**：`startLogin()` 生成 PKCE + state，跳授权端点；
 * - **兑换**：`exchangeCode()` 以 code + code_verifier + 客户端凭据换令牌；
 * - **续期**：`refreshTokens()` 以 refresh token 换新 access token；
 * - **登出**：`logout()` 吊销令牌并清本地态。
 *
 * 令牌端点返回按 RFC 6749 **标准格式**解析（`{error, error_description}`），
 * 与业务接口的 `{code, msg}` 包装**分流**。
 */

import { api, oidc } from '../config'
import {
  buildAuthorizeUrl,
  generatePkce,
  randomState,
  type PendingLogin,
  type TokenResponse,
} from './oidc'
import {
  clearTokens,
  getAccessToken,
  loadRefreshToken,
  saveRefreshToken,
  setAccessToken,
} from './tokenStore'

/** 发起登录时暂存参数的会话存储键。 */
export const PENDING_KEY = 'station-oidc-pending'

/** 随机字节源（浏览器 crypto；测试可注入）。 */
function randomBytes(length: number): Uint8Array {
  const buffer = new Uint8Array(length)
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto
  if (cryptoObj?.getRandomValues) {
    cryptoObj.getRandomValues(buffer)
  } else {
    for (let i = 0; i < length; i += 1) {
      buffer[i] = Math.floor(Math.random() * 256)
    }
  }
  return buffer
}

/** 导航（注入以便测试）。 */
export interface AuthDeps {
  navigate: (url: string) => void
  randomBytes: (length: number) => Uint8Array
  fetchImpl: typeof fetch
}

export const authDeps: AuthDeps = {
  navigate: (url) => {
    if (typeof window !== 'undefined') window.location.assign(url)
  },
  randomBytes,
  fetchImpl: (...args) => fetch(...args),
}

/** 暂存发起登录的参数（PKCE + state）。 */
export function savePending(pending: PendingLogin): void {
  const store = (globalThis as { sessionStorage?: Storage }).sessionStorage
  store?.setItem(PENDING_KEY, JSON.stringify(pending))
}

/** 取暂存的登录参数。 */
export function loadPending(): PendingLogin | null {
  try {
    const store = (globalThis as { sessionStorage?: Storage }).sessionStorage
    const raw = store?.getItem(PENDING_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PendingLogin
  } catch {
    return null
  }
}

/** 清除暂存的登录参数。 */
export function clearPending(): void {
  try {
    const store = (globalThis as { sessionStorage?: Storage }).sessionStorage
    store?.removeItem(PENDING_KEY)
  } catch {
    /* 忽略：无会话存储环境 */
  }
}

/** 协议错误（标准结构）→ 提示文案。 */
export function parseProtocolError(payload: unknown): string {
  const p = (payload ?? {}) as { error?: string; error_description?: string }
  if (p.error_description) return p.error_description
  if (p.error) return `授权失败（${p.error}）`
  return '授权失败'
}

/**
 * 发起登录：生成授权参数并跳转授权端点。
 *
 * **口令不经本前端提交**——凭据由用户中心登录门户收集（AS 会话落网关统一域）。
 */
export async function startLogin(): Promise<string> {
  const { codeVerifier, codeChallenge } = await generatePkce(authDeps.randomBytes)
  const state = randomState(authDeps.randomBytes)
  const redirectUri = oidc.redirectUri
  savePending({ state, codeVerifier, redirectUri })

  const url = buildAuthorizeUrl(api.oidc.authorize, {
    clientId: oidc.clientId,
    redirectUri,
    scope: oidc.scope,
    state,
    codeChallenge,
    codeChallengeMethod: 'S256',
  })
  authDeps.navigate(url)
  return url
}

/** 表单提交（协议端点：application/x-www-form-urlencoded）。 */
async function postForm<T>(
  url: string,
  body: Record<string, string>,
): Promise<{ ok: boolean; payload: T | null }> {
  const response = await authDeps.fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  })
  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  return { ok: response.ok, payload: payload as T }
}

/** 落地令牌（access 驻会话存储 / refresh 持久化）。 */
function applyTokens(tokens: TokenResponse): void {
  setAccessToken(tokens.access_token)
  if (tokens.refresh_token) saveRefreshToken(tokens.refresh_token)
}

/** 用授权码兑换令牌（标准格式响应）。 */
export async function exchangeCode(input: {
  code: string
  codeVerifier: string
  redirectUri: string
}): Promise<TokenResponse> {
  const { ok, payload } = await postForm<TokenResponse>(api.oidc.token, {
    grant_type: 'authorization_code',
    code: input.code,
    code_verifier: input.codeVerifier,
    redirect_uri: input.redirectUri,
    client_id: oidc.clientId,
  })
  if (!ok || payload?.error || !payload?.access_token) {
    throw new Error(parseProtocolError(payload))
  }
  applyTokens(payload)
  return payload
}

/**
 * 续期：`POST /oauth/token`（`grant_type=refresh_token`）。
 *
 * 失败即清本地态（续期失败 → 引导重新登录）。
 */
export async function refreshTokens(): Promise<boolean> {
  const refreshToken = loadRefreshToken()
  if (!refreshToken) return false
  try {
    const { ok, payload } = await postForm<TokenResponse>(api.oidc.token, {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: oidc.clientId,
    })
    if (!ok || payload?.error || !payload?.access_token) {
      clearTokens()
      return false
    }
    applyTokens(payload)
    return true
  } catch {
    clearTokens()
    return false
  }
}

/**
 * 登出：吊销令牌 + 清理本地态。
 *
 * - `POST /oauth/revoke`（RFC 7009）——吊销 access / refresh；
 * - 可选 `GET /oauth/logout`——结束 AS 会话（全局登出）。
 */
export async function logout(): Promise<void> {
  const accessToken = getAccessToken()
  const refreshToken = loadRefreshToken()
  try {
    if (accessToken) {
      await postForm(api.oidc.revoke, {
        token: accessToken,
        token_type_hint: 'access_token',
        client_id: oidc.clientId,
      })
    }
    if (refreshToken) {
      await postForm(api.oidc.revoke, {
        token: refreshToken,
        token_type_hint: 'refresh_token',
        client_id: oidc.clientId,
      })
    }
  } finally {
    clearTokens()
  }
}

/**
 * 登录门户（SSO 入口）。
 *
 * 凭据**只提交给用户中心**（经网关 `/portal/**` 直通）：提交成功即在网关统一域
 * 建立 AS 会话（Cookie：HttpOnly + SameSite=Lax）——后续访问受保护页面即已登录。
 *
 * 登录即注册（未注册手机号自动建户）与统一失败口径（40105）由用户中心负责。
 */

import { api } from '../config'

/** 门户登录请求体。 */
export interface Credentials {
  mobile: string
  password: string
}

/** 门户登录响应（业务包装）。 */
interface LoginEnvelope {
  code: number
  msg: string
  data: unknown
  trace_id?: string
}

/** 依赖注入（测试可替换 fetch）。 */
export interface PortalDeps {
  fetchImpl: typeof fetch
}

export const portalDeps: PortalDeps = {
  fetchImpl: (...args) => fetch(...args),
}

/** 业务码：凭据错误（不区分账号是否存在 / 是否封禁）。 */
export const BIZ_BAD_CREDENTIALS = 40105

/**
 * 提交凭据到登录门户。
 *
 * @param credentials 手机号与口令
 * @param deps 依赖（默认用浏览器 fetch）
 * @throws Error 凭据错误（业务码 40105）或网络失败
 */
export async function submitCredentials(
  credentials: Credentials,
  deps: PortalDeps = portalDeps,
): Promise<void> {
  const response = await deps.fetchImpl(api.portalLogin, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      mobile: credentials.mobile,
      password: credentials.password,
    }).toString(),
  })

  let payload: LoginEnvelope | null = null
  try {
    payload = (await response.json()) as LoginEnvelope
  } catch {
    payload = null
  }
  if (!payload || payload.code !== 0) {
    throw new Error(
      payload?.msg || `登录失败（${response.status}）`,
    )
  }
}

/** 手机号格式校验（与既有前端口径一致）。 */
export function isValidMobile(mobile: string): boolean {
  return /^1\d{10}$/.test(mobile.trim())
}

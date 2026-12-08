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
    // AS 成功时以 **302 回跳**（续签挂起的授权请求 / 回跳 "/"）：
    // - 手动重定向：不让 fetch 跟着跳走（跳到授权码或 RP 回调会丢结果）；
    // - 携带凭据：AS 会话 Cookie 落当前源（授权端点要读得到自己的会话）。
    credentials: 'include',
    redirect: 'manual',
  })

  // 302 / opaque redirect（status 0）＝ AS 已回跳＝登录成功（响应体不可读）。
  if (
    response.type === 'opaqueredirect' ||
    response.status === 0 ||
    response.status === 302
  ) {
    return
  }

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

/**
 * 账号格式校验：**非空即可**。
 *
 * 账号可以是手机号（未注册将自助建户），也可以是系统内置账号名（如 `admin`）——
 * 格式是否合法由**服务端**裁定（未登记的非手机号账号返回 40106，不建垃圾账号）。
 */
export function isValidAccount(account: string): boolean {
  return account.trim().length > 0
}

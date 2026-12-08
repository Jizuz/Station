/**
 * 管理台请求层。
 *
 * - 请求头携带 `Authorization: Bearer`（网关 auth 模式验签后注入身份头）；
 * - 响应按统一业务结构 `{code, msg, data, trace_id}` 解析，业务码非 0 抛错。
 */

import { getAccessToken } from './tokenStore'

/** 统一业务响应结构。 */
export interface ApiEnvelope<T> {
  code: number
  msg: string
  data: T
  trace_id?: string
}

/** 业务码：管理权限不足。 */
export const BIZ_FORBIDDEN = 40301
/** 业务码：尚需修改初始口令。 */
export const BIZ_PASSWORD_CHANGE_REQUIRED = 40302

/** 携带业务码的错误（供页面分流）。 */
export class BizError extends Error {
  /** 业务码。 */
  readonly code: number
  /** 链路标识。 */
  readonly traceId?: string

  constructor(code: number, message: string, traceId?: string) {
    super(message)
    this.name = 'BizError'
    this.code = code
    this.traceId = traceId
  }
}

/** 依赖注入（测试可替换 fetch）。 */
export interface ClientDeps {
  fetchImpl: typeof fetch
  getAccessToken: () => string | null
}

export const clientDeps: ClientDeps = {
  fetchImpl: (...args) => fetch(...args),
  getAccessToken,
}

/** 发起管理面请求并解析业务响应。 */
export async function request<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers)
  const token = clientDeps.getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await clientDeps.fetchImpl(url, { ...init, headers })
  let payload: ApiEnvelope<T> | null = null
  try {
    payload = (await response.json()) as ApiEnvelope<T>
  } catch {
    payload = null
  }
  if (!payload || payload.code !== 0) {
    throw new BizError(
      payload?.code ?? response.status,
      payload?.msg || `请求失败（${response.status}）`,
      payload?.trace_id,
    )
  }
  return payload.data
}

/** JSON POST（管理面写操作）。 */
export function postJson<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(body),
  })
}

/** GET（管理面读操作）。 */
export function getJson<T>(url: string): Promise<T> {
  return request<T>(url, { method: 'GET' })
}

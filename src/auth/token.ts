/**
 * 访问令牌声明解析（前端只读，不验签）。
 *
 * 安全边界：前端解析**只用于界面分流**（是否强制跳改密页）——
 * 真正的信任锚点是 access token 的服务端校验（网关 RS256 验签 + 用户中心 RBAC）。
 */

/** base64url 解码（无 padding）。 */
function decodeBase64Url(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = typeof atob === 'function'
    ? atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
    : Buffer.from(padded, 'base64').toString('binary')
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/**
 * 读取代币载荷（解析失败返回 {@code null}）。
 *
 * @param token 访问令牌
 * @returns 载荷对象；不可解析时为 {@code null}
 */
export function parseTokenPayload(token: string | null): Record<string, unknown> | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length < 2) return null
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1]))
    return typeof payload === 'object' && payload !== null
      ? (payload as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/**
 * 是否处于「首登强制改密」状态。
 *
 * @param token 访问令牌
 * @returns 须改密返回 {@code true}
 */
export function parseMustChangePwd(token: string | null): boolean {
  const payload = parseTokenPayload(token)
  if (!payload) return false
  return Number(payload.must_change_pwd) === 1
}

/** 当前登录人身份（自访问令牌声明读出，仅用于界面展示）。 */
export interface Identity {
  /** 用户 id。 */
  uid: string
  /** 展示名（姓名；缺省降级为账号）。 */
  name: string
  /** 登录账号（手机号 / 系统账号名）。 */
  account: string
  /** 首要角色 code。 */
  role: string
}

/**
 * 读出当前登录人身份。
 *
 * @param token 访问令牌
 * @returns 登录人；无令牌或不可解析时为 {@code null}
 */
export function parseIdentity(token: string | null): Identity | null {
  const payload = parseTokenPayload(token)
  if (!payload) return null
  const account = String(payload.mobile ?? payload.preferred_username ?? '')
  const name = String(payload.name ?? '') || account
  if (!account && !name) return null
  return {
    uid: String(payload.uid ?? payload.sub ?? ''),
    name,
    account,
    role: String(payload.role ?? ''),
  }
}

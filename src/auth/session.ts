/**
 * 管理台会话守卫（SSO 语义）。
 *
 * 三态：
 * - `login`：未登录 → 引导至登录门户；
 * - `change-password`：已登录但 `must_change_pwd=1`（首登强制改密）→ 强制跳改密页；
 * - `ready`：可进入管理台。
 *
 * 判定是**纯函数**——页面只消费结论，便于单测覆盖分流语义。
 */

/** 会话状态。 */
export type SessionState =
  | { kind: 'login' }
  | { kind: 'change-password' }
  | { kind: 'ready' }

/** 判定所需的会话事实。 */
export interface SessionFacts {
  /** 是否已登录（有 AS 会话 / 已持有访问令牌）。 */
  authenticated: boolean
  /** 是否仍需强制改密（首登 / 被重置口令后）。 */
  mustChangePassword: boolean
}

/** 判定会话状态。 */
export function resolveSessionState(facts: SessionFacts): SessionState {
  if (!facts.authenticated) return { kind: 'login' }
  if (facts.mustChangePassword) return { kind: 'change-password' }
  return { kind: 'ready' }
}

/**
 * 会话守卫测试（task 13.2 / 13.4）。
 *
 * 三态分流：未登录 → 门户；已登录但首登强制改密 → 改密页；否则 → 管理台。
 */
import { describe, expect, it } from 'vitest'
import { resolveSessionState } from './session'

describe('会话守卫', () => {
  it('未登录访问受保护页：引导至门户', () => {
    expect(resolveSessionState({ authenticated: false, mustChangePassword: false }))
      .toEqual({ kind: 'login' })
  })

  it('携带未改密标记（must_change_pwd=1）：强制跳改密页', () => {
    expect(resolveSessionState({ authenticated: true, mustChangePassword: true }))
      .toEqual({ kind: 'change-password' })
  })

  it('会话就绪：进入管理台', () => {
    expect(resolveSessionState({ authenticated: true, mustChangePassword: false }))
      .toEqual({ kind: 'ready' })
  })
})

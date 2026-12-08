/**
 * 令牌声明解析测试（首登强制改密分流）。
 *
 * 访问令牌带 `must_change_pwd` 标记（用户中心签发）——前端据此**主动**跳改密页，
 * 而不是等管理写操作被服务端拒绝（40302）才发现。
 */
import { describe, expect, it } from 'vitest'
import { parseIdentity, parseMustChangePwd } from './token'

/** 构造一个仅含载荷的假 JWT（签名部分不参与解析）。 */
function makeToken(payload: Record<string, unknown>): string {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  return `${encode({ alg: 'RS256' })}.${encode(payload)}.signature`
}

describe('首登强制改密标记', () => {
  it('must_change_pwd=1 → 须改密', () => {
    expect(parseMustChangePwd(makeToken({ must_change_pwd: 1 }))).toBe(true)
  })

  it('must_change_pwd=0 → 正常', () => {
    expect(parseMustChangePwd(makeToken({ must_change_pwd: 0 }))).toBe(false)
  })

  it('无标记 → 正常', () => {
    expect(parseMustChangePwd(makeToken({ sub: '1' }))).toBe(false)
  })

  it('无令牌 / 非法令牌 → 正常（不误判）', () => {
    expect(parseMustChangePwd(null)).toBe(false)
    expect(parseMustChangePwd('')).toBe(false)
    expect(parseMustChangePwd('not-a-jwt')).toBe(false)
  })
})

describe('当前登录人', () => {
  it('读出姓名 / 账号 / 角色（界面展示「谁登的」）', () => {
    const identity = parseIdentity(
      makeToken({
        uid: '13813800824',
        name: '平台管理员',
        mobile: 'admin',
        role: 'admin',
      }),
    )

    expect(identity?.name).toBe('平台管理员')
    expect(identity?.account).toBe('admin')
    expect(identity?.role).toBe('admin')
  })

  it('缺姓名时降级为账号（不显示空白）', () => {
    const identity = parseIdentity(makeToken({ mobile: '13800008888' }))

    expect(identity?.name).toBe('13800008888')
    expect(identity?.account).toBe('13800008888')
  })

  it('无令牌 → 无登录人', () => {
    expect(parseIdentity(null)).toBeNull()
    expect(parseIdentity('not-a-jwt')).toBeNull()
  })
})

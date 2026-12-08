/**
 * 登录门户测试（task 13.2 / 13.3）。
 *
 * - 提交凭据经网关 `/portal/**` 打到用户中心 → 建立 AS 会话；
 * - 业务码非 0（40105）→ 统一凭据错误提示（不区分账号是否存在 / 是否封禁）；
 * - 口令**只提交给用户中心**——不落任何第三方。
 */
import { describe, expect, it, vi } from 'vitest'
import { isValidAccount, submitCredentials } from './portal'

describe('登录门户', () => {
  it('提交凭据到网关 /portal/login，成功即建立 AS 会话', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ code: 0, msg: 'ok', data: null, trace_id: 't-login' }),
    })

    await submitCredentials(
      { mobile: '13800000001', password: 'pass1234' },
      { fetchImpl: fetchImpl as unknown as typeof fetch },
    )

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('/portal/login')
    expect(init.method).toBe('POST')
    const body = new URLSearchParams(String(init.body))
    expect(body.get('mobile')).toBe('13800000001')
    expect(body.get('password')).toBe('pass1234')
  })

  it('凭据错误（40105）：统一提示，不区分账号是否存在', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ code: 40105, msg: '手机号或密码错误', data: null }),
    })

    await expect(
      submitCredentials(
        { mobile: '13800000001', password: 'wrong-pass' },
        { fetchImpl: fetchImpl as unknown as typeof fetch },
      ),
    ).rejects.toThrow('手机号或密码错误')
  })

  it('AS 成功时以 302 回跳（opaque redirect）：视为登录成功', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      type: 'opaqueredirect',
      ok: false,
      status: 0,
      json: async () => {
        throw new Error('空响应体')
      },
    })

    await expect(
      submitCredentials(
        { mobile: '13800000001', password: 'pass1234' },
        { fetchImpl: fetchImpl as unknown as typeof fetch },
      ),
    ).resolves.toBeUndefined()

    const [, init] = fetchImpl.mock.calls[0]
    // 手动重定向：不跟着 AS 回跳；携带凭据：AS 会话 Cookie 落当前源
    expect(init.redirect).toBe('manual')
    expect(init.credentials).toBe('include')
  })

  it('账号校验：非空即可（手机号或系统账号名，如 admin）', () => {
    expect(isValidAccount('13800000001')).toBe(true)
    expect(isValidAccount('admin')).toBe(true)
    expect(isValidAccount('')).toBe(false)
    expect(isValidAccount('   ')).toBe(false)
  })
})

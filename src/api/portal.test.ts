/**
 * 登录门户测试（task 13.2 / 13.3）。
 *
 * - 提交凭据经网关 `/portal/**` 打到用户中心 → 建立 AS 会话；
 * - 业务码非 0（40105）→ 统一凭据错误提示（不区分账号是否存在 / 是否封禁）；
 * - 口令**只提交给用户中心**——不落任何第三方。
 */
import { describe, expect, it, vi } from 'vitest'
import { isValidMobile, submitCredentials } from './portal'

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

  it('手机号格式校验（11 位）', () => {
    expect(isValidMobile('13800000001')).toBe(true)
    expect(isValidMobile('1380000000')).toBe(false)
    expect(isValidMobile('abcdefghijk')).toBe(false)
  })
})

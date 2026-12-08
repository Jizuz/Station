/**
 * 令牌端点交互测试（task 13.5）。
 *
 * - 兑换：POST /oauth/token（授权码 + PKCE + 客户端凭据），成功后落地令牌；
 * - 协议错误：{error, error_description} → 抛错；
 * - 续期：refresh_token 换新 access token；失败即清本地态。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authDeps, exchangeCode, logout, refreshTokens } from './auth'
import {
  getAccessToken,
  loadRefreshToken,
  saveRefreshToken,
  setAccessToken,
} from './tokenStore'

/** 构造标准格式的令牌响应。 */
function tokenResponse(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      access_token: 'at-1',
      refresh_token: 'rt-1',
      token_type: 'Bearer',
      expires_in: 1800,
      ...overrides,
    }),
  }
}

describe('授权码兑换', () => {
  beforeEach(() => {
    authDeps.fetchImpl = vi.fn().mockResolvedValue(tokenResponse()) as unknown as typeof fetch
  })

  it('以表单提交授权码 + PKCE + 客户端凭据', async () => {
    await exchangeCode({
      code: 'code-1',
      codeVerifier: 'ver-1',
      redirectUri: 'http://localhost:5174/callback',
    })

    const [url, init] = (authDeps.fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(String(url)).toContain('/oauth/token')
    expect(init.method).toBe('POST')
    const body = new URLSearchParams(String(init.body))
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code')).toBe('code-1')
    expect(body.get('code_verifier')).toBe('ver-1')
    expect(body.get('redirect_uri')).toBe('http://localhost:5174/callback')
    expect(body.get('client_id')).toBe('station')
  })

  it('公共客户端：前端不投递 client_secret（密钥不得进浏览器产物）', async () => {
    await exchangeCode({
      code: 'code-1',
      codeVerifier: 'ver-1',
      redirectUri: 'http://localhost:5174/callback',
    })

    const [, init] = (authDeps.fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    const body = new URLSearchParams(String(init.body))
    expect(body.has('client_secret'))
        .toBe(false)
  })

  it('兑换成功：落地 access 与 refresh 令牌', async () => {
    await exchangeCode({
      code: 'code-1',
      codeVerifier: 'ver-1',
      redirectUri: 'http://localhost:5174/callback',
    })
    expect(getAccessToken()).toBe('at-1')
    expect(loadRefreshToken()).toBe('rt-1')
  })

  it('协议错误：抛标准错误文案', async () => {
    authDeps.fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 400,
      json: async () => ({ error: 'invalid_client', error_description: '客户端认证失败' }),
    }) as unknown as typeof fetch

    await expect(
      exchangeCode({
        code: 'code-1',
        codeVerifier: 'ver-1',
        redirectUri: 'http://localhost:5174/callback',
      }),
    ).rejects.toThrow('客户端认证失败')
  })
})

describe('令牌续期', () => {
  beforeEach(() => {
    saveRefreshToken('rt-1')
  })

  it('以 refresh_token 换新令牌', async () => {
    authDeps.fetchImpl = vi.fn().mockResolvedValue(tokenResponse()) as unknown as typeof fetch

    await expect(refreshTokens()).resolves.toBe(true)

    const [, init] = (authDeps.fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    const body = new URLSearchParams(String(init.body))
    expect(body.get('grant_type')).toBe('refresh_token')
    expect(body.get('refresh_token')).toBe('rt-1')
    expect(getAccessToken()).toBe('at-1')
  })

  it('续期失败：清本地态并返回 false', async () => {
    authDeps.fetchImpl = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'invalid_grant' }),
    }) as unknown as typeof fetch

    await expect(refreshTokens()).resolves.toBe(false)
    expect(loadRefreshToken()).toBeNull()
  })
})

describe('登出', () => {
  it('吊销 access / refresh 令牌并清本地态', async () => {
    setAccessToken('at-1')
    saveRefreshToken('rt-1')
    authDeps.fetchImpl = vi.fn().mockResolvedValue(tokenResponse()) as unknown as typeof fetch

    await logout()

    const calls = (authDeps.fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls
    expect(calls.length).toBe(2)
    const body = new URLSearchParams(String(calls[0][1].body))
    expect(body.get('token')).toBe('at-1')
    expect(body.get('token_type_hint')).toBe('access_token')
    expect(getAccessToken()).toBeNull()
    expect(loadRefreshToken()).toBeNull()
  })
})

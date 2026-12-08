/**
 * OIDC 授权码 + PKCE 客户端逻辑测试（task 13.5：管理台自身也是 OIDC RP）。
 *
 * - PKCE 参数对：code_challenge = base64url(SHA-256(code_verifier))；
 * - 授权地址：response_type=code + PKCE(S256) + state；
 * - 回调：state 不匹配 → 拒绝且**不发起兑换**。
 */
import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import {
  buildAuthorizeUrl,
  generatePkce,
  handleCallback,
  randomState,
  type PendingLogin,
  type TokenResponse,
} from './oidc'

/** 固定随机源（可预期）。 */
function fixedRandom(length: number): Uint8Array {
  return new Uint8Array(length).fill(7)
}

describe('PKCE 参数生成', () => {
  it('code_challenge = base64url(SHA-256(code_verifier))', async () => {
    const { codeVerifier, codeChallenge } = await generatePkce(fixedRandom)
    const expected = createHash('sha256').update(codeVerifier).digest('base64url')
    expect(codeChallenge).toBe(expected)
  })

  it('code_verifier 为 base64url 且无 padding', async () => {
    const { codeVerifier } = await generatePkce(fixedRandom)
    expect(codeVerifier).not.toContain('=')
    expect(codeVerifier).not.toContain('+')
    expect(codeVerifier).not.toContain('/')
  })

  it('state 为防伪随机串', () => {
    expect(randomState(fixedRandom)).not.toBe(randomState(() => new Uint8Array(16).fill(9)))
  })
})

describe('授权地址', () => {
  it('含 response_type=code 与 PKCE(S256) 参数', () => {
    const url = buildAuthorizeUrl('http://127.0.0.1:19080/oauth/authorize', {
      clientId: 'station',
      redirectUri: 'http://localhost:5174/callback',
      scope: 'openid',
      state: 'st-1',
      codeChallenge: 'ch-1',
      codeChallengeMethod: 'S256',
    })
    const parsed = new URL(url)
    expect(parsed.searchParams.get('response_type')).toBe('code')
    expect(parsed.searchParams.get('client_id')).toBe('station')
    expect(parsed.searchParams.get('redirect_uri')).toBe('http://localhost:5174/callback')
    expect(parsed.searchParams.get('scope')).toBe('openid')
    expect(parsed.searchParams.get('state')).toBe('st-1')
    expect(parsed.searchParams.get('code_challenge')).toBe('ch-1')
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256')
  })
})

describe('授权回调', () => {
  const pending: PendingLogin = {
    state: 'st-1',
    codeVerifier: 'ver-1',
    redirectUri: 'http://localhost:5174/callback',
  }

  it('state 不匹配：拒绝且不发起兑换', async () => {
    const exchangeCode = vi.fn()
    const result = await handleCallback(
      { code: 'code-1', state: 'st-other' },
      { loadPending: () => pending, clearPending: () => {}, exchangeCode },
    )
    expect(result.ok).toBe(false)
    expect(exchangeCode).not.toHaveBeenCalled()
  })

  it('state 匹配：携带 code_verifier 兑换', async () => {
    const tokens: TokenResponse = { access_token: 'at-1', refresh_token: 'rt-1' }
    const exchangeCode = vi.fn().mockResolvedValue(tokens)
    const result = await handleCallback(
      { code: 'code-1', state: 'st-1' },
      { loadPending: () => pending, clearPending: () => {}, exchangeCode },
    )
    expect(result).toEqual({ ok: true, tokens })
    expect(exchangeCode).toHaveBeenCalledWith({
      code: 'code-1',
      codeVerifier: 'ver-1',
      redirectUri: 'http://localhost:5174/callback',
    })
  })

  it('无暂存参数：拒绝（会话已失效）', async () => {
    const exchangeCode = vi.fn()
    const result = await handleCallback(
      { code: 'code-1', state: 'st-1' },
      { loadPending: () => null, clearPending: () => {}, exchangeCode },
    )
    expect(result.ok).toBe(false)
    expect(exchangeCode).not.toHaveBeenCalled()
  })
})

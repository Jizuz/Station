/**
 * 令牌存储测试（task 13.5）。
 *
 * - access 令牌：tab 级会话存储（刷新页面不丢，登出即清）；
 * - refresh 令牌：本地持久化（浏览器重启后可静默续期）。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  clearTokens,
  getAccessToken,
  loadRefreshToken,
  saveRefreshToken,
  setAccessToken,
} from './tokenStore'

describe('令牌存储', () => {
  beforeEach(() => {
    globalThis.localStorage?.clear?.()
    globalThis.sessionStorage?.clear?.()
    clearTokens()
  })
  afterEach(() => {
    clearTokens()
  })

  it('access 令牌驻内存，可读写', () => {
    expect(getAccessToken()).toBeNull()
    setAccessToken('at-1')
    expect(getAccessToken()).toBe('at-1')
    setAccessToken(null)
    expect(getAccessToken()).toBeNull()
  })

  it('refresh 令牌持久化（跨会话保留）', () => {
    saveRefreshToken('rt-1')
    expect(loadRefreshToken()).toBe('rt-1')
  })

  it('clearTokens 清空 access 与 refresh', () => {
    setAccessToken('at-1')
    saveRefreshToken('rt-1')
    clearTokens()
    expect(getAccessToken()).toBeNull()
    expect(loadRefreshToken()).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { extractReturnUrl } from './portalReturn'

const GATEWAY = 'http://127.0.0.1:19080'

describe('extractReturnUrl', () => {
  it('取回网关授权端点的回跳地址', () => {
    const authorize =
      'http://127.0.0.1:19080/oauth/authorize?client_id=chatte&state=abc&code_challenge=xyz'
    const url = extractReturnUrl(`?return=${encodeURIComponent(authorize)}`, GATEWAY)
    expect(url).toBe(authorize)
  })

  it('没有 return 参数时返回 null', () => {
    expect(extractReturnUrl('', GATEWAY)).toBeNull()
    expect(extractReturnUrl('?other=1', GATEWAY)).toBeNull()
  })

  it('跨源回跳一律拒绝——否则就是开放重定向', () => {
    const evil = 'https://evil.example/steal'
    expect(extractReturnUrl(`?return=${encodeURIComponent(evil)}`, GATEWAY)).toBeNull()
  })

  it('同源但非授权端点的地址也拒绝', () => {
    const other = 'http://127.0.0.1:19080/admin/user/page'
    expect(extractReturnUrl(`?return=${encodeURIComponent(other)}`, GATEWAY)).toBeNull()
  })

  it('非法 URL 不会抛异常', () => {
    expect(extractReturnUrl('?return=%%%', GATEWAY)).toBeNull()
  })

  it('相对地址按网关 origin 解析', () => {
    const url = extractReturnUrl(
      `?return=${encodeURIComponent('/oauth/authorize?client_id=chatte')}`,
      GATEWAY,
    )
    expect(url).toBe('http://127.0.0.1:19080/oauth/authorize?client_id=chatte')
  })
})

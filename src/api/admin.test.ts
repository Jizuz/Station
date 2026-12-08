/**
 * 管理台接口与高危二次确认测试（task 13.4 / 13.5）。
 *
 * - 管理请求携带 Bearer 令牌并按统一业务结构解析；
 * - 高危 scope 变更须**原样输入模板**二次确认；
 * - 审计可按 high_risk 检索。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bindRoleScopes,
  confirmHighRisk,
  createScope,
  fetchAudit,
  fetchClients,
  fetchScopes,
} from './admin'
import { clientDeps } from './client'

describe('高危二次确认', () => {
  it('输入与模板逐字相同才算确认', () => {
    expect(confirmHighRisk('admin:user:read', 'admin:user:read')).toBe(true)
    expect(confirmHighRisk('admin:user:read', 'admin:user:write')).toBe(false)
    expect(confirmHighRisk('admin:user:read', '')).toBe(false)
  })

  it('未确认时拒绝发起 scope 变更', async () => {
    let called = false
    clientDeps.fetchImpl = vi.fn(async () => {
      called = true
      return {
        ok: true,
        status: 200,
        json: async () => ({ code: 0, msg: 'ok', data: {} }),
      }
    }) as unknown as typeof fetch

    await expect(
      createScope('risk:test:read', '高危', 'risk:test:wri'),
    ).rejects.toThrow('二次确认')
    expect(called).toBe(false)
  })

  it('已确认时发起 scope 变更并携带 confirm=true', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ code: 0, msg: 'ok', data: { id: 7, template: 'risk:test:read' } }),
    })
    clientDeps.fetchImpl = fetchImpl as unknown as typeof fetch

    await createScope('risk:test:read', '高危', 'risk:test:read')

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('/admin/scope')
    expect(JSON.parse(String(init.body)).confirm).toBe(true)
  })
})

describe('管理面请求', () => {
  beforeEach(() => {
    clientDeps.getAccessToken = () => 'at-admin'
  })

  it('携带 Bearer 令牌并按统一业务结构解析', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        code: 0,
        msg: 'ok',
        data: [{ id: 1, template: 'kb:*:read', description: '', high_risk: 0, enabled: 1 }],
        trace_id: 't-admin',
      }),
    })
    clientDeps.fetchImpl = fetchImpl as unknown as typeof fetch

    const scopes = await fetchScopes()

    expect(scopes).toHaveLength(1)
    const [, init] = fetchImpl.mock.calls[0]
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer at-admin')
  })

  it('业务码非 0 时抛业务码错误', async () => {
    clientDeps.fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ code: 40301, msg: '管理权限不足', data: null }),
    }) as unknown as typeof fetch

    await expect(fetchScopes()).rejects.toMatchObject({
      code: 40301,
      message: '管理权限不足',
    })
  })

  it('审计可按 high_risk 检索', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        code: 0,
        msg: 'ok',
        data: { total: 1, list: [{ id: 3, action: 'scope.create', high_risk: 1 }] },
      }),
    })
    clientDeps.fetchImpl = fetchImpl as unknown as typeof fetch

    await fetchAudit({ highRisk: true })

    const [url] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('/admin/audit/page')
    expect(String(url)).toContain('highRisk=true')
  })

  it('客户端列表：后端返回数组（非分页），直接消费', async () => {
    clientDeps.fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        code: 0,
        msg: 'ok',
        data: [{ id: 1, client_id: 'station', client_name: 'Station 用户中心门户' }],
      }),
    }) as unknown as typeof fetch

    const clients = await fetchClients()

    expect(Array.isArray(clients)).toBe(true)
    expect(clients).toHaveLength(1)
    expect(clients[0].client_id).toBe('station')
  })

  it('角色 scope 绑定走对应端点', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ code: 0, msg: 'ok', data: {} }),
    })
    clientDeps.fetchImpl = fetchImpl as unknown as typeof fetch

    await bindRoleScopes(3, [1, 2])

    const [url, init] = fetchImpl.mock.calls[0]
    expect(String(url)).toContain('/admin/role/3/scopes')
    expect(JSON.parse(String(init.body)).scopeIds).toEqual([1, 2])
  })
})

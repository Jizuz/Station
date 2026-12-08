/**
 * 管理台列定义测试（样式改造：表格不再直吐 JSON）。
 *
 * - 每个页签都有明确的列定义（表头 + 取值路径）；
 * - 单元格格式化是**纯函数**：布尔/状态/高危/时间各有稳定文案；
 * - 未知字段降级为空串（不抛错、不显示 undefined）。
 */
import { describe, expect, it } from 'vitest'
import { COLUMNS, formatCell, type Tab } from './columns'

describe('管理台列定义', () => {
  it('五个页签都有列定义且非空', () => {
    const tabs: Tab[] = ['users', 'roles', 'scopes', 'clients', 'audit']
    for (const tab of tabs) {
      expect(COLUMNS[tab].length, `${tab} 页签须有列定义`).toBeGreaterThan(0)
      expect(COLUMNS[tab].every((c) => c.label && c.key)).toBe(true)
    }
  })

  it('用户页签含手机号、姓名、状态与首登改密标记', () => {
    const keys = COLUMNS.users.map((c) => c.key)
    expect(keys).toContain('mobile')
    expect(keys).toContain('name')
    expect(keys).toContain('disabled')
    expect(keys).toContain('must_change_pwd')
  })

  it('布尔字段：1→是 / 0→否', () => {
    expect(formatCell({ builtin: 1 }, { key: 'builtin', label: '内置', kind: 'bool' })).toBe('是')
    expect(formatCell({ builtin: 0 }, { key: 'builtin', label: '内置', kind: 'bool' })).toBe('否')
  })

  it('状态字段：启用/停用', () => {
    expect(formatCell({ disabled: 0 }, { key: 'disabled', label: '状态', kind: 'status' })).toBe('启用')
    expect(formatCell({ disabled: 1 }, { key: 'disabled', label: '状态', kind: 'status' })).toBe('停用')
  })

  it('高危标记：1→高危 / 0→常规', () => {
    expect(formatCell({ high_risk: 1 }, { key: 'high_risk', label: '风险', kind: 'risk' })).toBe('高危')
    expect(formatCell({ high_risk: 0 }, { key: 'high_risk', label: '风险', kind: 'risk' })).toBe('常规')
  })

  it('首登改密标记：1→需改密 / 0→正常', () => {
    expect(
      formatCell({ must_change_pwd: 1 }, { key: 'must_change_pwd', label: '口令', kind: 'flag' }),
    ).toBe('需改密')
    expect(
      formatCell({ must_change_pwd: 0 }, { key: 'must_change_pwd', label: '口令', kind: 'flag' }),
    ).toBe('正常')
  })

  it('时间字段：ISO 串 → 空格分隔', () => {
    expect(formatCell({ gmt_create: '2026-12-07T21:49:13' }, { key: 'gmt_create', label: '时间', kind: 'time' }))
      .toBe('2026-12-07 21:49:13')
  })

  it('未知字段降级为空串（不显示 undefined）', () => {
    expect(formatCell({}, { key: 'missing', label: '缺失' })).toBe('')
    expect(formatCell({ missing: null }, { key: 'missing', label: '缺失' })).toBe('')
  })
})

import { useEffect, useState } from 'react'
import {
  confirmHighRisk,
  createScope,
  fetchAudit,
  fetchClients,
  fetchRoles,
  fetchScopes,
  fetchUsers,
} from '../api/admin'

/**
 * 管理台：用户 / 角色 / scope / 客户端 / 审计。
 *
 * 高危变更（scope 字典增删改）须**原样输入模板**二次确认。
 */
type Tab = 'users' | 'roles' | 'scopes' | 'clients' | 'audit'

const TABS: { key: Tab; label: string }[] = [
  { key: 'users', label: '用户' },
  { key: 'roles', label: '角色' },
  { key: 'scopes', label: 'scope 字典' },
  { key: 'clients', label: '客户端' },
  { key: 'audit', label: '审计' },
]

export function AdminPage() {
  const [tab, setTab] = useState<Tab>('users')
  const [error, setError] = useState('')
  const [rows, setRows] = useState<unknown[]>([])
  const [template, setTemplate] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [description, setDescription] = useState('')

  const reload = async (target: Tab) => {
    setError('')
    try {
      if (target === 'users') setRows((await fetchUsers()).list)
      else if (target === 'roles') setRows(await fetchRoles())
      else if (target === 'scopes') setRows(await fetchScopes())
      else if (target === 'clients') setRows((await fetchClients()).list)
      else setRows((await fetchAudit({ size: 50 })).list)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
      setRows([])
    }
  }

  useEffect(() => {
    void reload(tab)
  }, [tab])

  const onCreateScope = async () => {
    setError('')
    try {
      await createScope(template.trim(), description, confirmText)
      setTemplate('')
      setConfirmText('')
      setDescription('')
      await reload('scopes')
    } catch (err) {
      setError(err instanceof Error ? err.message : '新增失败')
    }
  }

  const confirmed = confirmHighRisk(template.trim(), confirmText)

  return (
    <main className="page">
      <h1>管理台</h1>
      <nav>
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-current={tab === item.key}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}

      {tab === 'scopes' && (
        <section>
          <h2>新增 scope 模板（高危·需二次确认）</h2>
          <input
            placeholder="模板，如 rights:{uid}:read"
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
          />
          <input
            placeholder="描述"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input
            placeholder="原样输入模板以确认"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
          <button type="button" disabled={!confirmed} onClick={onCreateScope}>
            新增
          </button>
        </section>
      )}

      <table>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td>{JSON.stringify(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}

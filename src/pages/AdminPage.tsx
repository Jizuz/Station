import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { logout } from '../api/auth'
import { clientDeps } from '../api/client'
import {
  confirmHighRisk,
  createScope,
  fetchAudit,
  fetchClients,
  fetchRoles,
  fetchScopes,
  fetchUsers,
} from '../api/admin'
import {
  ClipboardIcon,
  KeyIcon,
  LogoutIcon,
  MonitorIcon,
  PanelIcon,
  ShieldIcon,
  UserIcon,
  type IconProps,
} from '../components/icons'
import { parseIdentity } from '../auth/token'
import {
  COLUMNS,
  badgeTone,
  formatCell,
  isBadge,
  type Row,
  type Tab,
} from './columns'

/**
 * 管理台：用户 / 角色 / scope 字典 / 客户端 / 审计。
 *
 * 左侧竖排菜单可**收缩**为图标态（折叠状态持久化到 localStorage）。
 * 高危变更（scope 字典增删改）须**原样输入模板**二次确认。
 */
const TABS: { key: Tab; label: string; Icon: ComponentType<IconProps> }[] = [
  { key: 'users', label: '用户', Icon: UserIcon },
  { key: 'roles', label: '角色', Icon: ShieldIcon },
  { key: 'scopes', label: 'scope 字典', Icon: KeyIcon },
  { key: 'clients', label: '客户端', Icon: MonitorIcon },
  { key: 'audit', label: '审计', Icon: ClipboardIcon },
]

/** 页签副标题。 */
const SUBTITLES: Record<Tab, string> = {
  users: '平台账号、封禁状态与首登强制改密标记',
  roles: '角色定义与内置角色标识',
  scopes: '权限模板字典；高危模板的新增需二次确认',
  clients: 'OIDC 客户端登记与回调白名单',
  audit: '高危操作留痕（管理员动作审计）',
}

/** 侧栏折叠状态的存储键。 */
const SIDEBAR_KEY = 'station.sidebar.collapsed'

export function AdminPage() {
  const [tab, setTab] = useState<Tab>('users')
  const [error, setError] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [template, setTemplate] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [description, setDescription] = useState('')
  const [collapsed, setCollapsed] = useState(
    () => globalThis.localStorage?.getItem(SIDEBAR_KEY) === '1',
  )

  // 折叠状态持久化（刷新后保持）
  useEffect(() => {
    globalThis.localStorage?.setItem(SIDEBAR_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  const reload = async (target: Tab) => {
    setError('')
    setLoading(true)
    try {
      if (target === 'users') setRows((await fetchUsers()).list as Row[])
      else if (target === 'roles') setRows((await fetchRoles()) as Row[])
      else if (target === 'scopes') setRows((await fetchScopes()) as Row[])
      else if (target === 'clients') setRows((await fetchClients()) as Row[])
      else setRows((await fetchAudit({ size: 50 })).list as Row[])
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload(tab)
  }, [tab])

  /** 登出：吊销令牌 + 清本地态 → 回登录页。 */
  const onLogout = async () => {
    try {
      await logout()
    } finally {
      window.location.assign('/login')
    }
  }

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
  const columns = COLUMNS[tab]
  const current = TABS.find((item) => item.key === tab)
  // 当前登录人（自访问令牌声明读出——姓名 / 账号 / 角色）
  const identity = useMemo(() => parseIdentity(clientDeps.getAccessToken()), [collapsed])

  return (
    <div className="shell">
      <aside className={`sidenav${collapsed ? ' is-collapsed' : ''}`}>
        <div className="sidenav-brand">
          <span className="brand-mark" aria-hidden="true">
            St
          </span>
          <span className="sidenav-brand-text">
            <strong>Station</strong>
            <small>平台用户中心</small>
          </span>
        </div>

        <nav className="sidenav-menu" aria-label="管理台导航">
          {TABS.map((item) => (
            <button
              key={item.key}
              className="nav-item"
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={tab === item.key}
              onClick={() => setTab(item.key)}
            >
              <span className="nav-icon">
                <item.Icon />
              </span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidenav-foot">
          <button
            className="nav-item"
            type="button"
            title={collapsed ? '展开侧栏' : '收起侧栏'}
            aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
            onClick={() => setCollapsed((value) => !value)}
          >
            <span className="nav-icon nav-icon-flip">
              <PanelIcon />
            </span>
            <span className="nav-label">{collapsed ? '展开' : '收起侧栏'}</span>
          </button>
          <button
            className="nav-item"
            type="button"
            title="登出"
            aria-label="登出"
            onClick={() => void onLogout()}
          >
            <span className="nav-icon">
              <LogoutIcon />
            </span>
            <span className="nav-label">登出</span>
          </button>
        </div>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-title">
            <strong>{current?.label}</strong>
            <span className="muted"> · {SUBTITLES[tab]}</span>
          </div>
          <div className="topbar-spacer" />
          {identity && (
            <div className="user-chip" title={`${identity.name}（${identity.account}）`}>
              <span className="user-avatar" aria-hidden="true">
                {identity.name.slice(0, 1)}
              </span>
              <span className="user-meta">
                <strong>{identity.name}</strong>
                <small>{identity.account}</small>
              </span>
              {identity.role && <span className="badge muted">{identity.role}</span>}
            </div>
          )}
        </header>

        <main className="container">
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          {tab === 'scopes' && (
            <section className="card">
              <div className="card-head">
                <h2 className="card-title">新增 scope 模板</h2>
                <span className="badge warn">高危 · 需二次确认</span>
                <div className="topbar-spacer" />
                <span className="card-sub">须原样输入模板文本方可提交</span>
              </div>
              <div className="card-body">
                <div className="form-grid" style={{ maxWidth: '520px' }}>
                  <div className="field">
                    <label htmlFor="scope-template">模板</label>
                    <input
                      id="scope-template"
                      placeholder="如 rights:{uid}:read"
                      value={template}
                      onChange={(e) => setTemplate(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="scope-desc">描述</label>
                    <input
                      id="scope-desc"
                      placeholder="用途说明"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="scope-confirm">原样输入模板以确认</label>
                    <input
                      id="scope-confirm"
                      placeholder={template.trim() || '模板'}
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                    />
                  </div>
                  <div className="row">
                    <button
                      className="btn btn-primary"
                      type="button"
                      disabled={!confirmed}
                      onClick={onCreateScope}
                    >
                      新增模板
                    </button>
                    {!confirmed && <span className="hint">输入模板原文后解锁</span>}
                  </div>
                </div>
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">{current?.label}</h2>
              <div className="topbar-spacer" />
              <span className="card-sub">共 {rows.length} 条</span>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column.key}
                        className={column.kind === 'num' ? 'num' : undefined}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index}>
                      {columns.map((column) => {
                        const text = formatCell(row, column)
                        if (isBadge(column)) {
                          return (
                            <td key={column.key}>
                              <span className={`badge ${badgeTone(column, row)}`}>{text}</span>
                            </td>
                          )
                        }
                        const mono = column.kind === 'text' && column.key !== 'name'
                        return (
                          <td
                            key={column.key}
                            className={[
                              column.kind === 'num' ? 'num' : '',
                              mono ? 'mono' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            {text}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!loading && rows.length === 0 && <p className="empty">暂无数据</p>}
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}

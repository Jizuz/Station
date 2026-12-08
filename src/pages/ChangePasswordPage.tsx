import { useState, type FormEvent } from 'react'
import { changePassword } from '../api/admin'

/** 首登强制改密页（must_change_pwd=1 时强制跳转至此）。 */
export function ChangePasswordPage({ onDone }: { onDone?: () => void }) {
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    try {
      await changePassword(oldPassword, newPassword)
      onDone?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : '改密失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="gate">
      <div className="gate-card">
        <div className="gate-head">
          <span className="gate-mark" aria-hidden="true">
            St
          </span>
          <h1 className="gate-title">修改初始口令</h1>
          <p className="gate-sub">首次登录须先修改初始口令</p>
        </div>

        <form className="stack" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="old-password">原口令</label>
            <input
              id="old-password"
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <div className="field">
            <label htmlFor="new-password">新口令</label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? '提交中…' : '提交'}
          </button>
        </form>
      </div>
    </main>
  )
}

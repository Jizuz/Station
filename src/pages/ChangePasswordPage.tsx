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
    <main className="page">
      <h1>修改初始口令</h1>
      <form onSubmit={onSubmit}>
        <label>
          原口令
          <input
            type="password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <label>
          新口令
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? '提交中…' : '提交'}
        </button>
      </form>
    </main>
  )
}

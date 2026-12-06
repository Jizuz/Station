import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { isValidMobile, submitCredentials } from '../api/portal'

/**
 * 登录门户（SSO 入口）。
 *
 * 凭据提交给用户中心（经网关 `/portal/**`）：成功后 AS 会话 Cookie 落网关统一域，
 * 后续访问受保护页面即已登录。
 */
export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading) return
    if (!isValidMobile(mobile)) {
      setError('请输入 11 位手机号')
      return
    }
    setLoading(true)
    setError('')
    try {
      await submitCredentials({ mobile: mobile.trim(), password })
      const back = params.get('return') ?? '/admin'
      navigate(back, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <h1>平台用户中心</h1>
      <form onSubmit={onSubmit}>
        <label>
          手机号
          <input
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            inputMode="numeric"
            autoComplete="username"
          />
        </label>
        <label>
          口令
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? '登录中…' : '登录'}
        </button>
      </form>
      <p className="hint">未注册的手机号将自动建户（登录即注册）。</p>
    </main>
  )
}

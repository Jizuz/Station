import { useState, type FormEvent } from 'react'
import { startLogin } from '../api/auth'
import { isValidAccount, submitCredentials } from '../api/portal'
import { extractReturnUrl } from '../api/portalReturn'
import { GATEWAY_ORIGIN } from '../config'

/**
 * 登录门户（SSO 入口）。
 *
 * 凭据提交给用户中心（经网关 `/portal/**`）：成功后 AS 会话 Cookie 落网关统一域，
 * 后续访问受保护页面即已登录；随后走授权码 + PKCE 换令牌。
 */
export function LoginPage() {
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading) return
    if (!isValidAccount(mobile)) {
      setError('请输入登录账号')
      return
    }
    setLoading(true)
    setError('')
    try {
      // 1) 凭据提交给用户中心（经网关 /portal/**）→ 建立 AS 会话；
      await submitCredentials({ mobile: mobile.trim(), password })
      // 2) 被别处发起（?return=<原授权请求地址>）时，**回到那个授权请求**——
      //    AS 续签后给发起方签发授权码，浏览器随之回到发起方的 /callback。
      //    没有 return（直接访问本门户）→ 走 Station 自己的授权码流程。
      const returnUrl = extractReturnUrl(window.location.search, GATEWAY_ORIGIN)
      if (returnUrl) {
        window.location.href = returnUrl
        return
      }
      // 3) 跳授权端点换授权码（PKCE）→ 回跳 /callback 兑换令牌。
      //    未登录态由 AS 侧拦截并续签，不必在此自行判断。
      await startLogin()
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败')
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
          <h1 className="gate-title">平台用户中心</h1>
          <p className="gate-sub">Station · 统一登录门户</p>
        </div>

        <form className="stack" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="login-mobile">手机号</label>
            <input
              id="login-mobile"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              inputMode="numeric"
              autoComplete="username"
              placeholder="手机号 / 账号（如 admin）"
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">口令</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="登录口令"
            />
          </div>

          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? '登录中…' : '登录'}
          </button>
        </form>

        <p className="gate-foot">
          手机号登录：未注册将自动建户（登录即注册）；系统账号请直接输入账号名。
        </p>
      </div>
    </main>
  )
}

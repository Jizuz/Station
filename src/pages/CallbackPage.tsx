/**
 * 授权回调页（task 13.5）。
 *
 * 授权端点回跳带 `code` + `state`：
 * - 校验 state（不匹配即拒绝，**不发起兑换**）；
 * - 以 code + code_verifier 换令牌并落地；
 * - 成功后整页跳转 `/admin`（令牌已在会话存储中，守卫重新探测）。
 */
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { clearPending, exchangeCode, loadPending } from '../api/auth'
import { handleCallback } from '../api/oidc'

export function CallbackPage() {
  const [params] = useSearchParams()
  const [error, setError] = useState('')

  useEffect(() => {
    void (async () => {
      const result = await handleCallback(
        {
          code: params.get('code') ?? undefined,
          state: params.get('state') ?? undefined,
          error: params.get('error') ?? undefined,
          error_description: params.get('error_description') ?? undefined,
        },
        { loadPending, clearPending, exchangeCode },
      )
      if (result.ok) {
        // 整页跳转：让会话守卫基于已落地的令牌重新探测
        window.location.assign('/admin')
        return
      }
      setError(result.error)
    })()
  }, [params])

  if (error) {
    return (
      <main className="gate">
        <div className="gate-card">
          <div className="gate-head">
            <h1 className="gate-title">登录失败</h1>
            <p className="gate-sub">{error}</p>
          </div>
          <a className="btn" href="/login">
            返回登录
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="gate">
      <div className="loading">
        <span className="spinner" aria-hidden="true" />
        <span>正在完成登录…</span>
      </div>
    </main>
  )
}

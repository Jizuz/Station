import { useEffect, useState } from 'react'
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { probeSession } from './api/admin'
import { refreshTokens } from './api/auth'
import { getAccessToken, loadRefreshToken } from './api/tokenStore'
import { resolveSessionState, type SessionFacts } from './auth/session'
import { AdminPage } from './pages/AdminPage'
import { CallbackPage } from './pages/CallbackPage'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { LoginPage } from './pages/LoginPage'

/**
 * Station 门户根组件。
 *
 * 会话守卫：未登录 → 登录门户；首登强制改密 → 改密页；否则 → 管理台。
 */
export default function App() {
  return (
    <Router>
      <StationRoutes />
    </Router>
  )
}

/** 路由与会话守卫（置于 Router 内，才能感知路由变化重新探测）。 */
function StationRoutes() {
  const location = useLocation()
  const [facts, setFacts] = useState<SessionFacts | null>(null)

  useEffect(() => {
    let cancelled = false
    // 路由变化 → 重新探测（探测中显示加载态，避免拿旧结论跳登录页）
    setFacts(null)
    void (async () => {
      // 无 access 令牌但有 refresh 令牌 → 先静默续期
      if (!getAccessToken() && loadRefreshToken()) {
        await refreshTokens()
      }
      const probed = await probeSession()
      if (!cancelled) setFacts(probed)
    })()
    return () => {
      cancelled = true
    }
  }, [location.pathname])

  const state = facts ? resolveSessionState(facts) : null

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/callback" element={<CallbackPage />} />
      <Route
        path="/admin"
        element={
          state === null ? (
            <div className="loading">
              <span className="spinner" aria-hidden="true" />
              <span>加载中…</span>
            </div>
          ) : state.kind === 'login' ? (
            <Navigate to="/login?return=/admin" replace />
          ) : state.kind === 'change-password' ? (
            <ChangePasswordPage
              onDone={() =>
                setFacts({ authenticated: true, mustChangePassword: false })
              }
            />
          ) : (
            <AdminPage />
          )
        }
      />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}

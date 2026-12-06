import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom'
import { probeSession } from './api/admin'
import { resolveSessionState } from './auth/session'
import { AdminPage } from './pages/AdminPage'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { LoginPage } from './pages/LoginPage'

/**
 * Station 门户根组件。
 *
 * 会话守卫：未登录 → 登录门户；首登强制改密 → 改密页；否则 → 管理台。
 */
export default function App() {
  const [state, setState] = useState<
    { kind: 'loading' } | { kind: 'login' } | { kind: 'change-password' } | { kind: 'ready' }
  >({ kind: 'loading' })

  useEffect(() => {
    void probeSession().then((facts) => setState(resolveSessionState(facts)))
  }, [])

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/admin"
          element={
            state.kind === 'login' ? (
              <Navigate to="/login?return=/admin" replace />
            ) : state.kind === 'change-password' ? (
              <ChangePasswordPage onDone={() => setState({ kind: 'ready' })} />
            ) : state.kind === 'loading' ? (
              <p>加载中…</p>
            ) : (
              <AdminPage />
            )
          }
        />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Router>
  )
}

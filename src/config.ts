/**
 * Station 门户配置。
 *
 * 所有接口**一律经 DubheHub 网关**（:19080）进入：
 * - 登录门户提交 → `/portal/login`（网关直通限流 → user-center）；
 * - 管理面 → `/admin/**`（网关 auth 模式：RS256/JWKS 验签后注入身份头）。
 */

/** 网关根地址（构建期注入）。 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:19080'

/** 接口地址 */
export const api = {
  /** 登录门户提交（建立 AS 会话；登录即注册在用户中心侧完成） */
  portalLogin: `${API_BASE_URL.replace(/\/$/, '')}/portal/login`,
  /** OIDC 协议端点（管理台自身也是 OIDC RP） */
  oidc: {
    authorize: `${API_BASE_URL.replace(/\/$/, '')}/oauth/authorize`,
    token: `${API_BASE_URL.replace(/\/$/, '')}/oauth/token`,
    logout: `${API_BASE_URL.replace(/\/$/, '')}/oauth/logout`,
  },
  admin: {
    users: `${API_BASE_URL.replace(/\/$/, '')}/admin/user/page`,
    user: (id: number | string) => `${API_BASE_URL.replace(/\/$/, '')}/admin/user/${id}`,
    disable: (id: number | string) =>
      `${API_BASE_URL.replace(/\/$/, '')}/admin/user/${id}/disable`,
    enable: (id: number | string) =>
      `${API_BASE_URL.replace(/\/$/, '')}/admin/user/${id}/enable`,
    resetPassword: (id: number | string) =>
      `${API_BASE_URL.replace(/\/$/, '')}/admin/user/${id}/reset-password`,
    roles: (id: number | string) => `${API_BASE_URL.replace(/\/$/, '')}/admin/user/${id}/roles`,
    role: `${API_BASE_URL.replace(/\/$/, '')}/admin/role`,
    roleScopes: (id: number | string) =>
      `${API_BASE_URL.replace(/\/$/, '')}/admin/role/${id}/scopes`,
    scope: `${API_BASE_URL.replace(/\/$/, '')}/admin/scope`,
    client: `${API_BASE_URL.replace(/\/$/, '')}/admin/client`,
    clientPage: `${API_BASE_URL.replace(/\/$/, '')}/admin/client/page`,
    audit: `${API_BASE_URL.replace(/\/$/, '')}/admin/audit/page`,
    passwordChange: `${API_BASE_URL.replace(/\/$/, '')}/admin/password/change`,
  },
} as const

/** OIDC 客户端配置（管理台自身也是 RP：授权码 + PKCE）。 */
export const oidc = {
  clientId: import.meta.env.VITE_OIDC_CLIENT_ID ?? 'station',
  clientSecret: import.meta.env.VITE_OIDC_CLIENT_SECRET ?? '',
  scope: 'openid',
  redirectUri:
    import.meta.env.VITE_OIDC_REDIRECT_URI ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}/callback`
      : '/callback'),
} as const

/**
 * Station 门户配置。
 *
 * 所有接口**一律经 DubheHub 网关**（:19080）进入：
 * - 登录门户提交 → `/portal/login`（网关直通限流 → user-center）；
 * - 管理面 → `/admin/**`（网关 auth 模式：RS256/JWKS 验签后注入身份头）。
 *
 * **开发期同源代理**（默认）：浏览器只与 Station 自己的源（:5174）交互，
 * 由 Vite 代理把 `/gw/**`（剥离前缀）转发到网关——这样 AS 会话 Cookie 落**同源**
 * （免受第三方 Cookie 策略影响），也免跨域。
 * 生产构建则走构建期注入的网关地址（`VITE_API_BASE_URL`）。
 */

/** 网关根地址（生产/直连；开发期默认同源相对路径，由 Vite 代理转发）。 */
export const API_BASE_URL = import.meta.env.DEV
  ? (import.meta.env.VITE_DEV_API_PREFIX ?? '/gw')
  : (import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:19080')

/**
 * 网关 origin（**回跳白名单**）。
 *
 * 登录门户被 302 进来时带着 `?return=<原授权请求地址>`；登录成功后只能跳回
 * 网关 origin 内的授权端点，其余一律忽略——`return` 是开放重定向面。
 * 开发期取 Vite 代理的目标（真实网关地址），生产取 VITE_API_BASE_URL。
 */
export const GATEWAY_ORIGIN = import.meta.env.DEV
  ? (import.meta.env.VITE_DEV_PROXY_TARGET ?? 'http://127.0.0.1:19080')
  : (import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:19080')

/** 接口地址 */
export const api = {
  /** 登录门户提交（建立 AS 会话；登录即注册在用户中心侧完成） */
  portalLogin: `${API_BASE_URL.replace(/\/$/, '')}/portal/login`,
  /** OIDC 协议端点（管理台自身也是 OIDC RP） */
  oidc: {
    authorize: `${API_BASE_URL.replace(/\/$/, '')}/oauth/authorize`,
    token: `${API_BASE_URL.replace(/\/$/, '')}/oauth/token`,
    revoke: `${API_BASE_URL.replace(/\/$/, '')}/oauth/revoke`,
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

/** 应用级配置。 */
export const app = {
  /** 授权回调路径（与用户中心 sys_client 登记的 redirect_uri 一致）。 */
  callbackPath: '/callback',
} as const

/**
 * OIDC 客户端配置（管理台自身也是 RP：授权码 + PKCE）。
 *
 * **公共客户端**：只凭 client_id + PKCE 认证——密钥若进浏览器产物，
 * 任何人取到产物即可冒充客户端（design D29）。
 */
export const oidc = {
  clientId: import.meta.env.VITE_OIDC_CLIENT_ID ?? 'station',
  scope: 'openid',
  redirectUri:
    import.meta.env.VITE_OIDC_REDIRECT_URI ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${app.callbackPath}`
      : app.callbackPath),
} as const

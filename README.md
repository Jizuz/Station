# Station —— 平台用户中心门户

用户中心的管理面与统一登录门户（React 19 + Vite + TypeScript，:5174）。
**所有接口一律经 DubheHub 网关（:19080）进入**：

| SPA 路由 | 网关路由 | 说明 |
|---|---|---|
| `/login` | `/portal/**` 直通 | 统一登录门户：凭据提交给**用户中心**（登录即注册）；成功即建立 AS 会话（HttpOnly + SameSite=Lax） |
| `/callback` | `/oauth/authorize` + `/oauth/token` | 授权回调页：校验 state → 用授权码 + PKCE 换令牌 |
| `/admin` | `/admin/**` auth | 管理台：用户 / 角色 / scope 字典 / 客户端 / 审计 |

## 登录链路（管理台自身也是 OIDC RP）

```
① /login 提交凭据  →  POST /portal/login     （经网关；AS 会话 Cookie 落网关同域）
② 跳授权端点       →  GET  /oauth/authorize （PKCE S256 + state）
③ 回跳             →  /callback?code=...    （state 校验，不匹配即拒绝且不兑换）
④ 换令牌           →  POST /oauth/token     （code + code_verifier，公共客户端免密钥）
⑤ 进管理台         →  /admin                （Bearer → 网关 RS256 验签 → 用户中心 RBAC）
```

- **口令不经本前端提交给业务服务**：只提交给用户中心登录门户；前端只消费授权码换来的令牌。
- **令牌落地**：access 驻会话存储（tab 级）、refresh 持久化（可静默续期）；登出走 `/oauth/revoke`。
- **PKCE**：只支持 S256；`state` 不匹配时**不发起兑换**。
- **公共客户端**：只凭 `client_id` + PKCE 认证，**前端不持有密钥**（密钥进浏览器产物即等于公开）。

## 登录账号

| 账号 | 说明 |
|---|---|
| 11 位手机号 | 普通用户；**未注册登录即建户**（登录即注册） |
| 系统账号（如 `admin`） | 平台管理员（种子内置）；**已登记**才可登录，首登强制改密 |

前端只校验「账号非空」，格式由服务端裁定（未登记的非手机号账号返回 `40106`）；
令牌带 `must_change_pwd` 标记时，前端主动跳改密页（服务端在管理写操作上兜底拦截）。

## 会话与权限

- **会话守卫**（`src/auth/session.ts`）：未登录 → 引导门户；`must_change_pwd=1`（首登强制改密）→ 强制跳改密页；否则进入管理台。
  判定依据是一次轻量管理调用反推（`probeSession`）——**AS 会话 Cookie 是 HttpOnly**，前端不读 Cookie。
- **管理权限**由用户中心按令牌 scope 判定（方法级 `@PreAuthorize`）：`admin:user:read` / `admin:user:write` / `admin:role:write` / `admin:scope:write` / `admin:client:write` / `admin:audit:read`。
- **高危变更**（scope 字典增删改、客户端注册与回调地址变更）须**原样输入模板**二次确认（`confirmHighRisk`），且审计条目标记 `high_risk`。

## 开发

```bash
npm install
cp .env.example .env      # VITE_API_BASE_URL 指向网关；VITE_OIDC_CLIENT_SECRET 与用户中心 sys_client 一致
npm run dev                # :5174
npm test                   # vitest 40/40（门户提交 / 会话守卫 / PKCE 与回调 / 令牌端点 / 管理面与高危确认）
npm run build
```

### 开发期同源代理

开发期浏览器只与 `:5174` 交互：接口走 `/gw/**` 前缀，由 Vite 代理**剥离前缀**转发到网关。

- **同源**：AS 会话 Cookie 落 `localhost:5174`（host-only），不受第三方 Cookie 策略影响，也不依赖网关 CORS；
- **不撞名**：SPA 路由 `/admin` 与接口前缀同名会让整页跳转发给网关（404），故接口统一挂 `/gw`；
- 生产构建直连 `VITE_API_BASE_URL`，无 `/gw` 前缀。

相关环境变量：`VITE_DEV_PROXY_TARGET`（代理目标，默认 `http://127.0.0.1:19080`）、`VITE_DEV_API_PREFIX`（默认 `/gw`）。

## 界面

- **设计令牌**（`src/index.css`）：颜色 / 圆角 / 阴影 / 排版，深色模式跟随系统；
- **组件样式**（`src/App.css`）：外壳、卡片、表格、徽标、按钮、表单、登录卡片；
- **左侧竖排菜单**（`.sidenav`）：可**收缩为图标态**（248px → 72px，收起按钮在菜单底部），
  折叠状态持久化到 `localStorage`（`station.sidebar.collapsed`）；窄屏（≤860px）自动图标态；
  菜单图标为内联 SVG（`src/components/icons.tsx`，不引第三方图标库）；
- **表格渲染**：按页签声明列（`src/pages/columns.ts`），布尔 / 状态 / 高危 / 时间统一文案
  与徽标语义色——不再直吐 JSON。

## 目录

```
src/
├── api/
│   ├── client.ts    # 统一请求层：Bearer 注入 + {code,msg,data,trace_id} 解析
│   ├── oidc.ts      # PKCE / state / 授权地址 / 回调校验（纯逻辑）
│   ├── tokenStore.ts# access（会话存储）/ refresh（持久化）令牌落地
│   ├── auth.ts      # 发起登录 / 兑换 / 续期 / 登出（协议端点，标准格式解析）
│   ├── portal.ts    # 登录门户提交（凭据只给用户中心）
│   └── admin.ts     # 管理面接口 + 高危二次确认
├── auth/session.ts  # 会话守卫（三态分流，纯函数）
├── components/
│   └── icons.tsx    # 侧栏内联 SVG 图标（用户/角色/密钥/终端/清单/登出/面板）
├── pages/
│   ├── columns.ts   # 管理台列定义与单元格格式化（纯逻辑）
│   ├── LoginPage.tsx / CallbackPage.tsx / ChangePasswordPage.tsx
│   └── AdminPage.tsx
├── index.css        # 设计令牌与基础样式
└── App.css          # 组件样式
```

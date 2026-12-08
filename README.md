# Station —— 平台用户中心门户

> 用户中心的**管理面**与**统一登录门户**（React 19 + Vite + TypeScript，:5174）。
> 独立仓库；**所有接口一律经 DubheHub 网关（:19080）进入**——前端不直连任何后端。

| 维度 | 值 |
|---|---|
| 栈 | React 19 · Vite 8 · TypeScript 5 · vitest |
| 端口 | `5174`（开发期 `/gw/**` 由 Vite 同源代理转发到网关） |
| 认证 | **公共客户端**（`client_id=station`）+ PKCE(S256) 授权码流，**前端不持有密钥** |
| 上游 | DubheHub 网关 :19080 → user-center :18090（AS / 管理面） |

## 1. 架构设计

### 1.1 在平台中的位置

```
Chatte :5173 ─┐                                    ┌──────────────────────────────┐
               ├─► DubheHub APISIX :19080（唯一入口）─┤ /oauth/*  /.well-known/*      │
Station :5174 ─┘        （四类流量模式）            │ /portal/*  → user-center :18090
                                                    │ /admin/*   → user-center :18090
                                                    └──────────────────────────────┘
```

- **Station 只做两件事**：登录门户（收集凭据 → 换取授权码）与管理台（用户/角色/scope/客户端/审计）。
- **不碰身份域**：签发、验签、RBAC 判定全在 user-center；前端只是 OIDC RP。
- **不直连后端**：所有请求经网关（网关做 RS256 验签 → 注入身份头 → 转发）。

### 1.2 登录链路（管理台自身也是 OIDC RP）

```
① /login 提交凭据  →  POST /portal/login     （经网关；AS 会话 Cookie 落网关同域）
② 跳授权端点       →  GET  /oauth/authorize （PKCE S256 + state）
③ 回跳             →  /callback?code=...    （state 校验，不匹配即拒绝且不兑换）
④ 换令牌           →  POST /oauth/token     （code + code_verifier，公共客户端免密钥）
⑤ 进管理台         →  /admin                （Bearer → 网关 RS256 验签 → 用户中心 RBAC）
```

![Station 登录门户](docs/screenshots/login.png)

### 1.3 管理台

![Station 管理台](docs/screenshots/admin-console.png)

| SPA 路由 | 网关路由 | 说明 |
|---|---|---|
| `/login` | `/portal/**` 直通 | 统一登录门户：凭据提交给**用户中心**（登录即注册）；成功即建立 AS 会话（HttpOnly + SameSite=Lax） |
| `/callback` | `/oauth/authorize` + `/oauth/token` | 授权回调页：校验 state → 用授权码 + PKCE 换令牌 |
| `/admin` | `/admin/**` auth | 管理台：用户 / 角色 / scope 字典 / 客户端 / 审计 |

## 2. 关键设计思路

| # | 决策 | 为什么 | 取舍 / 影响 |
|---|---|---|---|
| 1 | **公共客户端**（无 `client_secret`，只凭 `client_id` + PKCE） | 密钥一旦进浏览器产物，任何人取到产物即可冒充客户端发起授权码兑换 | 放弃「客户端密钥」这道防线，换取 SPA 不泄密；安全性由 PKCE(S256) + `state` 承担 |
| 2 | **开发期同源代理 `/gw`** | AS 会话 Cookie 落 `localhost:5174`（host-only），不受第三方 Cookie 策略影响，也不依赖网关 CORS | 接口在开发期多一个前缀；生产构建直连 `VITE_API_BASE_URL`，无前缀 |
| 3 | **`/gw` 前缀而非按路径代理** | SPA 路由 `/admin` 与接口前缀同名会让整页跳转发给网关（404，控制台进不去） | 开发期接口统一挂 `/gw` 前缀 |
| 4 | **`state` 不匹配即拒绝且不发起兑换** | 授权码回跳可能被伪造；先校验再兑换是 CSRF 防护的底线 | 校验失败即中断登录，需重新发起 |
| 5 | **令牌带 `must_change_pwd` 时主动跳改密页** | 服务端只在管理**写**操作时兜底拦截（40302），读操作放行——前端若只靠读探测，永远发现不了要改密 | 前端解析令牌仅用于界面分流；信任锚点仍是服务端验签 |
| 6 | **前端只校验「账号非空」** | 系统账号（如 `admin`）不是手机号；格式由服务端裁定（未登记返回 40106） | 前端不再拦「11 位手机号」，避免把系统账号挡在门外 |
| 7 | **access 驻会话存储 / refresh 持久化** | access token 短命（tab 级即弃），refresh token 长命（跨刷新静默续期） | 登出须同时清两端并吊销（`/oauth/revoke`） |
| 8 | **表格按页签声明列**（`pages/columns.ts`） | 直吐 `JSON.stringify(row)` 既不可读也无法对齐；布尔/状态/高危/时间需要统一语义 | 列定义与字段耦合，新增字段需同步声明 |

## 3. 启动流程

### 3.1 前置依赖

| 依赖 | 版本 / 地址 | 必需 | 说明 |
|---|---|---|---|
| Node.js | ≥ 20（开发用 v24） | ✅ | Vite 8 / React 19 |
| DubheHub 网关 | `http://127.0.0.1:19080` | ✅ | 唯一入口；`/oauth` `/portal` `/admin` 三组路由必须已注册 |
| user-center | `http://127.0.0.1:18090` | ✅ | AS（签发 / 验签 / 管理面）；网关的 JWKS 地址指向它 |
| MySQL / Redis | 见 user-center | ✅ | user-center 的依赖，Station 本身不直连 |

### 3.2 启本系统

```bash
npm install
cp .env.example .env     # VITE_API_BASE_URL 指向网关；VITE_OIDC_CLIENT_ID=station
npm run dev               # → http://localhost:5174
```

环境变量：

| 变量 | 默认 | 说明 |
|---|---|---|
| `VITE_API_BASE_URL` | `http://127.0.0.1:19080` | 网关根地址（生产构建用；开发期经 `/gw` 代理） |
| `VITE_DEV_PROXY_TARGET` | `http://127.0.0.1:19080` | 开发期 Vite 代理目标 |
| `VITE_DEV_API_PREFIX` | `/gw` | 开发期接口前缀（避免与 SPA 路由撞名） |
| `VITE_OIDC_CLIENT_ID` | `station` | 须与 user-center `sys_client` 登记一致 |
| `VITE_OIDC_REDIRECT_URI` | `http://localhost:5174/callback` | 须在 `sys_client.redirect_uris` 白名单内 |

> **公共客户端无需 `VITE_OIDC_CLIENT_SECRET`**（2026-12 技改后移除）。

### 3.3 全系统启动顺序（自底向上）

```
1. MySQL :13306（开发库）+ Redis :6379
2. DubheHub 网关 :19080（docker compose）+ 控制面 :18081
3. user-center :18090（AS / 管理面；本地可关 Nacos discovery）
4. YiBot :8000 · HolaRAG :8080 · mcp-servers :8090（业务侧依赖）
5. Chatte :5173 · Station :5174（前端）
```

### 3.4 验证

```bash
curl -s http://127.0.0.1:19080/.well-known/openid-configuration | head -c 120   # 网关可达
# 浏览器打开 http://localhost:5174/login → 用 admin/admin 登录 → 首登跳改密页 → 进管理台
npm test                # vitest 47/47
npm run build
```

## 4. 对接方法

### 4.1 接口契约

前端**只调网关**，路径与语义如下（网关 → user-center 转发）：

| 前端调用 | 网关路由 | 鉴权 | 响应结构 |
|---|---|---|---|
| `POST /portal/login` | `/portal/**` 直通（限流） | 无（凭据只给用户中心） | 成功 302 + `Set-Cookie: SESSION`；失败 `{code:40105,msg,data,trace_id}` |
| `GET /oauth/authorize` | `/oauth/**` 直通（限流） | AS 会话 Cookie | 302 → `redirect_uri?code=...&state=...` |
| `POST /oauth/token` | `/oauth/**` 直通（限流） | `client_id` + PKCE | RFC 6749 标准格式 `{access_token,refresh_token,token_type,expires_in}`；失败 `{error,error_description}` |
| `POST /oauth/revoke` | `/oauth/**` 直通（限流） | `client_id` | 200 空体 |
| `GET /admin/**` | `/admin/**` auth（RS256 验签 → 身份头注入） | `Authorization: Bearer` | `{code,msg,data,trace_id}`（`code=0` 成功） |

**业务码**（统一响应包装）：`0` 成功 ｜ `40105` 凭据错误（不区分账号存在性）｜ `40106` 账号格式非法 ｜ `40301` 管理权限不足 ｜ `40302` 尚需修改初始口令 ｜ `50000` 系统错误。

### 4.2 调用示例

```bash
# ① 登录（建立 AS 会话；Cookie 落网关同域）
curl -i -c jar -X POST http://127.0.0.1:19080/portal/login \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'mobile=13800008888' --data-urlencode 'password=admin'

# ② 授权（带会话 → 拿授权码）
curl -i -b jar -c jar \
  "http://127.0.0.1:19080/oauth/authorize?response_type=code&client_id=station\
&redirect_uri=http%3A%2F%2Flocalhost%3A5174%2Fcallback&scope=openid&state=S&\
code_challenge=CH&code_challenge_method=S256"

# ③ 换令牌（公共客户端：只带 client_id + PKCE）
curl -X POST http://127.0.0.1:19080/oauth/token \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'grant_type=authorization_code' --data-urlencode 'code=CODE' \
  --data-urlencode 'code_verifier=VERIFIER' \
  --data-urlencode 'redirect_uri=http://localhost:5174/callback' \
  --data-urlencode 'client_id=station'

# ④ 管理面（Bearer）
curl -s http://127.0.0.1:19080/admin/user/page -H "Authorization: Bearer $ACCESS_TOKEN"
```

### 4.3 接入新前端（本仓为参照实现）

1. 在 user-center `sys_client` 登记客户端：`client_id` / `redirect_uris` / `require_pkce=1` / `client_secret` **留空**（公共客户端）；
2. 前端按本仓 `api/oidc.ts` + `api/auth.ts` + `api/tokenStore.ts` 三件套实现（纯逻辑，可直接复制）；
3. 回跳地址须进 `redirect_uris` 白名单（精确匹配，不支持通配）。

## 5. 会话与权限

- **会话守卫**（`src/auth/session.ts`）：未登录 → 引导门户；`must_change_pwd=1`（首登强制改密）→ 强制跳改密页；否则进入管理台。
  判定依据是一次轻量管理调用反推（`probeSession`）——**AS 会话 Cookie 是 HttpOnly**，前端不读 Cookie。
- **管理权限**由用户中心按令牌 scope 判定（方法级 `@PreAuthorize`）：`admin:user:read` / `admin:user:write` / `admin:role:write` / `admin:scope:write` / `admin:client:write` / `admin:audit:read`。
- **高危变更**（scope 字典增删改、客户端注册与回调地址变更）须**原样输入模板**二次确认（`confirmHighRisk`），且审计条目标记 `high_risk`。

## 6. 登录账号

| 账号 | 说明 |
|---|---|
| 11 位手机号 | 普通用户；**未注册登录即建户**（登录即注册） |
| 系统账号（如 `admin`） | 平台管理员（种子内置）；**已登记**才可登录，首登强制改密 |

前端只校验「账号非空」，格式由服务端裁定（未登记的非手机号账号返回 `40106`）；
令牌带 `must_change_pwd` 标记时，前端主动跳改密页（服务端在管理写操作上兜底拦截）。

## 7. 界面

- **设计令牌**（`src/index.css`）：颜色 / 圆角 / 阴影 / 排版，深色模式跟随系统；
- **组件样式**（`src/App.css`）：外壳、卡片、表格、徽标、按钮、表单、登录卡片；
- **左侧竖排菜单**（`.sidenav`）：可**收缩为图标态**（248px → 72px，收起按钮在菜单底部），
  折叠状态持久化到 `localStorage`（`station.sidebar.collapsed`）；窄屏（≤860px）自动图标态；
  菜单图标为内联 SVG（`src/components/icons.tsx`，不引第三方图标库）；
- **当前登录人**：顶栏右侧「头像 + 姓名 + 账号 + 角色徽标」，自令牌声明读出。

## 8. 目录

```
src/
├── api/
│   ├── client.ts    # 统一请求层：Bearer 注入 + {code,msg,data,trace_id} 解析
│   ├── oidc.ts      # PKCE / state / 授权地址 / 回调校验（纯逻辑）
│   ├── tokenStore.ts# access（会话存储）/ refresh（持久化）令牌落地
│   ├── auth.ts      # 发起登录 / 兑换 / 续期 / 登出（协议端点，标准格式解析）
│   ├── portal.ts    # 登录门户提交（凭据只给用户中心）
│   └── admin.ts     # 管理面接口 + 高危二次确认
├── auth/
│   ├── session.ts   # 会话守卫（三态分流，纯函数）
│   └── token.ts     # 令牌声明解析（当前登录人 / 首登改密标记）
├── components/
│   └── icons.tsx    # 侧栏内联 SVG 图标（用户/角色/密钥/终端/清单/登出/面板）
├── pages/
│   ├── columns.ts   # 管理台列定义与单元格格式化（纯逻辑）
│   ├── LoginPage.tsx / CallbackPage.tsx / ChangePasswordPage.tsx
│   └── AdminPage.tsx
├── index.css        # 设计令牌与基础样式
└── App.css          # 组件样式
```

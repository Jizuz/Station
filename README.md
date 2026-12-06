# Station —— 平台用户中心门户

用户中心的管理面与统一登录门户（React 19 + Vite + TypeScript，:5174）。
**所有接口一律经 DubheHub 网关（:19080）进入**：

| 路由 | 网关路由 | 说明 |
|---|---|---|
| `/login` | `/portal/**` 直通 | 统一登录门户：凭据提交给**用户中心**（登录即注册）；成功即在网关统一域建立 AS 会话（HttpOnly + SameSite=Lax） |
| `/admin` | `/admin/**` auth | 管理台：用户 / 角色 / scope 字典 / 客户端 / 审计 |

## 会话与权限

- **会话守卫**（`src/auth/session.ts`）：未登录 → 引导门户；`must_change_pwd=1`（首登强制改密）→ 强制跳改密页；否则进入管理台。
  判定依据是一次轻量管理调用反推（`probeSession`）——**AS 会话 Cookie 是 HttpOnly**，前端不读 Cookie。
- **管理权限**由用户中心按令牌 scope 判定（方法级 `@PreAuthorize`）：`admin:user:read` / `admin:user:write` / `admin:role:write` / `admin:scope:write` / `admin:client:write` / `admin:audit:read`。
- **高危变更**（scope 字典增删改、客户端注册与回调地址变更）须**原样输入模板**二次确认（`confirmHighRisk`），且审计条目标记 `high_risk`。

## 开发

```bash
npm install
cp .env.example .env      # VITE_API_BASE_URL 指向网关
npm run dev                # :5174
npm test                   # vitest 13/13（门户提交 / 会话守卫 / 管理面与高危确认）
npm run build
```

## 目录

```
src/
├── api/
│   ├── client.ts   # 统一请求层：Bearer 注入 + {code,msg,data,trace_id} 解析
│   ├── portal.ts   # 登录门户提交（凭据只给用户中心）
│   └── admin.ts    # 管理面接口 + 高危二次确认
├── auth/session.ts # 会话守卫（三态分流，纯函数）
└── pages/          # 登录门户 / 管理台 / 改密页
```

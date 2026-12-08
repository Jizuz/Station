/**
 * 管理面接口（用户 / 角色 / scope / 客户端 / 审计）。
 *
 * **高危变更**（scope 字典增删改、客户端注册与回调地址变更）需**二次确认**：
 * 操作者须原样输入被改模板（`confirmText`），避免误操作。
 */

import { api } from '../config'
import { parseMustChangePwd } from '../auth/token'
import {
  BIZ_FORBIDDEN,
  BIZ_PASSWORD_CHANGE_REQUIRED,
  BizError,
  clientDeps,
  getJson,
  postJson,
} from './client'
import type { SessionFacts } from '../auth/session'

/** 分页数据。 */
export interface Page<T> {
  total: number
  list: T[]
}

/** 用户行。 */
export interface AdminUser {
  id: number
  mobile: string
  name: string
  disabled: number
  must_change_pwd: number
}

/** 角色行。 */
export interface AdminRole {
  id: number
  code: string
  name: string
  builtin: number
}

/** scope 字典行。 */
export interface AdminScope {
  id: number
  template: string
  description: string
  high_risk: number
  enabled: number
}

/** 客户端行。 */
export interface AdminClient {
  id: number
  client_id: string
  client_name: string
  redirect_uris: string
  post_logout_uris: string
  enabled: number
}

/** 审计条目。 */
export interface AuditEntry {
  id: number
  admin_uid: number
  action: string
  target_type: string
  target_id: string
  detail: string
  trace_id: string
  high_risk: number
  gmt_create: string
}

/**
 * 二次确认校验：输入须与模板**逐字相同**。
 *
 * @param template 被改模板
 * @param confirmText 操作者输入
 * @returns 确认通过则 {@code true}
 */
export function confirmHighRisk(template: string, confirmText: string): boolean {
  return confirmText === template
}

/** 用户分页。 */
export function fetchUsers(keyword?: string): Promise<Page<AdminUser>> {
  const query = keyword ? `?keyword=${encodeURIComponent(keyword)}` : ''
  return getJson<Page<AdminUser>>(`${api.admin.users}${query}`)
}

/** 封禁用户。 */
export function disableUser(id: number | string): Promise<unknown> {
  return postJson(`${api.admin.disable(id)}`, {})
}

/** 解禁用户。 */
export function enableUser(id: number | string): Promise<unknown> {
  return postJson(`${api.admin.enable(id)}`, {})
}

/** 重置口令（联动强制改密 + 强制下线）。 */
export function resetPassword(id: number | string): Promise<unknown> {
  return postJson(`${api.admin.resetPassword(id)}`, {})
}

/** 绑定角色。 */
export function bindRoles(
  id: number | string,
  roleIds: number[],
): Promise<unknown> {
  return postJson(`${api.admin.roles(id)}`, { roleIds })
}

/** scope 字典列表。 */
export function fetchScopes(): Promise<AdminScope[]> {
  return getJson<AdminScope[]>(api.admin.scope)
}

/**
 * 新增 scope 模板（**高危**：需二次确认）。
 *
 * @param template 模板
 * @param description 描述
 * @param confirmText 二次确认输入（须与 template 逐字相同）
 */
export async function createScope(
  template: string,
  description: string,
  confirmText: string,
): Promise<AdminScope> {
  if (!confirmHighRisk(template, confirmText)) {
    throw new Error('高危变更须二次确认：原样输入模板后再提交')
  }
  return postJson<AdminScope>(api.admin.scope, {
    template,
    description,
    confirm: true,
  })
}

/** 角色列表。 */
export function fetchRoles(): Promise<AdminRole[]> {
  return getJson<AdminRole[]>(api.admin.role)
}

/** 绑定角色 scope。 */
export function bindRoleScopes(
  id: number | string,
  scopeIds: number[],
): Promise<unknown> {
  return postJson(`${api.admin.roleScopes(id)}`, { scopeIds })
}

/** 客户端列表。 */
export function fetchClients(): Promise<AdminClient[]> {
  // 后端 /admin/client/page 返回**列表**（非分页对象）
  return getJson<AdminClient[]>(api.admin.clientPage)
}

/** 审计检索。 */
export function fetchAudit(params: {
  adminUid?: number
  highRisk?: boolean
  page?: number
  size?: number
}): Promise<Page<AuditEntry>> {
  const query = new URLSearchParams()
  if (params.adminUid !== undefined) query.set('adminUid', String(params.adminUid))
  if (params.highRisk !== undefined) query.set('highRisk', String(params.highRisk))
  query.set('page', String(params.page ?? 1))
  query.set('size', String(params.size ?? 20))
  return getJson<Page<AuditEntry>>(`${api.admin.audit}?${query.toString()}`)
}

/** 修改自身口令（首登强制改密同走此口）。 */
export function changePassword(
  oldPassword: string,
  newPassword: string,
): Promise<unknown> {
  return postJson(api.admin.passwordChange, { oldPassword, newPassword })
}

/**
 * 探测会话事实（页面据此分流）。
 *
 * 以一次轻量管理调用反推：401 → 未登录（引导门户）；40302 → 首登强制改密；
 * 成功 → 会话就绪。**不依赖 Cookie 读取**（AS 会话 Cookie 是 HttpOnly）。
 */
export async function probeSession(): Promise<SessionFacts> {
  // 令牌带首登强制改密标记 → 主动跳改密页（不等管理写操作被 40302 拒绝才发现）
  if (parseMustChangePwd(clientDeps.getAccessToken())) {
    return { authenticated: true, mustChangePassword: true }
  }
  try {
    await fetchUsers()
    return { authenticated: true, mustChangePassword: false }
  } catch (error) {
    if (error instanceof BizError && error.code === BIZ_PASSWORD_CHANGE_REQUIRED) {
      return { authenticated: true, mustChangePassword: true }
    }
    if (error instanceof BizError && error.code === BIZ_FORBIDDEN) {
      // 令牌有效但无管理 scope——已登录（页面据业务码提示权限不足），不是未登录
      return { authenticated: true, mustChangePassword: false }
    }
    return { authenticated: false, mustChangePassword: false }
  }
}

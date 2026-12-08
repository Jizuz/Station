/**
 * 管理台表格的列定义与单元格格式化（**纯逻辑**，便于单测）。
 *
 * 表格此前直接渲染 `JSON.stringify(row)`——既不可读也无法对齐；
 * 现按页签声明列，并把布尔/状态/高危/时间统一成稳定文案。
 */

/** 管理台页签。 */
export type Tab = 'users' | 'roles' | 'scopes' | 'clients' | 'audit'

/** 单元格呈现方式。 */
export type ColumnKind =
  | 'text'
  | 'num'
  | 'bool'
  | 'status'
  | 'risk'
  | 'flag'
  | 'time'

/** 列定义。 */
export interface Column {
  /** 数据字段名。 */
  key: string
  /** 表头文案。 */
  label: string
  /** 呈现方式（默认文本）。 */
  kind?: ColumnKind
}

/** 各页签的列定义。 */
export const COLUMNS: Record<Tab, Column[]> = {
  users: [
    { key: 'id', label: 'ID', kind: 'num' },
    { key: 'mobile', label: '手机号' },
    { key: 'name', label: '姓名' },
    { key: 'disabled', label: '状态', kind: 'status' },
    { key: 'must_change_pwd', label: '口令', kind: 'flag' },
    { key: 'gmt_create', label: '创建时间', kind: 'time' },
  ],
  roles: [
    { key: 'id', label: 'ID', kind: 'num' },
    { key: 'code', label: '角色标识' },
    { key: 'name', label: '名称' },
    { key: 'description', label: '说明' },
    { key: 'builtin', label: '内置', kind: 'bool' },
  ],
  scopes: [
    { key: 'id', label: 'ID', kind: 'num' },
    { key: 'template', label: '模板' },
    { key: 'description', label: '描述' },
    { key: 'high_risk', label: '风险', kind: 'risk' },
    { key: 'enabled', label: '启用', kind: 'bool' },
    { key: 'gmt_create', label: '创建时间', kind: 'time' },
  ],
  clients: [
    { key: 'id', label: 'ID', kind: 'num' },
    { key: 'client_id', label: '客户端标识' },
    { key: 'client_name', label: '名称' },
    { key: 'redirect_uris', label: '回调白名单' },
    { key: 'enabled', label: '启用', kind: 'bool' },
  ],
  audit: [
    { key: 'id', label: 'ID', kind: 'num' },
    { key: 'action', label: '动作' },
    { key: 'target_type', label: '对象类型' },
    { key: 'target_id', label: '对象标识' },
    { key: 'admin_uid', label: '操作者', kind: 'num' },
    { key: 'high_risk', label: '风险', kind: 'risk' },
    { key: 'gmt_create', label: '时间', kind: 'time' },
  ],
}

/**
 * 行数据类型（管理面返回的对象）。
 *
 * 用 `object` 而非索引签名——领域类型（`AdminUser` / `AuditEntry` …）没有索引签名，
 * 强转会丢类型；取值统一走 {@link pick}。
 */
export type Row = object

/**
 * 取行内字段值（无索引签名时的安全读取）。
 *
 * @param row 行数据
 * @param key 字段名
 * @returns 字段值；不存在则为 {@code undefined}
 */
function pick(row: Row, key: string): unknown {
  return (row as Record<string, unknown>)[key]
}

/**
 * 格式化单元格取值。
 *
 * @param row 行数据
 * @param column 列定义
 * @returns 展示文案（未知字段降级为空串）
 */
export function formatCell(row: Row, column: Column): string {
  const raw = pick(row ?? {}, column.key)
  if (raw === null || raw === undefined || raw === '') {
    return ''
  }
  switch (column.kind) {
    case 'num':
      return String(raw)
    case 'bool':
      return Number(raw) === 1 ? '是' : '否'
    case 'status':
      return Number(raw) === 1 ? '停用' : '启用'
    case 'risk':
      return Number(raw) === 1 ? '高危' : '常规'
    case 'flag':
      return Number(raw) === 1 ? '需改密' : '正常'
    case 'time':
      return String(raw).replace('T', ' ')
    default:
      return String(raw)
  }
}

/**
 * 该单元格是否以徽标（badge）呈现。
 *
 * @param column 列定义
 * @returns 需要徽标时为 {@code true}
 */
export function isBadge(column: Column): boolean {
  return column.kind === 'status' || column.kind === 'risk' || column.kind === 'flag'
}

/**
 * 徽标色调（语义色）。
 *
 * @param column 列定义
 * @param row 行数据
 * @returns 色调名（good / warn / bad / muted）
 */
export function badgeTone(column: Column, row: Row): 'good' | 'warn' | 'bad' | 'muted' {
  const raw = Number(pick(row ?? {}, column.key))
  switch (column.kind) {
    case 'status':
      return raw === 1 ? 'bad' : 'good'
    case 'risk':
      return raw === 1 ? 'warn' : 'muted'
    case 'flag':
      return raw === 1 ? 'warn' : 'muted'
    default:
      return 'muted'
  }
}

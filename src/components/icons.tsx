/**
 * 侧边菜单图标（内联 SVG，stroke=currentColor，跟随主题色）。
 *
 * 不引第三方图标库——侧栏只有几个图标，内联 SVG 更轻且不增依赖。
 */

/** 图标通用属性。 */
export interface IconProps {
  size?: number
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
})

/** 用户。 */
export function UserIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M20 21v-1.8a4.2 4.2 0 0 0-4.2-4.2H8.2A4.2 4.2 0 0 0 4 19.2V21" />
      <circle cx="12" cy="7.5" r="3.8" />
    </svg>
  )
}

/** 角色（盾牌）。 */
export function ShieldIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M12 21.5s7.5-3.6 7.5-9.4V5.6L12 2.8 4.5 5.6v6.5c0 5.8 7.5 9.4 7.5 9.4Z" />
    </svg>
  )
}

/** scope 字典（钥匙）。 */
export function KeyIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <circle cx="7.8" cy="15.4" r="4.3" />
      <path d="m10.9 12.4 8.3-8.3" />
      <path d="m16.4 6.9 2.6 2.6M13.9 9.4l2.6 2.6" />
    </svg>
  )
}

/** 客户端（终端）。 */
export function MonitorIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <rect x="2.5" y="4" width="19" height="13" rx="2" />
      <path d="M8.5 21h7M12 17v4" />
    </svg>
  )
}

/** 审计（清单）。 */
export function ClipboardIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M9 3.5h6a1 1 0 0 1 1 1V6H8V4.5a1 1 0 0 1 1-1Z" />
      <path d="M16 5.5h2a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2h2" />
      <path d="M9 12h6M9 15.5h4" />
    </svg>
  )
}

/** 登出。 */
export function LogoutIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <path d="M9.5 21H5.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 16.5 4.5-4.5L16 7.5" />
      <path d="M20.5 12H9.5" />
    </svg>
  )
}

/** 侧栏折叠/展开。 */
export function PanelIcon({ size = 20 }: IconProps) {
  return (
    <svg {...base(size)}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9.5 4v16" />
    </svg>
  )
}

/**
 * 登录门户的**回跳续签**（纯逻辑，不依赖 React / DOM，便于单测）。
 *
 * <p><b>为什么需要这一层</b>：统一登录门户外置到 Station 后，从 Chatte 等客户端
 * 发起的授权请求会被 302 到本页面（{@code ?return=<原授权请求地址>}）。
 * 本页面登录成功后必须**回到那个授权请求**，AS 才会给发起方签发授权码——
 * 否则发起方永远拿不到令牌，表现为「门户登录成功了，但业务端仍是未登录」。
 *
 * <p><b>安全边界</b>：{@code return} 是**开放重定向面**——只允许跳回网关 origin，
 * 其余一律忽略（否则就成了钓鱼跳板：{@code ?return=https://evil.example}）。
 * 路径也一并限定在 {@code /oauth/**}：授权请求只可能落在这类协议端点上。
 */

/** 允许回跳的路径前缀（AS 协议端点）。 */
const ALLOWED_PATH_PREFIX = '/oauth/'

/**
 * 从查询串里取出**可用的**回跳地址。
 *
 * @param search        查询串（如 {@code ?return=...}，可带前导 ?）
 * @param allowedOrigin 允许的 origin（网关 origin）
 * @return 可安全跳转的绝对地址；无 / 不合法时返回 null
 */
export function extractReturnUrl(
  search: string,
  allowedOrigin: string,
): string | null {
  const raw = new URLSearchParams(search).get('return')
  if (!raw) {
    return null
  }
  let allowed: URL
  let candidate: URL
  try {
    allowed = new URL(allowedOrigin)
    // 相对地址按网关 origin 解析（AS 给的通常是绝对地址）
    candidate = new URL(raw, allowed)
  } catch {
    return null
  }
  if (candidate.origin !== allowed.origin) {
    return null
  }
  if (!candidate.pathname.startsWith(ALLOWED_PATH_PREFIX)) {
    return null
  }
  return candidate.toString()
}

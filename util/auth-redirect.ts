/** Only allow local storefront destinations; never return into an auth loop. */
export function safeReturnTo(value?: string, baseUrl = 'http://localhost:3000'): string {
  if (!value || /[\\\u0000-\u0020]/.test(value)) return '/'
  try {
    const base = new URL(baseUrl)
    const target = new URL(value, base)
    if (target.origin !== base.origin) return '/'
    const decoded = decodeURIComponent(target.pathname)
    if (decoded.startsWith('//') || decoded.includes('\\') ||
      /^\/(?:api\/auth|signin)(?:\/|$)/i.test(decoded)) return '/'
    return target.pathname + target.search + target.hash
  } catch { return '/' }
}

/** Only paths on this site are allowed, so a link cannot send people elsewhere after login. */
export function safeRedirect(path: string | null) {
  return path && /^\/(?![/\\])/.test(path) && !/[\t\r\n]/.test(path) ? path : null
}

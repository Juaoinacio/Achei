// Helper de segurança SEC-07 / RES-01 para higienizar redirecionamentos e prevenir Open Redirect
export function sanitizeRedirect(url: string | null | undefined): string {
  if (!url) return '/';
  const trimmed = url.trim();
  if (!trimmed.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(trimmed)) {
    return '/';
  }
  try {
    const base = 'https://achei.local';
    const parsed = new URL(trimmed, base);
    if (parsed.origin !== base) return '/';
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (normalized === '/login' || normalized.startsWith('/login?') || normalized.startsWith('/login/')) return '/';
    if (normalized === '/perfio' || normalized.startsWith('/perfio?') || normalized.startsWith('/perfio/')) {
      return normalized.replace(/^\/perfio/, '/perfil');
    }
    return normalized;
  } catch {
    return '/';
  }
}

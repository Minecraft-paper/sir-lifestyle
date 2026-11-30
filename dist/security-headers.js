// One policy for generated Pages headers, Functions, and local preview.
export function securityHeaders(supabaseUrl) {
  const database = new URL(supabaseUrl);
  if (database.protocol !== 'https:' || database.username || database.password) throw new Error('Invalid database origin.');
  const origin = database.origin;
  const websocket = origin.replace('https:', 'wss:');
  return {
    'Content-Security-Policy': [
      "default-src 'self'", "script-src 'self'", "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'", "font-src 'self'",
      `img-src 'self' data: blob: ${origin} https://lh3.googleusercontent.com`,
      `connect-src 'self' ${origin} ${websocket}`,
      "frame-src 'none'", "frame-ancestors 'none'", "object-src 'none'",
      "base-uri 'self'", "form-action 'self'",
    ].join('; '),
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Strict-Transport-Security': 'max-age=31536000',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  };
}

// 128-bit prefix of the existing random report token. No new database field.
// URL-safe base64, canonical encoding; compatible with server and browser.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function shortReportCode(token: string): string | null {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  let bits = 0, n = 0, out = '';
  for (let i = 0; i < 32; i += 2) {
    n = (n << 8) | parseInt(token.slice(i, i + 2), 16); bits += 8;
    while (bits >= 6) { bits -= 6; out += alphabet[(n >>> bits) & 63]; }
    n &= (1 << bits) - 1;
  }
  if (bits) out += alphabet[(n << (6 - bits)) & 63];
  return out;
}
export function reportPrefix(code: string): string | null {
  if (!/^[A-Za-z0-9_-]{21}[AQgw]$/.test(code)) return null;
  let bits = 0, n = 0, out = '';
  for (const char of code) {
    n = (n << 6) | alphabet.indexOf(char); bits += 6;
    if (bits >= 8) { bits -= 8; out += ((n >>> bits) & 255).toString(16).padStart(2, '0'); }
    n &= (1 << bits) - 1;
  }
  return out.length === 32 && n === 0 ? out : null;
}
export function reportSharePath(token: string): string {
  const code = shortReportCode(token);
  return code ? '/d/' + code : '/diagnostico/' + token;
}

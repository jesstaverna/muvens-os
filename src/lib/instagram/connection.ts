import 'server-only';

const accounts = [
  { brand: 'Muvens Agência', username: 'muvens_ag', id: '17841461877688828', key: 'INSTAGRAM_MUVENS_ACCESS_TOKEN' },
  { brand: 'Guria do Design', username: 'guria.dodesign', id: '17841448834596397', key: 'INSTAGRAM_GURIA_ACCESS_TOKEN' },
] as const;

type Profile = { id: string; username: string; followers_count?: number; media_count?: number };
type AccountResult = { brand: string; username: string; status: 'missing' | 'error' | 'connected'; profile?: Profile; host?: string; detail?: string };

function count(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

/** Server-only, read-only probe; never returns token or upstream error text. */
async function probe(account: typeof accounts[number]): Promise<AccountResult> {
  const base = { brand: account.brand, username: account.username };
  const token = process.env[account.key]?.trim();
  if (!token) return { ...base, status: 'missing', detail: 'Token ausente neste ambiente.' };
  const version = process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0';
  if (!/^v\d+\.\d+$/.test(version)) return { ...base, status: 'error', detail: 'Versão da API inválida.' };
  // Unified login is new; verify which official Meta host accepts the generated test token.
  const hosts = ['graph.facebook.com', 'graph.instagram.com'] as const;
  let detail = 'Não foi possível consultar a Meta.';
  for (const host of hosts) {
    const url = new URL('https://' + host + '/' + version + '/' + account.id);
    url.searchParams.set('fields', 'id,username,followers_count,media_count');
    try {
      const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(7000) });
      const data = await res.json();
      if (!res.ok || data?.error) {
        const code = data?.error?.code;
        detail = 'Meta: HTTP ' + res.status + (Number.isInteger(code) ? ' / código ' + code : '');
        if (res.status === 429 || res.status >= 500 || code === 4 || code === 17 || code === 613) break;
        continue;
      }
      if (String(data?.id) !== account.id || typeof data?.username !== 'string' || data.username.toLowerCase() !== account.username) {
        return { ...base, status: 'error', detail: 'Identidade retornada não corresponde à conta esperada.' };
      }
      return { ...base, status: 'connected', host, profile: { id: account.id, username: data.username, followers_count: count(data.followers_count), media_count: count(data.media_count) } };
    } catch {
      detail = 'Falha de rede ou resposta inválida da Meta.';
    }
  }
  return { ...base, status: 'error', detail };
}
export async function checkInstagramAccounts() {
  return Promise.all(accounts.map(probe));
}

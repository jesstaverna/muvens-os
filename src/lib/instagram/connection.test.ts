import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { checkInstagramAccounts } from './connection';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe('Instagram connection probe', () => {
  it('does not query Meta without a token', async () => {
    vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN', '');
    vi.stubEnv('INSTAGRAM_GURIA_ACCESS_TOKEN', '');
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect((await checkInstagramAccounts()).map(a => a.status)).toEqual(['missing', 'missing']);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('checks identity, sanitizes response and never puts credentials in URLs', async () => {
    vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN', 'test-secret');
    vi.stubEnv('INSTAGRAM_GURIA_ACCESS_TOKEN', '');
    vi.stubEnv('INSTAGRAM_GRAPH_VERSION', 'v27.0');
    const fetcher = vi.fn(async (_url: URL, _options: RequestInit) => new Response(JSON.stringify({ id: '17841461877688828', username: 'muvens_ag', followers_count: 123, media_count: 10, access_token: 'test-secret' }), { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    const [a] = await checkInstagramAccounts();
    expect(a.status).toBe('connected');
    expect(a.profile?.followers_count).toBe(123);
    expect(JSON.stringify(a)).not.toContain('test-secret');
    expect(String(fetcher.mock.calls[0][0])).not.toContain('test-secret');
    expect(fetcher.mock.calls[0][1].redirect).toBe('error');
  });
  it('rejects a mismatched account even when HTTP succeeds', async () => {
    vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN', 'test-secret');
    vi.stubEnv('INSTAGRAM_GURIA_ACCESS_TOKEN', '');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: '17841448834596397', username: 'guria.dodesign' }), { status: 200 })));
    expect((await checkInstagramAccounts())[0].status).toBe('error');
  });
});

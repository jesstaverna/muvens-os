import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { checkInstagramAccounts, checkInstagramBrand, getRecentPosts, getInstagramInsights, instagramThumbnail, checkPublishingQuota } from './connection';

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

describe('Brand-scoped media', () => {
  it('queries only the selected brand and excludes credentials from returned media', async () => {
    vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN', 'muvens-secret');
    vi.stubEnv('INSTAGRAM_GURIA_ACCESS_TOKEN', 'guria-secret');
    vi.stubEnv('INSTAGRAM_GRAPH_VERSION', 'v27.0');
    const fetcher = vi.fn(async (url: URL, options: RequestInit) => {
      expect((options.headers as Record<string, string>).Authorization).toBe('Bearer guria-secret');
      expect(url.pathname).toContain('17841448834596397');
      return new Response(JSON.stringify(url.pathname.endsWith('/media') ?
        { data: [{ id: 'post1', timestamp: '2026-11-20T12:00:00Z', media_type: 'IMAGE', permalink: 'https://www.instagram.com/p/example/', caption: 'Test', like_count: 8, comments_count: 0, access_token: 'guria-secret' }], paging: { next: 'https://graph.facebook.com/?access_token=guria-secret' } } :
        { id: '17841448834596397', username: 'guria.dodesign', followers_count: 10 }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetcher);
    const result = await getRecentPosts('guria');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.posts[0]?.likes).toBe(8);
    expect(result.posts[0]?.comments).toBe(0);
    expect(JSON.stringify(result)).not.toContain('guria-secret');
  });
  it('does not query media when the selected account cannot be validated', async () => {
    vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN', '');
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect((await checkInstagramBrand('muvens')).status).toBe('missing');
    expect((await getRecentPosts('muvens')).error).toBeDefined();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('Instagram insights', () => {
  it('keeps real zero distinct from unavailable and requests only the selected brand', async () => {
    vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN', 'muvens-secret');
    vi.stubEnv('INSTAGRAM_GURIA_ACCESS_TOKEN', 'guria-secret');
    const fetcher = vi.fn(async (url: URL, options: RequestInit) => {
      expect(url.pathname).toContain('17841461877688828');
      expect((options.headers as Record<string, string>).Authorization).toBe('Bearer muvens-secret');
      if(!url.pathname.endsWith('/insights'))return new Response(JSON.stringify({id:'17841461877688828',username:'muvens_ag'}),{status:200});
      expect(url.searchParams.get('metric_type')).toBe('total_value');
      const metric = url.searchParams.get('metric');
      return new Response(JSON.stringify(metric === 'reach' ? {data:[{name:metric,total_value:{value:0}}]} : {error:{message:'unavailable'}}), {status:metric === 'reach' ? 200 : 403});
    });
    vi.stubGlobal('fetch', fetcher);
    const result = await getInstagramInsights('muvens');
    expect(result.reach).toBe(0);
    expect(result.interactions).toBeUndefined();
    expect(result.unavailable).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});

describe('Instagram media previews', () => {
  it('accepts only HTTPS Meta CDN links without access tokens', () => {
    expect(instagramThumbnail('https://scontent.cdninstagram.com/p.jpg')).toBe('https://scontent.cdninstagram.com/p.jpg');
    expect(instagramThumbnail('https://scontent.fbcdn.net/p.jpg')).toBeDefined();
    expect(instagramThumbnail('https://cdninstagram.com.evil.test/p.jpg')).toBeUndefined();
    expect(instagramThumbnail('http://cdninstagram.com/p.jpg')).toBeUndefined();
    expect(instagramThumbnail('https://cdninstagram.com/p.jpg?access_token=secret')).toBeUndefined();
  });
});

describe('Publishing quota preflight',()=>{
 it('uses only GET and selected account token; preserves zero quota usage',async()=>{
  vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN','muvens-secret');
  vi.stubEnv('INSTAGRAM_GURIA_ACCESS_TOKEN','guria-secret');
  const fetcher=vi.fn(async(url:URL,options:RequestInit)=>{
   expect(url.pathname).toContain('17841461877688828');
   expect((options.headers as Record<string,string>).Authorization).toBe('Bearer muvens-secret');
   expect(options.method??'GET').toBe('GET');
   return new Response(JSON.stringify(url.pathname.endsWith('/content_publishing_limit')?{data:[{quota_usage:0,config:{quota_total:100,quota_duration:86400}}]}:{id:'17841461877688828',username:'muvens_ag'}),{status:200});
  });
  vi.stubGlobal('fetch',fetcher);
  expect(await checkPublishingQuota('muvens')).toEqual({available:true,used:0,limit:100,duration:86400});
 });
 it('does not claim publishing availability without a valid quota',async()=>{
  vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN','');
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  expect((await checkPublishingQuota('muvens')).available).toBe(false);
  expect(fetcher).not.toHaveBeenCalled();
 });
});

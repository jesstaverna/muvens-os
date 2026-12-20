import 'server-only';
import { analyticsWindow,parseFollowerMovement,type AnalyticsDays,type FollowerMovement } from './analytics-period';

const accounts = [
  { slug: 'muvens', brand: 'Muvens Agência', username: 'muvens_ag', id: '17841461877688828', key: 'INSTAGRAM_MUVENS_ACCESS_TOKEN' },
  { slug: 'guria', brand: 'Guria do Design', username: 'guria.dodesign', id: '17841448834596397', key: 'INSTAGRAM_GURIA_ACCESS_TOKEN' },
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

export type InstagramBrand = typeof accounts[number]['slug'];

export async function checkInstagramBrand(slug: InstagramBrand) {
  return probe(accounts.find(a => a.slug === slug)!);
}

export function instagramThumbnail(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.searchParams.has('access_token')) return undefined;
    if (!['cdninstagram.com','fbcdn.net'].some(domain => u.hostname === domain || u.hostname.endsWith('.' + domain))) return undefined;
    return u.href;
  } catch { return undefined; }
}
export type RecentPost = { id: string; caption?: string; timestamp: string; type: string; productType?: string; thumbnail?: string; url?: string; likes?: number; comments?: number };
export async function getRecentPosts(slug: InstagramBrand): Promise<{ posts: RecentPost[]; error?: string }> {
  const account = accounts.find(a => a.slug === slug);
  if (!account) return { posts: [], error: 'Marca inválida.' };
  const status = await probe(account);
  if (status.status !== 'connected' || !status.host) return { posts: [], error: status.detail ?? 'Conexão indisponível.' };
  const version = process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0';
  const url = new URL('https://' + status.host + '/' + version + '/' + account.id + '/media');
  const baseFields = 'id,caption,media_type,permalink,timestamp,like_count,comments_count';
  url.searchParams.set('fields', baseFields + ',media_url,thumbnail_url,media_product_type');
  url.searchParams.set('limit', '12');
  try {
    const options = () => ({ headers: { Authorization: 'Bearer ' + process.env[account.key]!.trim() }, cache: 'no-store' as const, redirect: 'error' as const, signal: AbortSignal.timeout(7000) });
    let res = await fetch(url, options());
    let body = await res.json();
    if (res.status === 400 && body?.error) {
      url.searchParams.set('fields', baseFields);
      res = await fetch(url, options()); body = await res.json();
    }
    if (!res.ok || body?.error || !Array.isArray(body?.data)) {
      return { posts: [], error: 'Não foi possível consultar as publicações. Verifique as permissões da Meta.' };
    }
    const posts: RecentPost[] = [];
    for (const item of body.data.slice(0, 12)) {
      if (typeof item?.id !== 'string' || typeof item?.timestamp !== 'string' || !Number.isFinite(Date.parse(item.timestamp))) continue;
      let link: string | undefined;
      try {
        const u = new URL(item.permalink);
        if (u.protocol === 'https:' && ['www.instagram.com', 'instagram.com'].includes(u.hostname) && !u.username && !u.password) link = u.href;
      } catch { /* ignore invalid external links */ }
      posts.push({ id: item.id, caption: typeof item.caption === 'string' ? item.caption.slice(0, 400) : undefined, timestamp: item.timestamp, type: typeof item.media_type === 'string' ? item.media_type : 'Desconhecido', productType: typeof item.media_product_type === 'string' ? item.media_product_type : undefined, thumbnail: instagramThumbnail(item.media_type === 'VIDEO' ? item.thumbnail_url : item.media_url), url: link, likes: count(item.like_count), comments: count(item.comments_count) });
    }
    return { posts };
  } catch {
    return { posts: [], error: 'A consulta de publicações está indisponível.' };
  }
}

export type InstagramInsights = { reach?: number; interactions?: number; since: string; until: string; unavailable: boolean };
export async function getInstagramInsights(slug: InstagramBrand,days:AnalyticsDays=28,offset=0,validated?:AccountResult): Promise<InstagramInsights> {
  const {start,end,since,until}=analyticsWindow(days,offset);
  const result: InstagramInsights = {since,until,unavailable:true};
  const account = accounts.find(a => a.slug === slug);
  const token = account && process.env[account.key]?.trim();
  const version = process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0';
  if (!account || !token || !/^v\d+\.\d+$/.test(version)) return result;
  const status=validated??await probe(account);
  if(status.status!=='connected'||status.profile?.id!==account.id||(status.host!=='graph.facebook.com'&&status.host!=='graph.instagram.com'))return result;
  const host=status.host;
  async function metric(name: 'reach' | 'total_interactions') {
    const url = new URL('https://' + host + '/' + version + '/' + account!.id + '/insights');
    url.searchParams.set('metric', name);
    url.searchParams.set('period', 'day');
    url.searchParams.set('metric_type', 'total_value');
    url.searchParams.set('since', String(start.getTime() / 1000));
    url.searchParams.set('until', String(end.getTime() / 1000));
    try {
      const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(7000) });
      const body = await res.json();
      if (!res.ok || body?.error || !Array.isArray(body?.data)) return undefined;
      return count(body.data.find((m: { name?: string }) => m?.name === name)?.total_value?.value);
    } catch { return undefined; }
  }
  const [reach, interactions] = await Promise.all([metric('reach'), metric('total_interactions')]);
  return { ...result, reach, interactions, unavailable: reach === undefined || interactions === undefined };
}

export type PublishingPreflight = { available: boolean; used?: number; limit?: number; duration?: number; detail?: string };
/** Read-only: confirms whether Meta returns publishing quota, not permission to publish. */
export async function checkPublishingQuota(slug: InstagramBrand): Promise<PublishingPreflight> {
  const account = accounts.find(a => a.slug === slug);
  if (!account) return { available: false, detail: 'Marca inválida.' };
  const status = await probe(account);
  if (status.status !== 'connected' || !status.host) return { available: false, detail: status.detail ?? 'Conexão indisponível.' };
  const url = new URL('https://' + status.host + '/' + (process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0') + '/' + account.id + '/content_publishing_limit');
  url.searchParams.set('fields','quota_usage,config');
  try {
    const res = await fetch(url,{method:'GET',headers:{Authorization:'Bearer '+process.env[account.key]!.trim()},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(7000)});
    const body = await res.json();
    if (!res.ok || body?.error) return {available:false,detail:'Meta: HTTP '+res.status+(Number.isInteger(body?.error?.code)?' / código '+body.error.code:'')};
    const row = Array.isArray(body?.data) ? body.data[0] : undefined;
    const used=count(row?.quota_usage),limit=count(row?.config?.quota_total),duration=count(row?.config?.quota_duration);
    if(used===undefined||limit===undefined||limit===0) return {available:false,detail:'A Meta não retornou a cota de publicação.'};
    return {available:true,used,limit,duration};
  } catch {return {available:false,detail:'Consulta da cota indisponível.'};}
}

/** Account-level follower movements, read only and separate from reach/interactions. */
export async function getFollowerMovement(slug: InstagramBrand, days: AnalyticsDays=28, offset=0, validated?: AccountResult): Promise<FollowerMovement> {
  const account=accounts.find(a=>a.slug===slug);
  const token=account&&process.env[account.key]?.trim();
  const version=process.env.INSTAGRAM_GRAPH_VERSION||'v27.0';
  if(!account||!token||!/^v\d+\.\d+$/.test(version))return {};
  const status=validated??await probe(account);
  if(status.status!=='connected'||status.profile?.id!==account.id||(status.host!=='graph.facebook.com'&&status.host!=='graph.instagram.com'))return {};
  const {start,end}=analyticsWindow(days,offset);
  const url=new URL('https://'+status.host+'/'+version+'/'+account.id+'/insights');
  url.searchParams.set('metric','follows_and_unfollows');
  url.searchParams.set('period','day');
  url.searchParams.set('metric_type','total_value');
  url.searchParams.set('breakdown','follow_type');
  url.searchParams.set('since',String(start.getTime()/1000));
  url.searchParams.set('until',String(end.getTime()/1000-1));
  try{
    const res=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(7000)});
    if(!res.ok)return {};
    return parseFollowerMovement(await res.json());
  }catch{return {};}
}

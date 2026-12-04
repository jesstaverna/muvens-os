import { createHmac, timingSafeEqual } from 'node:crypto';

/** Integração Meta Lead Ads (formulário instantâneo) → CRM. Só funções puras e chamadas Graph; nada aqui roda no navegador. */
export const META_GMN_SERVICE = 'Google Meu Negócio';
export const META_GMN_TAG = 'META ADS – GOOGLE MEU NEGÓCIO';
export const META_GMN_CHANNEL = 'Formulário instantâneo';
export const MUVENS_GMN_FORM_ID = '2164390577617620'; // formulário confirmado na Central de Leads da Muvens
export const META_GMN_FORM_NAME = 'MUVENS | Diagnóstico Google Meu Negócio | V01';
/** V01 e revisões (V01.1…): a Meta não permite editar um formulário em uso, então mudanças criam uma cópia com sufixo. */
const META_GMN_FORM_NAME_RE = /^MUVENS \| Diagnóstico Google Meu Negócio \| V\d+(\.\d+)?$/;
export const META_GMN_WHATSAPP_OPENING = 'Olá! Acabei de solicitar o diagnóstico gratuito da minha empresa no Google e gostaria de saber como melhorar minha presença digital.';

export interface LeadgenChange { leadgenId: string; pageId: string | null; formId: string | null; createdTime: number | null }
export interface GraphLead {
  id?: string; created_time?: string; ad_id?: string; ad_name?: string; adset_id?: string; adset_name?: string;
  campaign_id?: string; campaign_name?: string; form_id?: string; platform?: string; is_organic?: boolean;
  field_data?: { name?: string; values?: unknown[] }[];
}

/** Valida o cabeçalho X-Hub-Signature-256 (HMAC-SHA256 do corpo bruto com o segredo do app). */
export function validSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  const expected = 'sha256=' + createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');
  const a = Buffer.from(header), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const idOf = (v: unknown) => (typeof v === 'string' || typeof v === 'number') && /^\d{1,32}$/.test(String(v)) ? String(v) : null;

/** Extrai os eventos "leadgen" do corpo do webhook da Meta (page → entry[].changes[]). */
export function leadgenChanges(body: unknown): LeadgenChange[] {
  if (!body || typeof body !== 'object') return [];
  const out: LeadgenChange[] = [];
  for (const entry of Array.isArray((body as { entry?: unknown }).entry) ? (body as { entry: Record<string, unknown>[] }).entry : []) {
    for (const ch of Array.isArray(entry?.changes) ? (entry.changes as Record<string, unknown>[]) : []) {
      if (ch?.field !== 'leadgen' || !ch.value || typeof ch.value !== 'object') continue;
      const v = ch.value as Record<string, unknown>;
      const leadgenId = idOf(v.leadgen_id);
      if (!leadgenId) continue;
      out.push({ leadgenId, pageId: idOf(v.page_id) ?? idOf(entry.id), formId: idOf(v.form_id), createdTime: typeof v.created_time === 'number' ? v.created_time : null });
    }
  }
  return out;
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Meta devolve opções de múltipla escolha como "sim,_mas_recebo_poucos_contatos": volta a texto legível. */
export function readableAnswer(v: string): string {
  const t = v.trim();
  if (!t) return '';
  if (/\s/.test(t) || !t.includes('_')) return t;
  const s = t.replace(/_/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Mapeia o lead da Graph API para o formato aceito por intakeLead (campos próprios, sem repetir field_data nas observações). */
export function metaLeadToRaw(lead: GraphLead, extra: { formName?: string | null } = {}): Record<string, unknown> | null {
  const id = idOf(lead.id);
  if (!id) return null;
  const f: Record<string, string> = {};
  for (const item of lead.field_data ?? []) {
    const v = Array.isArray(item.values) ? item.values.map(String).join(', ') : '';
    if (item.name && v.trim()) f[slug(item.name)] = v.trim();
  }
  const pick = (re: RegExp) => { const k = Object.keys(f).find((x) => re.test(x)); return k ? f[k] : undefined; };
  const profileAnswer = pick(/perfil|google/);
  const created = lead.created_time && !Number.isNaN(Date.parse(lead.created_time)) ? new Date(lead.created_time).toISOString() : null;
  const platform = (lead.platform ?? '').toLowerCase();
  return {
    nome: f['full name'] ?? f['nome completo'] ?? f.nome ?? [f['first name'], f['last name']].filter(Boolean).join(' '),
    email: f.email ?? f['e mail'],
    telefone: f['phone number'] ?? f['telefone whatsapp'] ?? f.telefone ?? f.whatsapp ?? pick(/telefone|whatsapp|phone|celular/),
    empresa: f['company name'] ?? f['nome da empresa'] ?? f.empresa ?? pick(/empresa/),
    cidade_uf: f['cidade e estado'] ?? f['city and state'] ?? f['cidade uf'] ?? ([f.cidade??f.city,f.estado??f.state].filter(Boolean).join('/') || pick(/cidade|estado|city|state/)),
    segmento: pick(/segmento/),
    situacao_perfil: profileAnswer ? readableAnswer(profileAnswer) : undefined,
    servico: META_GMN_SERVICE,
    source: 'Meta Ads',
    campaign_name: lead.campaign_name, ad_name: lead.ad_name,
    capture_origin: 'meta_gmn',
    meta_lead_id: id, meta_form_id: idOf(lead.form_id), meta_form_name: extra.formName ?? undefined,
    meta_campaign_id: idOf(lead.campaign_id), meta_campaign_name: lead.campaign_name,
    meta_adset_id: idOf(lead.adset_id), meta_adset_name: lead.adset_name,
    meta_ad_id: idOf(lead.ad_id), meta_ad_name: lead.ad_name,
    meta_platform: platform === 'ig' || platform === 'instagram' ? 'Instagram' : platform === 'fb' || platform === 'facebook' ? 'Facebook' : lead.platform,
    meta_created_time: created ?? undefined,
  };
}

/** Número para wa.me: só dígitos; 10-11 dígitos (DDD + número) ganham o 55 do Brasil. */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const d = (phone ?? '').replace(/\D/g, '');
  if (d.length < 10) return null;
  return d.length <= 11 ? '55' + d : d;
}

/** Mensagem de abordagem comercial (usada só quando o lead não inicia a conversa). Nunca é enviada automaticamente. */
export function approachMessage(name: string | null | undefined, company: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0] || 'tudo bem';
  const who = (company ?? '').trim() || 'sua empresa';
  return `Olá, ${first}! Tudo bem? Aqui é da MUVENS Agência. Recebemos sua solicitação de diagnóstico gratuito da presença da ${who} no Google. Gostaríamos de entender um pouco mais sobre o seu negócio para identificar as melhores oportunidades. Podemos conversar por aqui?`;
}

export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const n = whatsappNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

export function graphVersion() {
  const v = process.env.META_ADS_GRAPH_VERSION || process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0';
  return /^v\d+\.\d+$/.test(v) ? v : 'v27.0';
}

async function graph(path: string, token: string, fields: string): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number }> {
  const url = new URL(`https://graph.facebook.com/${graphVersion()}/${path}`);
  url.searchParams.set('fields', fields);
  try {
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) });
    const data = await res.json().catch(() => null);
    return res.ok && data && !data.error ? { ok: true, data } : { ok: false, status: res.status };
  } catch { return { ok: false, status: 0 }; }
}

export async function fetchGraphLead(leadgenId: string, token: string) {
  if (!idOf(leadgenId)) return { ok: false as const, status: 400 };
  const r = await graph(leadgenId, token, 'id,created_time,ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,form_id,platform,is_organic,field_data');
  return r.ok ? { ok: true as const, lead: r.data as GraphLead } : r;
}

export async function fetchFormName(formId: string, token: string): Promise<string | null> {
  if (!idOf(formId)) return null;
  const r = await graph(formId, token, 'name');
  return r.ok && typeof r.data.name === 'string' ? r.data.name : null;
}

/** Formulários aceitos: lista META_GMN_FORM_IDS (IDs separados por vírgula) ou, na falta dela, o nome oficial do formulário. */
export function formInScope(formId: string | null, formName: string | null, allowlist = process.env.META_GMN_FORM_IDS ?? ''): boolean {
  const ids = allowlist.split(',').map((s) => s.trim()).filter(Boolean);
  if (ids.length) return !!formId && ids.includes(formId);
  return formId===MUVENS_GMN_FORM_ID || (!!formName && META_GMN_FORM_NAME_RE.test(formName.trim()));
}

/** Lista somente IDs autorizados do formulário próprio da Muvens, sem expor o token. */
export function syncFormIds(){const configured=(process.env.META_GMN_FORM_IDS??'').split(',').map(s=>s.trim()).filter(s=>!!idOf(s));return [...new Set(configured.length?configured:[MUVENS_GMN_FORM_ID])].slice(0,8);}
export async function listFormLeadIds(formId:string,token:string){
 if(!idOf(formId))return {ok:false as const,status:400};
 const ids=new Set<string>();let cursor:string|undefined;let incomplete=false;
 for(let page=0;page<3;page++){
  const url=new URL('https://graph.facebook.com/'+graphVersion()+'/'+formId+'/leads');
  url.searchParams.set('fields','id');url.searchParams.set('limit','100');if(cursor)url.searchParams.set('after',cursor);
  try{
   const res=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   const body=await res.json().catch(()=>null) as {data?:{id?:string}[];paging?:{next?:string;cursors?:{after?:string}};error?:unknown}|null;
   if(!res.ok||!body||body.error||!Array.isArray(body.data))return {ok:false as const,status:res.status};
   for(const item of body.data){const id=idOf(item.id);if(id)ids.add(id);}
   if(!body.paging?.next){incomplete=false;break;}cursor=body.paging.cursors?.after;incomplete=true;if(!cursor)break;
  }catch{return {ok:false as const,status:0};}
 }
 return {ok:true as const,ids:[...ids],incomplete};
}

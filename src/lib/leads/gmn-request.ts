/** Dedicated GMN landing form contract; never infer advertising consent from query strings. */
export const GMN_FORM = 'LP Google Meu Negócio';
export const GMN_SERVICE = 'Google Meu Negócio';
export const GMN_CAMPAIGN_KEYS = ['utm_id','campaign_id','adgroup_id','adset_id','ad_id','matchtype','device','network','placement'] as const;
export const GMN_CLICK_KEYS = ['gclid','gbraid','wbraid','fbclid'] as const;
const UTMS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'] as const;
const SEGMENTS = ['Contabilidade','Advocacia','Clínicas e consultórios','Serviços locais','Comércio local','Outro'];
const PROFILE_STATUS = ['Tenho um perfil','Não tenho um perfil','Não sei'];
const clean = (v: unknown, max = 200) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const safeUrl = (v: unknown, originOnly = false) => {
  const s = clean(v, 500);
  if (!s) return '';
  try {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    return originOnly ? u.origin : u.origin + u.pathname;
  } catch { return ''; }
};
// Preserve only explicit public profile identifiers in Google Maps links.
function safeProfileUrl(raw: string) {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    const result = new URL(u.origin + u.pathname);
    if (/(^|\.)google\.(com|com\.br)$/i.test(u.hostname)) {
      for (const key of ['cid','ludocid','place_id','query_place_id','ftid']) {
        const value = u.searchParams.get(key);
        if (value && /^[A-Za-z0-9_:.\-]{1,160}$/.test(value)) result.searchParams.set(key, value);
      }
    }
    return result.toString().slice(0,500);
  } catch { return ''; }
}
export function isGmnRequest(b: Record<string, unknown>) {
  return b.form_name === GMN_FORM || b.origem === GMN_FORM;
}
export function parseGmnRequest(b: Record<string, unknown>, origin: string):
  {ok: false; error: string} | {ok: true; fields: Record<string, string | boolean | null>} {
  if (b.form_name !== GMN_FORM) return {ok:false,error:'Formulário GMN inválido.'};
  const empresa = clean(b.empresa,120), segmento = clean(b.segmento,100), cidade = clean(b.cidade_uf,120);
  const situacao = clean(b.situacao_perfil,100);
  if (empresa.length < 2 || cidade.length < 2 || !SEGMENTS.includes(segmento) || !PROFILE_STATUS.includes(situacao)) {
    return {ok:false,error:'Confira empresa, segmento, cidade e situação do perfil.'};
  }
  const site = clean(b.site,200);
  const profile = site ? safeProfileUrl(site) : '';
  if (site && !profile) return {ok:false,error:'Informe um link válido do perfil.'};
  const advertising = b.consent_advertising === true;
  const a: Record<string,string> = {};
  for (const key of [...UTMS,...GMN_CAMPAIGN_KEYS]) a[key] = clean(b[key]);
  for (const key of GMN_CLICK_KEYS) a[key] = advertising ? clean(b[key]) : '';
  const ref = safeUrl(b.referrer_url,true);
  let host = '';
  try { host = new URL(ref).hostname.toLowerCase(); } catch { /* no referrer */ }
  const source = a.utm_source.toLowerCase(), medium = a.utm_medium.toLowerCase();
  const paid = /^(cpc|ppc|paid|paid[_-]?(search|social)|ads?|display|cpm|sem)$/.test(medium);
  let channel = 'Outros';
  if (a.gclid || a.gbraid || a.wbraid || ((source === 'google' || source === 'google_ads' || source === 'adwords') && paid)) channel = 'Google Ads';
  else if (paid && /^(facebook|instagram|meta|fb|ig)$/.test(source)) channel = 'Meta Ads';
  else if ((source === 'google' && medium === 'organic') || (!source && /(^|\.)google\.[a-z.]+$/.test(host))) channel = 'Google Orgânico';
  else if (/social/.test(medium) || a.fbclid || (!source && /(^|\.)(facebook|instagram|linkedin|tiktok|youtube|whatsapp)\.(com|me)$/.test(host))) channel = 'Social Orgânico';
  else if (!source && !medium && !ref) channel = 'Tráfego Direto';
  const fields: Record<string,string|boolean|null> = {
    empresa, servico: GMN_SERVICE, source: channel, campaign_name: a.utm_campaign || null, ad_name: a.utm_content || null,
    capture_origin: 'gmn', origem_formulario: GMN_FORM, segmento, cidade_uf: cidade, situacao_perfil: situacao,
    objetivo: clean(b.objetivo,500), gmn_profile_url: profile, oferta: 'Diagnóstico gratuito',
    utm_source: a.utm_source, utm_medium: a.utm_medium, utm_term: a.utm_term, fbclid: a.fbclid,
    pagina: origin + '/google-meu-negocio', gmn_referrer_url: ref, gmn_consent_advertising: advertising,
  };
  // Prefix identifiers to survive normalizeLead (which intentionally drops external ad IDs).
  for (const key of GMN_CAMPAIGN_KEYS) fields['gmn_' + key] = a[key];
  for (const key of ['gclid','gbraid','wbraid'] as const) fields['gmn_' + key] = a[key];
  return {ok:true,fields};
}

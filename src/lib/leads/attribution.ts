import type { InboundLead } from './normalize';
import { GMN_FORM, GMN_CAMPAIGN_KEYS } from './gmn-request';

import { QUOTE_FORM, QUOTE_CAMPAIGN_KEYS } from './quote-request';

const clean = (value: unknown, limit = 500): string | null => typeof value === 'string' ? value.trim().slice(0, limit) || null : null;
const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'] as const;
const MUVENS_BRAND_ID = '7f12f038-a259-4287-b549-5e5e8c7f6ee9';

export function publicAttribution(body: Record<string, unknown>, origin: string, kind: 'sites' | 'diagnostic') {
  let url: URL | null = null;
  if (typeof body.page_url === 'string' && body.page_url.trim()) {
    try {
      const candidate = new URL(body.page_url, origin);
      if (candidate.origin === origin && /^https?:$/.test(candidate.protocol)) url = candidate;
    } catch { /* invalid URL */ }
  }
  const data = Object.fromEntries(keys.map(key => [key, clean(body[key]) ?? clean(url?.searchParams.get(key))])) as Record<typeof keys[number], string | null>;
  // Only the explicitly named sites form receives the accounting LP tag.
  const form_origin = kind === 'sites' ? (body.form_name === 'LP Sites' ? 'sites' : 'other') : 'diagnostico';
  // Store the page without arbitrary query strings or fragments (tracking values have their own fields).
  return { ...data, form_origin, landing_page_url: url ? url.origin + url.pathname : null };
}

/** First-touch fields, set on insertion only; duplicates retain the original acquisition. */
export function persistedAttribution(l: InboundLead) {
  const origin = l.extra.capture_origin;
  if (origin === 'other' && l.extra.origem_formulario === QUOTE_FORM) {
    const advertising = l.extra.quote_consent_advertising === 'true';
    const campaign = Object.fromEntries(QUOTE_CAMPAIGN_KEYS.map(k => [k, clean(l.extra['quote_' + k], 200)]));
    const at = new Date().toISOString();
    return {
      ...campaign, campaign_id: campaign.campaign_id ?? campaign.utm_id,
      form_origin: 'other', form_name: QUOTE_FORM, acquisition_brand_id: MUVENS_BRAND_ID,
      utm_source: clean(l.extra.utm_source,200), utm_medium: clean(l.extra.utm_medium,200),
      utm_campaign: clean(l.campaign,200), utm_content: clean(l.ad,200), utm_term: clean(l.extra.utm_term,200),
      fbclid: advertising ? clean(l.extra.quote_fbclid,200) : null,
      gclid: advertising ? clean(l.extra.quote_gclid,200) : null,
      gbraid: advertising ? clean(l.extra.quote_gbraid,200) : null,
      wbraid: advertising ? clean(l.extra.quote_wbraid,200) : null,
      consent_advertising: advertising, landing_page_url: clean(l.extra.pagina), referrer_url: clean(l.extra.quote_referrer_url),
      acquired_at: at, conversion_at: at,
    };
  }
  if (origin === 'gmn') {
    const advertising = l.extra.gmn_consent_advertising === 'true';
    const at = new Date().toISOString();
    const campaign = Object.fromEntries(GMN_CAMPAIGN_KEYS.map(k => [k, clean(l.extra['gmn_' + k], 200)]));
    return {
      ...campaign, campaign_id: campaign.campaign_id ?? campaign.utm_id,
      form_origin: 'gmn', form_name: GMN_FORM, acquisition_brand_id: MUVENS_BRAND_ID,
      utm_source: clean(l.extra.utm_source, 200), utm_medium: clean(l.extra.utm_medium, 200),
      utm_campaign: clean(l.campaign, 200), utm_content: clean(l.ad, 200), utm_term: clean(l.extra.utm_term, 200),
      fbclid: advertising ? clean(l.extra.fbclid, 200) : null,
      gclid: advertising ? clean(l.extra.gmn_gclid, 200) : null,
      gbraid: advertising ? clean(l.extra.gmn_gbraid, 200) : null,
      wbraid: advertising ? clean(l.extra.gmn_wbraid, 200) : null,
      consent_advertising: advertising, landing_page_url: clean(l.extra.pagina),
      referrer_url: clean(l.extra.gmn_referrer_url), acquired_at: at, conversion_at: at,
      segment: clean(l.extra.segmento, 100), cidade_uf: clean(l.extra.cidade_uf, 120),
      situacao_perfil: clean(l.extra.situacao_perfil, 100), objetivo: clean(l.extra.objetivo),
      gmn_profile_url: clean(l.extra.gmn_profile_url),
    };
  }
  if (origin === 'meta_gmn') {
    const at = clean(l.extra.meta_created_time, 40) ?? new Date().toISOString();
    return {
      form_origin: 'meta_gmn', form_name: clean(l.extra.meta_form_name, 200), acquisition_brand_id: MUVENS_BRAND_ID,
      capture_channel: 'Formulário instantâneo', meta_lead_id: clean(l.extra.meta_lead_id, 64), meta_form_id: clean(l.extra.meta_form_id, 64),
      campaign_id: clean(l.extra.meta_campaign_id, 64), meta_campaign_name: clean(l.campaign, 200),
      adset_id: clean(l.extra.meta_adset_id, 64), meta_adset_name: clean(l.extra.meta_adset_name, 200),
      ad_id: clean(l.extra.meta_ad_id, 64), meta_ad_name: clean(l.ad, 200), meta_platform: clean(l.extra.meta_platform, 40), placement: clean(l.extra.meta_platform, 40),
      utm_source: 'meta', utm_medium: 'instant_form', utm_campaign: clean(l.campaign, 200), utm_content: clean(l.ad, 200),
      acquired_at: at, conversion_at: at,
      segment: clean(l.extra.segmento, 100), cidade_uf: clean(l.extra.cidade_uf, 120), situacao_perfil: clean(l.extra.situacao_perfil, 120),
    };
  }
  if (origin !== 'sites' && origin !== 'diagnostico' && origin !== 'other') return {};
  return { form_origin: origin, acquisition_brand_id: MUVENS_BRAND_ID,
    utm_source: clean(l.extra.utm_source), utm_medium: clean(l.extra.utm_medium), utm_campaign: clean(l.campaign),
    utm_content: clean(l.ad), utm_term: clean(l.extra.utm_term), fbclid: clean(l.extra.fbclid),
    landing_page_url: clean(l.extra.pagina), acquired_at: new Date().toISOString() };
}

const creatives: Record<string, string> = {
  e01_indicacoes: 'E01 — Além das indicações',
  e02_modernizacao: 'E02 — Modernização digital',
  e03_oferta_direta: 'E03 — Sites para contabilidades',
};
export function creativeLabel(content?: string | null): string | null {
  const value = clean(content);
  if (!value) return null;
  const key = value.toLowerCase();
  return Object.prototype.hasOwnProperty.call(creatives, key) ? creatives[key] : /^v01(?:$|[_ |\-])/.test(key) ? 'V01 — Autoridade digital' : value;
}

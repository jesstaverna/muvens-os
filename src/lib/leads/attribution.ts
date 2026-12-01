import type { InboundLead } from './normalize';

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

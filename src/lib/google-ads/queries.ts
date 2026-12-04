/** Consultas GAQL (somente leitura). Datas validadas antes de interpolar. */
const D = (s: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Data inválida'); return s; };
const between = (a: string, b: string) => `segments.date BETWEEN '${D(a)}' AND '${D(b)}'`;
const M = 'metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, metrics.conversions_value, metrics.all_conversions';
export const Q = {
  customer: 'SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.manager, customer.status FROM customer LIMIT 1',
  managerChildren: 'SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, customer_client.time_zone, customer_client.manager, customer_client.status, customer_client.level FROM customer_client WHERE customer_client.level <= 1',
  campaigns: "SELECT campaign.id, campaign.name, campaign.status, campaign.serving_status, campaign.advertising_channel_type, campaign.bidding_strategy_type, campaign.primary_status, campaign.primary_status_reasons, campaign_budget.amount_micros FROM campaign WHERE campaign.status != 'REMOVED'",
  adGroups: "SELECT ad_group.id, ad_group.name, ad_group.status, campaign.id FROM ad_group WHERE ad_group.status != 'REMOVED'",
  ads: "SELECT ad_group_ad.ad.id, ad_group_ad.ad.type, ad_group_ad.status, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions, ad_group.id, campaign.id FROM ad_group_ad WHERE ad_group_ad.status != 'REMOVED'",
  keywords: "SELECT ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, ad_group_criterion.negative, ad_group_criterion.quality_info.quality_score, ad_group.id, campaign.id FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.status != 'REMOVED'",
  accountDaily: (a: string, b: string) => `SELECT segments.date, ${M} FROM customer WHERE ${between(a, b)}`,
  campaignDaily: (a: string, b: string) => `SELECT campaign.id, segments.date, ${M}, metrics.search_budget_lost_impression_share FROM campaign WHERE ${between(a, b)}`,
  adGroupDaily: (a: string, b: string) => `SELECT ad_group.id, campaign.id, segments.date, ${M} FROM ad_group WHERE ${between(a, b)}`,
  adDaily: (a: string, b: string) => `SELECT ad_group_ad.ad.id, ad_group.id, segments.date, ${M} FROM ad_group_ad WHERE ${between(a, b)}`,
  keywordDaily: (a: string, b: string) => `SELECT ad_group_criterion.criterion_id, ad_group.id, segments.date, ${M} FROM keyword_view WHERE ${between(a, b)}`,
  conversionsByAction: (a: string, b: string) => `SELECT campaign.id, segments.date, segments.conversion_action_name, metrics.conversions, metrics.conversions_value FROM campaign WHERE ${between(a, b)}`,
  searchTerms: (a: string, b: string) => `SELECT campaign.id, ad_group.id, search_term_view.search_term, segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE ${between(a, b)}`,
} as const;

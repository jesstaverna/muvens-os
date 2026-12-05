import { sourceFromUtm } from './public-form';
export const QUOTE_FORM = 'LP Criação de Sites';
export const QUOTE_SERVICE = 'Desenvolvimento de sites';
const modalities = ['Site novo','Reformulação de site','Landing page'];
const budgets = ['Até R$ 3.500','R$ 3.500 a R$ 6.000','R$ 6.000 a R$ 10.000','Acima de R$ 10.000','Ainda não sei'];
const campaignKeys = ['utm_id','campaign_id','adgroup_id','adset_id','ad_id','matchtype','device','network','placement'] as const;
export const QUOTE_CAMPAIGN_KEYS = campaignKeys;
const clean = (v: unknown, max = 200) => typeof v === 'string' ? v.trim().slice(0,max) : '';
export function isQuoteRequest(b: Record<string,unknown>) {
  return b.form_name === QUOTE_FORM || b.origem === QUOTE_FORM;
}
export function parseQuoteRequest(b: Record<string,unknown>, origin: string):
  {ok:false;error:string} | {ok:true;fields:Record<string,string|boolean|null>} {
  if (b.form_name !== QUOTE_FORM) return {ok:false,error:'Formulário inválido.'};
  const nome=clean(b.nome,100), empresa=clean(b.empresa,120), email=clean(b.email,255), telefone=clean(b.telefone,20);
  const validEmail=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const validPhone=/^[\d\s()+-]{10,20}$/.test(telefone) && /^(?:55)?[1-9][0-9][0-9]{8,9}$/.test(telefone.replace(/\D/g,''));
  if(nome.length<2 || empresa.length<2 || (!validEmail && !validPhone) || (email && !validEmail) || (telefone && !validPhone)) return {ok:false,error:'Informe nome, empresa e um contato válido.'};
  const modalidade=clean(b.modalidade), orcamento=clean(b.orcamento);
  if(!modalities.includes(modalidade)||!budgets.includes(orcamento)) return {ok:false,error:'Confira a necessidade e o orçamento.'};
  let site:string|null=null;
  const raw=clean(b.site);
  if(raw) { try {const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(!/^https?:$/.test(u.protocol)||!u.hostname.includes('.')||u.username||u.password)throw new Error();site=u.origin+u.pathname;}catch{return {ok:false,error:'Informe um site válido.'};} }
  const status=clean(b.situacao_site);
  if(status && !["Já tenho site","Ainda não tenho site"].includes(status)) return {ok:false,error:"Confira a situação do site."};
  if(status==="Já tenho site"&&!site) return {ok:false,error:"Informe o endereço do site atual."};
  if(status==="Ainda não tenho site") site=null;
  const advertising=b.consent_advertising===true;
  let url:URL|null=null;
  try { const candidate=new URL(String(b.page_url??""),origin); if(candidate.origin===origin&&candidate.pathname.replace(/\/$/,"")==="/criacao-de-sites")url=candidate; }catch{/* invalid */}
  const a:Record<string,string>={};
  for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term',...campaignKeys]) a[k]=clean(b[k])||clean(url?.searchParams.get(k));
  for(const k of ['gclid','gbraid','wbraid','fbclid']) a[k]=advertising?(clean(b[k])||clean(url?.searchParams.get(k))):'';
  const fields:Record<string,string|boolean|null>={
    nome,empresa,email:email||null,telefone:telefone||null,site,servico:modalidade==="Landing page"?"Landing page":QUOTE_SERVICE,
    situacao_site:site?"Já tenho site":status||"Não informado",
    modalidade,orcamento,oferta:'Orçamento de site',origem_formulario:QUOTE_FORM,capture_origin:'other',
    source:a.gclid||a.gbraid||a.wbraid?'Google Ads':sourceFromUtm(a.utm_source,a.utm_medium),
    quote_referrer_url:(()=>{try{const u=new URL(clean(b.referrer_url,500));return /^https?:$/.test(u.protocol)?u.origin:'';}catch{return '';}})(),
    campaign_name:a.utm_campaign||null,ad_name:a.utm_content||null,
    utm_source:a.utm_source,utm_medium:a.utm_medium,utm_term:a.utm_term,
    pagina:origin+'/criacao-de-sites',quote_consent_advertising:advertising,
    triagem_sugerida:orcamento==='Até R$ 3.500'||orcamento==='Ainda não sei'?'A qualificar':'Prioritário',
  };
  for(const k of [...campaignKeys,'gclid','gbraid','wbraid','fbclid']) fields['quote_'+k]=a[k];
  return {ok:true,fields};
}

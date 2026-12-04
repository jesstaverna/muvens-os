export const NICHES = [
  {name:'Contabilidade',terms:['site para contabilidade','marketing contábil','google meu negócio para contabilidade'],offer:'Site institucional + SEO local + Perfil da Empresa'},
  {name:'Advocacia',terms:['site para advogados','marketing jurídico','seo para advogados'],offer:'Site e SEO informativo conforme normas profissionais'},
  {name:'Odontologia',terms:['site para dentistas','marketing odontológico','google meu negócio para dentistas'],offer:'Perfil da Empresa + landing page + Google Ads'},
  {name:'Estética',terms:['site para clínica de estética','marketing para clínicas de estética','tráfego pago para estética'],offer:'Perfil da Empresa + landing page'},
  {name:'Engenharia e construção',terms:['site para construtora','marketing para engenharia','site para empresa de engenharia'],offer:'Site institucional + portfólio + captação'},
  {name:'Indústria B2B',terms:['criação de sites industriais','marketing industrial','agência marketing b2b'],offer:'Site corporativo + catálogo + SEO'},
  {name:'Imobiliárias',terms:['site para imobiliária','marketing imobiliário','tráfego pago imobiliário'],offer:'Site + landing pages + captação'},
  {name:'Comércio e serviços locais',terms:['gestão google meu negócio','otimização google meu negócio','agência seo local'],offer:'Diagnóstico e otimização do Perfil da Empresa'},
  {name:'Geral',terms:['criação de site empresarial','criação de site institucional','criação de landing page','consultoria seo','gestão google meu negócio'],offer:'Diagnóstico digital + solução sob medida'},
] as const;
export const REGIONS=['Brasil','Paraná','Curitiba/PR','Região Metropolitana de Curitiba/PR','Londrina/PR','Maringá/PR','Cascavel/PR','Ponta Grossa/PR','Santa Catarina','Joinville/SC','Florianópolis/SC','Rio Grande do Sul','Porto Alegre/RS','São Paulo','São Paulo/SP','Campinas/SP','Minas Gerais','Belo Horizonte/MG','Outra região'] as const;
export type Prospect={category:string|null;score:number|null;status:string|null;city:string|null};
export function summarizeProspects(rows:Prospect[]){
  const map=new Map<string,{category:string;city:string;total:number;analyzed:number;qualified:number;converted:number}>();
  for(const r of rows){
    const category=r.category?.trim()||'Sem categoria',city=r.city?.trim()||'Sem cidade de campanha';
    const key=JSON.stringify([category.toLocaleLowerCase('pt-BR'),city.toLocaleLowerCase('pt-BR')]);
    const item=map.get(key)||{category,city,total:0,analyzed:0,qualified:0,converted:0};
    item.total++;
    if(typeof r.score==='number'&&Number.isFinite(r.score)){item.analyzed++;if(r.score>60)item.qualified++;}
    if(r.status==='convertido')item.converted++;
    map.set(key,item);
  }
  return [...map.values()].sort((a,b)=>b.qualified-a.qualified||b.total-a.total||a.category.localeCompare(b.category,'pt-BR'));
}
export type Keyword={term:string;volume:number|null;competition:string;bidLow:number|null;bidHigh:number|null};
export function parseKeywordRows(input:string){
  const rows:Keyword[]=[];let errors=0;const invalidLines:number[]=[];const seen=new Set<string>();
  function number(v:string|undefined):number|null{
    const s=(v||'').trim().replace(/^R\$\s*/,'').replace(/^"|"$/g,'');
    if(!s||s==='-'||s==='—')return null;
    const normalized=s.includes(',')?s.replace(/\./g,'').replace(',','.'):s;
    if(!/^\d+(\.\d+)?$/.test(normalized))return NaN;
    const n=Number(normalized);return Number.isFinite(n)&&n>=0?n:NaN;
  }
  for(const [index,line] of input.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
    if(!line.trim())continue;
    const [raw,v,c,low,high,...extra]=line.split(line.includes('\t')?'\t':';').map(s=>s.trim());
    const term=raw?.replace(/^"|"$/g,'');
    if(term?.toLowerCase()==='palavra-chave'||term?.toLowerCase()==='keyword')continue;
    const volume=number(v),bidLow=number(low),bidHigh=number(high);
    if(!term||extra.length||v===undefined||[volume,bidLow,bidHigh].some(n=>n!==null&&!Number.isFinite(n))||(volume!==null&&!Number.isInteger(volume))||(bidLow!==null&&bidHigh!==null&&bidLow>bidHigh)){errors++;invalidLines.push(index+1);continue;}
    const key=term.toLocaleLowerCase('pt-BR');if(seen.has(key)){errors++;invalidLines.push(index+1);continue;}seen.add(key);
    rows.push({term,volume,competition:c||'—',bidLow,bidHigh});
  }
  return {rows,errors,invalidLines};
}

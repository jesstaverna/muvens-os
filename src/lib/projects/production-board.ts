// Fluxo interno separado dos status e categorias contratuais existentes.
export const PRODUCTION_COLUMNS=[
 ['solicitada','Solicitação do cliente'],['analise','Análise de solicitação'],
 ['aguardando_cliente','Aguardando cliente'],['a_fazer','A fazer'],
 ['pc','PC — Produção de conteúdo'],['design','Design'],['web','Web'],['trafego','Tráfego pago'],
 ['outra_producao','Outras produções'],['produzido','Revisão interna'],
 ['enviado','Aprovação do cliente'],['ajustes','Ajustes'],['aprovado','Aprovado'],['entregue','Entregue']
] as const;
export type Column=typeof PRODUCTION_COLUMNS[number][0];
export type ProductionStage='analise'|'pc'|'design'|'web'|'trafego'|'outra_producao';
type Task={status:string;origin:string;area?:string|null;category?:string|null;productionStage?:string|null};
const functions=['pc','design','web','trafego','outra_producao'] as const;
export function isFunction(value:string):value is Exclude<ProductionStage,'analise'>{return (functions as readonly string[]).includes(value);}
export function productionFunction(t:Task):Exclude<ProductionStage,'analise'>{
 if(t.productionStage&&isFunction(t.productionStage))return t.productionStage;
 if(t.category==='site'||t.category==='landing_page')return 'web';
 if(t.category==='trafego_pago')return 'trafego';
 if(t.category==='branding_identidade'||t.area==='diagramacao')return 'design';
 if(t.category==='social_media'||t.area==='social_media')return 'pc';
 return 'outra_producao';
}
export function columnFor(t:Task):Column{
 if(t.status==='solicitada')return t.origin!=='cliente'?'a_fazer':t.productionStage==='analise'?'analise':'solicitada';
 if(t.status==='em_andamento')return productionFunction(t);
 return PRODUCTION_COLUMNS.some(([key])=>key===t.status)?t.status as Column:'a_fazer';
}
export function columnMove(t:Task,target:string):{status:string;production_stage?:ProductionStage|null}|null{
 if(!PRODUCTION_COLUMNS.some(([key])=>key===target)||t.status==='cancelada')return null;
 if(target==='solicitada'||target==='analise'){
  if(t.origin!=='cliente')return null;
  return {status:'solicitada',production_stage:target==='analise'?'analise':null};
 }
 if(isFunction(target))return {status:'em_andamento',production_stage:target};
 // Sem atalhos que inventem aprovação. A proteção do banco permanece ativa.
 if(target==='enviado'&&!['produzido','ajustes','enviado'].includes(t.status))return null;
 if(['aprovado','ajustes'].includes(target)&&t.status!=='enviado'&&t.status!==target)return null;
 if(target==='entregue'&&t.status!=='aprovado'&&t.status!=='entregue')return null;
 return {status:target};
}
export const columnLabel=(key:string)=>PRODUCTION_COLUMNS.find(([k])=>k===key)?.[1]??key;

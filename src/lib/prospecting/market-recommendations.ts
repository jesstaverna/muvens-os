export type RecommendationRow={score:number|null;status:string;source:string;recommended_service:string|null;prospect_campaigns:{niche?:string|null;city?:string|null}|{niche?:string|null;city?:string|null}[]|null};
export function groupRecommendations(rows:RecommendationRow[]){
 const groups=new Map<string,{niche:string;city:string;service:string;count:number;total:number}>();
 for(const r of rows){
  if(r.source==='inbound'||!['analisado','aprovado'].includes(r.status)||typeof r.score!=='number'||!Number.isFinite(r.score)||r.score<=60)continue;
  const campaign=Array.isArray(r.prospect_campaigns)?r.prospect_campaigns[0]:r.prospect_campaigns;
  const niche=campaign?.niche?.trim(),city=campaign?.city?.trim(),service=r.recommended_service;
  if(!niche||!city||!service)continue;
  const k=JSON.stringify([niche.toLowerCase(),city.toLowerCase(),service]);
  const g=groups.get(k)??{niche,city,service,count:0,total:0};
  g.count++;g.total+=r.score;groups.set(k,g);
 }
 return [...groups.values()].map(({total,...g})=>({...g,average:Math.round(total/g.count)})).sort((a,b)=>b.count-a.count||b.average-a.average||a.niche.localeCompare(b.niche,'pt-BR'));
}

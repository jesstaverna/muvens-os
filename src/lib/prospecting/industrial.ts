export const INDUSTRIAL_PREFIX = 'Radar Industrial · ';
export const INDUSTRIAL_SEGMENTS = ['Fabricantes de máquinas e equipamentos','Fabricantes de autopeças','Metalúrgicas industriais'] as const;
export const INDUSTRIAL_CITIES = ['Curitiba, PR','São José dos Pinhais, PR','Colombo, PR','Araucária, PR','Pinhais, PR','Campo Largo, PR','Ponta Grossa, PR','Cascavel, PR','Londrina, PR','Maringá, PR'] as const;
export const INDUSTRIAL_LIMIT = 10;
export const INDUSTRIAL_WEEKLY_GOAL = INDUSTRIAL_LIMIT * INDUSTRIAL_SEGMENTS.length;
export function isIndustrialCampaign(name: unknown): boolean { return typeof name === 'string' && name.startsWith(INDUSTRIAL_PREFIX); }
export function industrialCampaigns(city: string) {
 if (!(INDUSTRIAL_CITIES as readonly string[]).includes(city)) throw new Error('Cidade inválida');
 return INDUSTRIAL_SEGMENTS.map(niche=>({name: INDUSTRIAL_PREFIX+niche+' ('+city+')',niche,city,max_results:INDUSTRIAL_LIMIT,auto_weekly:false}));
}
export type Evidence = 'yes'|'no'|'unknown';
export type IndustrialEvidence = { b2b:Evidence; independent:Evidence; size:Evidence; instagram:Evidence; followers:Evidence; visual:Evidence; bio:Evidence; landing:Evidence; ads:Evidence; decisionMaker:Evidence; contact:Evidence };
export function industrialQualification(e:IndustrialEvidence) {
 const keys=['b2b','independent','size','instagram','followers','visual','bio','landing','ads'] as const;
 const status=keys.some(k=>e[k]==='no')?'fora do perfil':keys.every(k=>e[k]==='yes')?'qualificado':'pendente';
 const score=(e.b2b==='yes'&&e.independent==='yes'&&e.size==='yes'?2:0)+(e.visual==='yes'?2:0)+(e.bio==='yes'?1:0)+(e.landing==='yes'?1:0)+(e.ads==='yes'?2:0)+(e.decisionMaker==='yes'?1:0)+(e.contact==='yes'?1:0);
 return {status,score};
}
const clean = (s:string)=>s.replace(/\s+/g,' ').trim();
export function industrialDrafts(name:string, fact:string, observation:string) {
 const company=clean(name).slice(0,80), detail=clean(fact).slice(0,110), finding=clean(observation).slice(0,180);
 if (!company||!detail||!finding) return [];
 return [
  {label:'LinkedIn · conexão',text:`Olá! Conheci a ${company} e vi ${detail}. Gostaria de acompanhar o trabalho de vocês por aqui. Podemos nos conectar?`},
  {label:'LinkedIn · após aceite',text:`Obrigado pela conexão! Vi ${detail} na ${company}.\nSou da Muvens e posso preparar um diagnóstico gratuito de uma página sobre a presença digital da empresa.\nPosso compartilhar com você?`},
  {label:'WhatsApp ou e-mail · primeiro contato',text:`Olá! Aqui é da Muvens. Ao conhecer a ${company}, observei: ${finding}.\nPosso preparar um diagnóstico gratuito de uma página com sugestões de melhoria.\nFaz sentido enviar para vocês?`},
  {label:'D+3 · se não houver resposta',text:`Olá! Retomando meu contato sobre o diagnóstico gratuito da ${company}. Posso enviar as sugestões para avaliação?`},
  {label:'D+7 · se não houver resposta',text:`Olá! Estou encerrando meu contato por aqui. Caso faça sentido receber o diagnóstico da ${company}, fico à disposição. Obrigado!`}
 ];
}

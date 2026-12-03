import {z} from 'zod';
import {industrialQualification,industrialDrafts,type IndustrialEvidence} from './industrial';
export const INDUSTRIAL_CRITERIA=[
 ['b2b','Fabricante B2B do segmento e região'],['independent','Não é multinacional / grande empresa'],['size','20–300 funcionários'],['instagram','Instagram público identificado'],['followers','2 mil–30 mil seguidores'],['visual','Inconsistência visual confirmada'],['bio','Bio sem CTA comercial'],['landing','Ausência de página de captura confirmada'],['ads','Ausência de anúncios ativos confirmada na Meta'],['decisionMaker','Decisor identificado'],['contact','Canal comercial disponível']
] as const;
const url=z.string().trim().max(1000).refine(s=>{if(!s)return true;try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.hostname.includes('.');}catch{return false;}},'URL pública HTTP(S) inválida');
const item=z.object({value:z.enum(['yes','no','unknown']),source:url,note:z.string().trim().max(500)}).superRefine((v,c)=>{if(v.value!=='unknown'&&(!v.source||v.note.length<5))c.addIssue({code:'custom',message:'Critérios confirmados ou excluídos exigem fonte e evidência (mínimo 5 caracteres).'});});
const criteria=z.object({b2b:item,independent:item,size:item,instagram:item,followers:item,visual:item,bio:item,landing:item,ads:item,decisionMaker:item,contact:item});
const social=(domain:string)=>url.refine(s=>{if(!s)return true;try{const h=new URL(s).hostname.toLowerCase();return h===domain||h.endsWith('.'+domain);}catch{return false;}},'Use o endereço público da rede indicada');
const decision=z.object({name:z.string().trim().max(120),role:z.string().trim().max(120),linkedin:social('linkedin.com')}).superRefine((v,c)=>{if([v.name,v.role,v.linkedin].some(Boolean)&&![v.name,v.role,v.linkedin].every(Boolean))c.addIssue({code:'custom',message:'Decisor: preencha nome, cargo e LinkedIn público ou deixe os três vazios.'});});
const shape=z.object({criteria,employees:z.string().trim().max(80),followers:z.string().trim().regex(/^\d*$/).max(10),instagram:social('instagram.com'),linkedin:social('linkedin.com'),deciders:z.array(decision).length(2),fact:z.string().trim().max(110),observation:z.string().trim().max(180),factSource:url,observationSource:url,updatedAt:z.string().datetime({offset:true})});
export const industrialReviewSchema=shape.superRefine((v,c)=>{
 const fail=(message:string)=>c.addIssue({code:'custom',message});
 if(v.criteria.size.value==='yes'&&!v.employees)fail('Informe o porte publicado.');
 if(v.criteria.instagram.value==='yes'&&!v.instagram)fail('Informe o Instagram público.');
 if(v.criteria.followers.value==='yes'&&(!v.followers||Number(v.followers)<2000||Number(v.followers)>30000))fail('Confirme um número entre 2.000 e 30.000 seguidores.');
 if(v.criteria.decisionMaker.value==='yes'&&!v.deciders.some(d=>d.name&&d.role&&d.linkedin))fail('Identifique pelo menos um decisor com LinkedIn público.');
 if(v.deciders[0].linkedin&&v.deciders[0].linkedin===v.deciders[1].linkedin)fail('Os decisores devem ser diferentes.');
 if((v.fact&&!v.factSource)||(v.observation&&!v.observationSource))fail('Informe a fonte de cada afirmação usada na abordagem.');
});
export type IndustrialReviewData=z.infer<typeof industrialReviewSchema>;
export function emptyIndustrialReview():IndustrialReviewData{return {criteria:Object.fromEntries(INDUSTRIAL_CRITERIA.map(([k])=>[k,{value:'unknown',source:'',note:''}])) as IndustrialReviewData['criteria'],employees:'',followers:'',instagram:'',linkedin:'',deciders:[{name:'',role:'',linkedin:''},{name:'',role:'',linkedin:''}],fact:'',observation:'',factSource:'',observationSource:'',updatedAt:new Date(0).toISOString()};}
export function readIndustrialReview(raw:unknown):IndustrialReviewData|null{const record=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};const p=industrialReviewSchema.safeParse(record.industrial);return p.success?p.data:null;}
export function readIndustrialForm(fd:FormData,now=new Date()){
 const get=(name:string)=>String(fd.get(name)??'');
 return industrialReviewSchema.safeParse({criteria:Object.fromEntries(INDUSTRIAL_CRITERIA.map(([k])=>[k,{value:get(k+'_value'),source:get(k+'_source'),note:get(k+'_note')} ])),employees:get('employees'),followers:get('followers'),instagram:get('instagram'),linkedin:get('linkedin'),deciders:[0,1].map(i=>({name:get('decider_'+i+'_name'),role:get('decider_'+i+'_role'),linkedin:get('decider_'+i+'_linkedin')})),fact:get('fact'),observation:get('observation'),factSource:get('factSource'),observationSource:get('observationSource'),updatedAt:now.toISOString()});
}
export function industrialReviewResult(review:IndustrialReviewData|null){
 const empty=emptyIndustrialReview();const r=review??empty;
 return industrialQualification(Object.fromEntries(INDUSTRIAL_CRITERIA.map(([k])=>[k,r.criteria[k].value])) as IndustrialEvidence);
}
export function savedIndustrialDrafts(name:string,review:IndustrialReviewData|null,blocked:boolean){
 if(blocked||!review||industrialReviewResult(review).status!=='qualificado'||!review.factSource||!review.observationSource)return [];
 return industrialDrafts(name,review.fact,review.observation);
}

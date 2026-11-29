import { z } from 'zod';
const keyword=z.string().trim().min(1).max(100);
const message=z.string().trim().min(1).max(1000);
const action=z.discriminatedUnion('type',[
 z.object({type:z.literal('comment_reply'),text:message}).strict(),
 z.object({type:z.literal('private_reply'),text:message}).strict(),
 z.object({type:z.literal('direct_reply'),text:message}).strict(),
 z.object({type:z.literal('crm_tag'),tag:z.string().trim().min(1).max(60)}).strict()
]);
const condition=z.object({keywords:z.array(keyword).min(1).max(20),match:z.enum(['exact','contains'])}).strict();
const step=z.union([action,z.object({type:z.literal('condition'),condition,then:z.array(action).min(1).max(6),otherwise:z.array(action).max(6)}).strict()]);
export type AutomationAction=z.infer<typeof action>;
export const flowSchema=z.object({
 slug:z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
 name:z.string().trim().min(1).max(120),
 trigger:z.object({kind:z.enum(['comment','message']),keywords:z.array(keyword).min(1).max(20),match:z.enum(['exact','contains']),media_ids:z.array(z.string().regex(/^\d{1,32}$/)).max(50).default([])}).strict(),
 steps:z.array(step).min(1).max(12)
}).strict().superRefine((flow,ctx)=>{
 if(flow.trigger.kind==='message'&&flow.trigger.media_ids.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Direct não aceita filtro por publicação.'});
 const branches=flow.steps.filter(s=>s.type==='condition');
 if(branches.length>1)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Nesta versão, use uma condição por fluxo.'});
 const paths=[false,true].map(flag=>flow.steps.flatMap(s=>s.type==='condition'?(flag?s.then:s.otherwise):[s]));
 for(const path of paths){
 const types=path.map(s=>s.type);
 if(flow.trigger.kind==='comment'&&types.includes('direct_reply')||flow.trigger.kind==='message'&&types.some(t=>t==='comment_reply'||t==='private_reply'))ctx.addIssue({code:z.ZodIssueCode.custom,message:'Ações incompatíveis com o gatilho.'});
 for(const t of ['comment_reply','private_reply','direct_reply'])if(types.filter(v=>v===t).length>1)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Apenas uma resposta de cada tipo por caminho.'});
 }
});
export type AutomationFlow=z.infer<typeof flowSchema>;
export const importSchema=z.object({version:z.literal(1),flows:z.array(flowSchema).min(1).max(50)}).strict().superRefine((v,ctx)=>{if(new Set(v.flows.map(f=>f.slug)).size!==v.flows.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Slugs duplicados no lote.'});});
const normalized=(v:string)=>v.normalize('NFKC').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g,' ');
export function simulateFlow(flow:AutomationFlow,event:{kind:'comment'|'message';text:string;mediaId?:string}){
 if(flow.trigger.kind!==event.kind)return {matched:false,reason:'Gatilho diferente.',steps:[]};
 if(flow.trigger.media_ids.length&&!flow.trigger.media_ids.includes(event.mediaId??''))return {matched:false,reason:'Publicação fora do filtro.',steps:[]};
 const text=normalized(event.text);
 const matched=flow.trigger.keywords.some(k=>{const word=normalized(k);return flow.trigger.match==='exact'?text===word:text.includes(word);});
 return {matched,reason:matched?'Palavra-chave encontrada.':'Nenhuma palavra-chave encontrada.',steps:matched?flow.steps.flatMap(s=>s.type==='condition'?(s.condition.keywords.some(k=>s.condition.match==='exact'?text===normalized(k):text.includes(normalized(k)))?s.then:s.otherwise):[s]):[]};
}

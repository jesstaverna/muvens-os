import { evaluateDrafts,type Candidate } from './automation-evaluator';
export type ResponseEvent={id:string;brand:string;kind:'comment'|'message';actor_id:string|null;media_id:string|null;text:string;state:string};
export function planResponses(brand:string,event:ResponseEvent,candidates:Candidate[]){
 if(event.brand!==brand||event.state==='ignored'||!event.actor_id)return {ok:false as const,reason:'Evento não elegível.',actions:[]};
 const evaluation=evaluateDrafts(brand,candidates,{kind:event.kind,text:event.text,mediaId:event.media_id??undefined});
 if(evaluation.conflict)return {ok:false as const,reason:'Conflito entre respostas. Revise os fluxos antes de preparar.',actions:[]};
 const actions=evaluation.matches.flatMap(r=>r.result.steps.map((s,i)=>({brand,event_id:event.id,flow_id:r.id,step_index:i,action_type:s.type,content:s.type==='crm_tag'?s.tag:s.text})));
 return {ok:true as const,reason:actions.length?'Ações preparadas para revisão.':'Nenhum fluxo correspondente.',actions};
}

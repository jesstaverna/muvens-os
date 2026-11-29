import type { MigrationFlow } from './migration-draft';
export type SequenceInteraction={kind:'contact_reply'|'button_click';at:number};
type ProjectionStatus='preview'|'waiting'|'blocked';
export type SequenceStep={id:string;timing:string;at:number|null;status:ProjectionStatus;reason:string};
export function projectMigrationSequence(flow:MigrationFlow,start:'comment'|'message',interactions:SequenceInteraction[]){
 const results:SequenceStep[]=[];
 const events=interactions.filter(e=>Number.isFinite(e.at)&&e.at>=0).slice().sort((a,b)=>a.at-b.at);
 const consumed=new Set<number>();
 const first=flow.messages[0];
 const graphReview=!!(flow.source_graph&&Object.keys(flow.source_graph).length)||flow.triggers.some(t=>!!t.conditions)||flow.messages.some(m=>!!m.conditions);
 const shapeValid=first?.timing==='immediate'&&flow.messages.filter(m=>m.timing==='immediate').length===1;
 let previous=0,stopped=false;
 for(const m of flow.messages){
  const append=(status:ProjectionStatus,at:number|null,reason:string)=>results.push({id:m.id,timing:m.timing,status,at,reason});
  if(stopped){append('waiting',null,'Depende da etapa anterior.');continue;}
  if(!shapeValid||m.timing==='other'||m.conditions){
   append('blocked',null,'Estrutura ou condição exige revisão manual.');stopped=true;continue;
  }
  if(!m.text?.trim()&&!m.media?.length){append('blocked',null,'Conteúdo da mensagem não identificado.');stopped=true;continue;}
  if(m.timing==='immediate'){
   if((m.delay_seconds??0)!==0||(m.wait_for&&m.wait_for!=='none')){
    append('blocked',null,'A etapa imediata tem uma espera a revisar.');stopped=true;continue;
   }
   append('preview',0,start==='comment'?'Prévia da resposta privada inicial; não abre por si só a janela do Direct.':'Prévia da resposta ao Direct.');continue;
  }
  if(m.wait_for==='unknown'||(m.delay_seconds==null&&m.wait_for!=='contact_reply'&&m.wait_for!=='button_click')){
   append('blocked',null,'Intervalo ou evento de continuação não identificado.');stopped=true;continue;
  }
  let anchor=previous;
  if(m.wait_for==='contact_reply'||m.wait_for==='button_click'){
   const index=events.findIndex((e,i)=>!consumed.has(i)&&e.kind===m.wait_for&&e.at>=previous);
   if(index<0){append('waiting',null,m.wait_for==='contact_reply'?'Aguardando resposta simulada do contato.':'Aguardando interação simulada de botão interno.');stopped=true;continue;}
   consumed.add(index);anchor=events[index].at;
  }
  const at=anchor+(m.delay_seconds??0);
  // Only an inbound message opens/refreshes the conservative messaging window.
  // A button click, even one with a payload, does not prove eligibility.
  const inbound=events.filter(e=>e.kind==='contact_reply'&&e.at<=at).map(e=>e.at);
  if(start==='message')inbound.push(0);
  const lastInbound=inbound.length?Math.max(...inbound):null;
  if(lastInbound===null){append('waiting',at,'Sem resposta do contato; não presumir autorização para novos Directs.');stopped=true;continue;}
  if(at-lastInbound>=24*3600){append('blocked',at,'Fora da janela conservadora de 24 horas após a última resposta.');stopped=true;continue;}
  append('preview',at,'Horário estimado para revisão; envio não autorizado.');previous=at;
 }
 return {steps:results,graphReview};
}

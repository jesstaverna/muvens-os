'use client';
import { useState } from 'react';
import { Clock,MessageCircle,ShieldCheck } from 'lucide-react';
import type { MigrationFlow } from '@/lib/instagram/migration-draft';
import { projectMigrationSequence,type SequenceInteraction } from '@/lib/instagram/migration-sequence';
const duration=(v:number)=>{const h=Math.floor(v/3600),m=Math.floor(v%3600/60),s=v%60;return [h?h+'h':'',m?m+'min':'',s?s+'s':''].filter(Boolean).join(' ')||'0s';};
export function MigrationSequencePreview({flow}:{flow:MigrationFlow}){
 const [start,setStart]=useState<'comment'|'message'>('comment');
 const [reply,setReply]=useState('');
 const [button,setButton]=useState('');
 const events:SequenceInteraction[]=[];
 for(const [kind,value] of [['contact_reply',reply],['button_click',button]] as const){
  const n=Number(value);if(value.trim()&&Number.isFinite(n)&&n>=0&&n<=525600)events.push({kind,at:Math.round(n*60)});
 }
 const result=projectMigrationSequence(flow,start,events);
 return <details className="rounded-lg border border-line p-3"><summary className="cursor-pointer text-sm font-semibold flex items-center gap-2"><Clock size={16}/> Simular sequência de mensagens</summary><div className="mt-3 space-y-3">
 <p className="text-xs text-muted">Prévia linear hipotética, com intervalos relativos à etapa anterior ou ao evento de espera. Não envia mensagens e não comprova autorização da Meta.</p>
 <div className="grid gap-2 sm:grid-cols-3"><label className="text-xs">Gatilho simulado<select className="input mt-1" value={start} onChange={e=>setStart(e.target.value as 'comment'|'message')}><option value="comment">Comentário</option><option value="message">Direct</option></select></label><label className="text-xs">Resposta do contato (min)<input className="input mt-1" type="number" min="0" max="525600" value={reply} onChange={e=>setReply(e.target.value)} placeholder="Sem resposta"/></label><label className="text-xs">Botão interno (min)<input className="input mt-1" type="number" min="0" max="525600" value={button} onChange={e=>setButton(e.target.value)} placeholder="Sem interação"/></label></div>
 <p className="text-xs text-muted">Um clique em botão não é considerado uma nova resposta do contato. Horários em minutos desde o gatilho.</p>
 {result.graphReview&&<p className="rounded-lg border border-line p-2 text-xs text-warn">O fluxo possui grafo ou condições de origem que ainda exigem revisão. A prévia não reproduz essas ramificações.</p>}
 {result.steps.map((step,i)=>{const m=flow.messages[i];return <div className="rounded-lg border border-line p-3" key={step.id}><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-medium"><MessageCircle size={14}/>{m.timing==='immediate'?'Imediata':'Etapa '+(i+1)}</span><span className="text-xs text-muted">{step.at===null?'—':'+'+duration(step.at)}</span></div><p className="mt-1 text-sm whitespace-pre-wrap break-words">{m.text??'Mídia referenciada'}</p><p className={'mt-2 text-xs '+(step.status==='preview'?'text-ok':'text-warn')}>{step.reason}</p></div>})}
 <p className="flex items-center gap-2 text-xs text-muted"><ShieldCheck size={14}/> Nenhum envio ou agendamento real é criado.</p></div></details>;
}

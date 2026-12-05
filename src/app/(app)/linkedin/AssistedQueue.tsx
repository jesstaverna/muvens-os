'use client';
import {useState} from 'react';
import Link from 'next/link';
import {CheckCircle2, ChevronRight, Clock3, Copy, ExternalLink, ShieldCheck} from 'lucide-react';
import {Field} from '@/components/ui';
import {SubmitButton} from '@/components/SubmitButton';
import {KINDS,STAGES,normalizeLinkedIn,type Kind,type Stage} from '@/lib/linkedin';
import {recordAction,reserveAction} from './actions';

export type AssistedAction={id:string;kind:Kind;body:string|null;status:'aprovada'|'executando';scheduled_for:string|null;li_leads:{full_name:string;company:string|null;linkedin_url:string;stage:Stage}|null};
function profileUrl(raw:string|undefined){try{return raw?normalizeLinkedIn(raw):null;}catch{return null;}}
function RecordResult({action}:{action:AssistedAction}){
 const [success,setSuccess]=useState(true);
 return <form action={recordAction} className="space-y-3 border-t border-line pt-4">
  <input type="hidden" name="id" value={action.id}/>
  <Field label="Resultado"><select className="input" name="result" value={success?'success':'failure'} onChange={e=>setSuccess(e.target.value==='success')}><option value="success">Concluí pessoalmente</option><option value="failure">Não consegui executar</option></select></Field>
  {success?<label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" name="confirmed" required/> Confirmo que realizei esta ação no LinkedIn de forma manual.</label>:<Field label="Motivo"><textarea className="input" name="reason" required minLength={3} maxLength={2000} rows={2} placeholder="O que impediu a execução?"/></Field>}
  <SubmitButton confirm="Registrar o resultado informado?">Registrar resultado</SubmitButton>
 </form>;
}
export function AssistedQueue({actions,enabled,approvedCount,admin,requireApproval}:{actions:AssistedAction[];enabled:boolean;approvedCount:number;admin:boolean;requireApproval:boolean}){
 const [copied,setCopied]=useState<string|null>(null);
 const reserved=actions.filter(a=>a.status==='executando');
 const ready=actions.filter(a=>a.status==='aprovada');
 return <section className="card space-y-4">
  <header className="flex flex-wrap items-start justify-between gap-3">
   <div className="flex gap-3"><ShieldCheck className="h-6 w-6 shrink-0 text-lime"/><div><h2 className="font-semibold">Operação assistida</h2><p className="text-sm text-muted mt-1">Confira o contato, acesse seu perfil e registre apenas o que você efetivamente realizou. O sistema não envia mensagens.</p></div></div>
   <span className="badge">{enabled?'Operação habilitada':'Operação desativada'}</span>
  </header>
  {!enabled&&<div className="rounded-lg border border-line bg-subtle p-3 text-sm text-muted">A reserva está bloqueada; os seus contatos e aprovações ficam preservados. {admin&&<Link href="/linkedin?tab=limites" className="inline-flex items-center gap-1 font-medium text-fg">Configurar limites <ChevronRight className="h-4 w-4"/></Link>}</div>}
  <div className="grid sm:grid-cols-2 gap-3">
   <div className="rounded-lg border border-line p-3"><p className="text-xs text-muted">Aprovadas</p><p className="text-2xl font-semibold">{approvedCount}</p></div>
   <div className="rounded-lg border border-line p-3"><p className="text-xs text-muted">Em execução</p><p className="text-2xl font-semibold">{reserved.length}</p></div>
  </div>
  {reserved.map(a=>{const url=profileUrl(a.li_leads?.linkedin_url);const stage=a.li_leads?.stage;const compatible=stage&&!( ['respondeu','oportunidade','descartado'].includes(stage))&&(a.kind!=='connect'||stage==='novo')&&(!['message','followup'].includes(a.kind)||stage==='conectado');
   return <article key={a.id} className="space-y-3 rounded-xl border border-line p-4"><div className="flex items-start justify-between flex-wrap gap-2"><div><h3 className="font-semibold">{a.li_leads?.full_name||'Lead'}</h3><p className="text-xs text-muted">{a.li_leads?.company||'Empresa não informada'} · {stage?STAGES[stage]:'Etapa não informada'}</p></div><span className="badge">{KINDS[a.kind]}</span></div>
   {enabled&&compatible&&url?<><a href={url} target="_blank" rel="noopener noreferrer" className="btn inline-flex gap-2">Abrir perfil no LinkedIn <ExternalLink className="h-4 w-4"/></a>
   {a.body&&<div className="space-y-2"><p className="text-sm whitespace-pre-wrap rounded-lg bg-subtle p-3">{a.body}</p><button type="button" className="btn btn-sm" onClick={async()=>{try{await navigator.clipboard.writeText(a.body!);setCopied(a.id);}catch{setCopied(null);}}}><Copy className="h-4 w-4"/> {copied===a.id?'Copiado':'Copiar texto'}</button></div>}</>:<p className="text-sm text-warn">A execução está bloqueada pela configuração ou pela etapa atual. Registre o resultado caso a ação já tenha ocorrido; caso contrário, informe que não conseguiu executar.</p>}
   <RecordResult action={a}/></article>;})}
  {reserved.length===0&&<div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted max-w-lg">Uma ação por vez, respeitando a janela, a cota e a confirmação de conexão. {requireApproval?'Apenas ações aprovadas.':'A aprovação automática está habilitada nas configurações.'}</p><form action={reserveAction}><button type="submit" className="btn btn-primary" disabled={!enabled||(requireApproval&&approvedCount===0)}><CheckCircle2 className="h-4 w-4"/> Reservar próxima ação</button></form></div>}
  {ready.length>0&&<div className="border-t border-line pt-3"><h3 className="font-medium text-sm mb-2">Aprovadas — próximas na fila</h3>{ready.slice(0,10).map(a=><div key={a.id} className="flex flex-wrap justify-between gap-2 border-b last:border-0 border-line py-2 text-sm"><span><span className="font-medium">{a.li_leads?.full_name||'Lead'}</span> <span className="text-muted">· {KINDS[a.kind]}</span></span><span className="text-xs flex gap-1 items-center text-muted"><Clock3 className="h-3 w-3"/>{a.scheduled_for?new Date(a.scheduled_for).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem data'}</span></div>)}{approvedCount>10&&<p className="text-xs text-muted mt-2">Exibindo 10 de {approvedCount} aprovadas.</p>}</div>}
 </section>;
}

import { Linkedin, Upload, Workflow, ListChecks, Settings, Kanban, Users, LayoutDashboard } from 'lucide-react';
import {requireModule,flash} from '@/lib/session';
import {PageHeader, Tabs, Stat, Empty, Field} from '@/components/ui';
import {SubmitButton} from '@/components/SubmitButton';
import {STAGES,brasilDay,type LiLead,type LiCadence,type LiStep,type LiSettings} from '@/lib/linkedin';
import {LinkedInBoard,ProfileLink} from './LinkedInBoard';
import {StepEditor,DeleteCadence,Queue,SettingsEditor,type PendingAction} from './Editors';
import {importLeads,enroll,saveCadence,generate} from './actions';
import {AssistedQueue,type AssistedAction} from './AssistedQueue';
export const dynamic='force-dynamic';
const tabs=[
 {key:'dashboard',label:'Dashboard',icon:LayoutDashboard},
 {key:'funil',label:'Funil',icon:Kanban},
 {key:'leads',label:'Leads',icon:Users},
 {key:'cadencias',label:'Cadências',icon:Workflow},
 {key:'fila',label:'Fila de aprovação',icon:ListChecks},
 {key:'limites',label:'Limites',icon:Settings},
].map(t=>({...t,href:'/linkedin?tab='+t.key}));
type Result<T>={data:T[]|null;error:{message:string}|null};
async function all<T>(fetch:(start:number,end:number)=>PromiseLike<Result<T>>){
 const result:T[]=[];
 for(let offset=0;;offset+=1000){const {data,error}=await fetch(offset,offset+999);if(error)throw new Error(error.message);result.push(...(data??[]));if((data?.length??0)<1000)return result;}
}
function CadenceForm({cadence}:{cadence?:LiCadence}){
 return <form action={saveCadence} className="space-y-3">{cadence&&<input type="hidden" name="id" value={cadence.id}/>}<Field label="Nome"><input required name="name" className="input" maxLength={200} defaultValue={cadence?.name}/></Field><Field label="Descrição"><textarea name="description" className="input" rows={2} defaultValue={cadence?.description||''}/></Field><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={cadence?.active??true}/> Ativa</label><SubmitButton>{cadence?'Salvar cadência':'Criar cadência'}</SubmitButton></form>;
}
export default async function LinkedInPage({searchParams}:{searchParams:Promise<{tab?:string;q?:string;stage?:string}>}){
 const {supabase,profile}=await requireModule('linkedin');
 const params=await searchParams;const admin=profile.role==='admin';
 const available=tabs.filter(t=>admin||t.key!=='limites');
 if(params.tab==='limites'&&!admin)flash('/linkedin','err','Acesso restrito a administradores.');
 const tab=available.some(t=>t.key===params.tab)?params.tab!:'dashboard';
 const settingsResult=await supabase.from('li_settings').select('*').eq('id',1).single();
 if(settingsResult.error)throw new Error(settingsResult.error.message);
 const settings=settingsResult.data as LiSettings;
 let content:React.ReactNode;
 if(tab==='dashboard'){
  type Event={li_lead_id:string;type:string;payload:{audit_only?:boolean}|null};
  const {start,end}=brasilDay();
  const [events,stages,invites,messages,pending,approved]=await Promise.all([
   all<Event>((a,b)=>supabase.from('li_events').select('li_lead_id,type,payload').order('id').range(a,b)),
   all<Pick<LiLead,'id'|'stage'>>((a,b)=>supabase.from('li_leads').select('id,stage').order('id').range(a,b)),
   supabase.from('li_actions').select('id',{count:'exact',head:true}).eq('kind','connect').gte('created_at',start).lt('created_at',end),
   supabase.from('li_actions').select('id',{count:'exact',head:true}).in('kind',['message','followup']).gte('created_at',start).lt('created_at',end),
   supabase.from('li_actions').select('id',{count:'exact',head:true}).eq('status','pendente'),
   supabase.from('li_actions').select('id',{count:'exact',head:true}).eq('status','aprovada'),
  ]);
  for(const r of [invites,messages,pending,approved])if(r.error)throw new Error(r.error.message);
  const people=(type:string)=>new Set(events.filter(e=>e.type===type&&!e.payload?.audit_only).map(e=>e.li_lead_id));
  const sent=people('convite_enviado'),accepted=people('convite_aceito'),messaged=people('mensagem_enviada'),replied=people('resposta');
  const ratio=(base:Set<string>,result:Set<string>)=>base.size?Math.round([...base].filter(id=>result.has(id)).length/base.size*100)+'%':'—';
  content=<div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <Stat label="Convites enviados" value={sent.size} hint="Leads únicos com convite registrado"/><Stat label="Taxa de aceite" value={ratio(sent,accepted)} hint="Aceites entre os leads convidados"/><Stat label="Taxa de resposta" value={ratio(messaged,replied)} hint="Respostas entre os leads com mensagem"/><Stat label="Oportunidades" value={stages.filter(s=>s.stage==='oportunidade').length} hint="Leads na etapa oportunidade" tone="lime"/>
  </div><div className="grid gap-3 md:grid-cols-2">{[[invites.count??0,settings.daily_invites_limit,'Convites'],[messages.count??0,settings.daily_messages_limit,'Mensagens e follow-ups']].map(([n,max,label])=><div key={label} className="card"><div className="flex justify-between gap-2"><h2 className="font-semibold">{label}</h2><span className="text-sm text-muted">{n} / {max}</span></div><div className="mt-3 h-2 rounded-full bg-subtle overflow-hidden"><div className="h-full rounded-full bg-lime" style={{width:Math.min(100,Number(max)>0?Number(n)/Number(max)*100:0)+'%'}}/></div><p className="mt-2 text-xs text-muted">Ações geradas hoje · horário de Brasília</p></div>)}</div>
  <div className="grid gap-3 sm:grid-cols-2"><Stat label="Aguardando aprovação" value={pending.count??0} href="/linkedin?tab=fila"/><Stat label="Aprovadas" value={approved.count??0} href="/linkedin?tab=fila"/></div></div>;
 }else if(tab==='funil'){
  const leads=await all<LiLead>((a,b)=>supabase.from('li_leads').select('id,full_name,role,company,linkedin_url,email,stage').order('full_name').order('id').range(a,b));
  content=<LinkedInBoard leads={leads}/>;
 }else if(tab==='leads'){
  const [leads,cadences]=await Promise.all([
   all<LiLead>((a,b)=>supabase.from('li_leads').select('id,full_name,role,company,linkedin_url,email,stage').order('full_name').order('id').range(a,b)),
   all<LiCadence>((a,b)=>supabase.from('li_cadences').select('id,name,description,active').eq('active',true).order('name').order('id').range(a,b)),
  ]);
  const term=(params.q||'').toLocaleLowerCase('pt-BR');
  const filtered=leads.filter(l=>(!params.stage||l.stage===params.stage)&&[l.full_name,l.role,l.company,l.email,l.linkedin_url].some(v=>v?.toLocaleLowerCase('pt-BR').includes(term)));
  content=<div className="space-y-4"><details className="card"><summary className="cursor-pointer font-semibold flex items-center gap-2"><Upload className="h-4 w-4"/> Importar CSV</summary><form action={importLeads} className="mt-4 flex flex-wrap items-end gap-3"><Field label="Arquivo CSV" hint="nome, cargo, empresa, linkedin_url, email · vírgula ou ponto e vírgula"><input className="input" name="csv" type="file" accept=".csv,text/csv" required/></Field><SubmitButton>Importar leads</SubmitButton></form></details>
  <form className="card flex flex-wrap items-end gap-3" method="get"><input type="hidden" name="tab" value="leads"/><div className="min-w-[180px] flex-1"><Field label="Buscar"><input className="input" name="q" placeholder="Nome, empresa, cargo…" defaultValue={params.q}/></Field></div><Field label="Etapa"><select className="input" name="stage" defaultValue={params.stage||''}><option value="">Todas</option>{Object.entries(STAGES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field><button className="btn btn-primary">Filtrar</button></form>
  {!filtered.length?<Empty title="Nenhum lead encontrado" text="Importe seus contatos ou ajuste os filtros."/>:<div className="card !p-0 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-line text-xs uppercase text-muted"><tr>{['Nome','Cargo / empresa','E-mail','Etapa','Perfil','Cadência'].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{filtered.map(l=><tr className="border-b border-line last:border-0" key={l.id}><td className="p-3 font-medium">{l.full_name}</td><td className="p-3">{l.role||'—'}<div className="text-xs text-muted">{l.company||'—'}</div></td><td className="p-3">{l.email||'—'}</td><td className="p-3"><span className="badge whitespace-nowrap">{STAGES[l.stage]}</span></td><td className="p-3"><ProfileLink url={l.linkedin_url}/></td><td className="p-3 min-w-[200px]">{cadences.length>0&&!( ['respondeu','oportunidade','descartado'].includes(l.stage))?<form action={enroll} className="flex flex-col gap-1"><input type="hidden" name="lead" value={l.id}/><select className="input" required name="cadence" aria-label={'Cadência de '+l.full_name}><option value="">Selecione</option>{cadences.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><SubmitButton className="btn btn-sm">Inscrever em cadência</SubmitButton></form>:<span className="text-xs text-muted">Indisponível</span>}</td></tr>)}</tbody></table></div>}<p className="text-xs text-muted">{filtered.length} de {leads.length} leads</p></div>;
 }else if(tab==='cadencias'){
  const [cadences,steps]=await Promise.all([all<LiCadence>((a,b)=>supabase.from('li_cadences').select('id,name,description,active').order('name').order('id').range(a,b)),all<LiStep>((a,b)=>supabase.from('li_cadence_steps').select('id,cadence_id,position,kind,delay_days,template').order('position').order('id').range(a,b))]);
  content=<div className="space-y-4"><details className="card" open={!cadences.length}><summary className="cursor-pointer font-semibold">Nova cadência</summary><div className="mt-4"><CadenceForm/></div></details>{cadences.map(c=><details key={c.id} className="card"><summary className="cursor-pointer font-semibold">{c.name} <span className="badge ml-2">{c.active?'Ativa':'Inativa'}</span><span className="ml-2 text-xs text-muted">{steps.filter(s=>s.cadence_id===c.id).length} passos</span></summary><div className="mt-4 space-y-4"><CadenceForm cadence={c}/><DeleteCadence id={c.id}/><div className="border-t border-line pt-4 space-y-3"><h3 className="font-semibold">Passos da cadência</h3><p className="text-xs text-muted">Os passos de cadências com inscrições ativas ou pausadas ficam protegidos contra alterações.</p>{steps.filter(s=>s.cadence_id===c.id).map((s,i)=><div key={s.id}><p className="mb-1 text-xs font-semibold text-muted">PASSO {i+1}</p><StepEditor cadence={c.id} step={s}/></div>)}<details className="rounded-xl border border-dashed border-line p-3"><summary className="cursor-pointer text-sm">Adicionar novo passo</summary><div className="mt-3"><StepEditor cadence={c.id}/></div></details></div></div></details>)}</div>;
 }else if(tab==='fila'){
  const [actions,assistedResult,approvedResult]=await Promise.all([
   all<PendingAction>((a,b)=>supabase.from('li_actions').select('id,kind,body,scheduled_for,li_lead_id,li_leads(full_name,company)').eq('status','pendente').order('scheduled_for').order('id').range(a,b) as unknown as PromiseLike<Result<PendingAction>>),
   supabase.from('li_actions').select('id,kind,body,status,scheduled_for,li_leads(full_name,company,linkedin_url,stage)').in('status',['executando','aprovada']).order('status',{ascending:false}).order('scheduled_for').limit(11),
   supabase.from('li_actions').select('id',{count:'exact',head:true}).eq('status','aprovada'),
  ]);
  if(assistedResult.error||approvedResult.error)throw new Error(assistedResult.error?.message||approvedResult.error?.message);
  const assisted=(assistedResult.data??[]) as unknown as AssistedAction[];
  content=<div className="space-y-4"><AssistedQueue actions={assisted} enabled={settings.sending_enabled} approvedCount={approvedResult.count??0} admin={admin} requireApproval={settings.require_approval}/><div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">{actions.length} ações para revisar. Nenhuma mensagem é enviada pelo Muvens OS.</p><form action={generate}><SubmitButton>Gerar ações</SubmitButton></form></div>{actions.length?<Queue actions={actions}/>:<Empty title="Fila de aprovação vazia" text="Inscreva leads em cadências e gere ações quando estiverem previstas."/>}</div>;
 }else content=<SettingsEditor settings={settings}/>;
 return <div className="min-w-0"><PageHeader title="Prospecção LinkedIn" subtitle="Organize contatos, cadências e ações comerciais em uma fila controlada." icon={Linkedin} actions={<span className={'badge '+(settings.sending_enabled?'border-lime text-fg':'text-muted')}>{settings.sending_enabled?'Execução habilitada':'Execução desativada'}</span>}/><Tabs items={available} current={tab}/>{content}</div>;
}

'use client';
import {useState} from 'react';
import {Field} from '@/components/ui';
import {SubmitButton} from '@/components/SubmitButton';
import {KINDS,renderTemplate,type LiStep,type LiSettings} from '@/lib/linkedin';
import {changeStep,saveSettings,deleteCadence,review} from './actions';

export function StepEditor({cadence,step}:{cadence:string;step?:LiStep}){
 const [template,setTemplate]=useState(step?.template||'');
 return <form action={changeStep} className="rounded-xl border border-line p-3 space-y-3">
 <input type="hidden" name="cadence" value={cadence}/>{step&&<input type="hidden" name="step" value={step.id}/>}
 <div className="grid grid-cols-2 gap-3"><Field label="Tipo"><select name="kind" className="input" defaultValue={step?.kind||'connect'}>{Object.entries(KINDS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field><Field label="Atraso (dias)"><input name="delay" type="number" min="0" max="3650" className="input" required defaultValue={step?.delay_days??0}/></Field></div>
 <Field label="Template" hint="Variáveis: {{primeiro_nome}} e {{empresa}}"><textarea name="template" className="input" rows={3} value={template} onChange={e=>setTemplate(e.target.value)} /></Field>
 <div className="rounded-lg bg-subtle p-3 text-xs"><span className="font-semibold">Prévia · </span>{renderTemplate(template,'Mariana Silva','Empresa Exemplo')||'Sem texto'}</div>
 <div className="flex flex-wrap gap-2"><button name="operation" value={step?'edit':'add'} className="btn btn-primary">{step?'Salvar passo':'Adicionar passo'}</button>{step&&<><button name="operation" value="up" className="btn" aria-label="Mover passo para cima">↑</button><button name="operation" value="down" className="btn" aria-label="Mover passo para baixo">↓</button><button name="operation" value="delete" className="btn text-danger" onClick={e=>{if(!confirm('Excluir este passo?'))e.preventDefault();}}>Excluir</button></>}</div>
 </form>;
}
export function DeleteCadence({id}:{id:string}){return <form action={deleteCadence} onSubmit={e=>{if(!confirm('Excluir esta cadência e seus passos? Cadências com histórico de inscrição não podem ser excluídas.'))e.preventDefault();}}><input type="hidden" name="id" value={id}/><button className="btn btn-sm text-danger">Excluir cadência</button></form>;}
export type PendingAction={id:string;kind:keyof typeof KINDS;body:string|null;scheduled_for:string|null;li_lead_id:string;li_leads:{full_name:string;company:string|null}|null};
export function Queue({actions}:{actions:PendingAction[]}){
 const [selected,setSelected]=useState<string[]>([]);
 const ids=actions.slice(0,500).map(a=>a.id);const valid=selected.filter(x=>ids.includes(x));
 return <div className="space-y-3">
 <form action={review} className="card flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ids.length>0&&valid.length===ids.length} onChange={e=>setSelected(e.target.checked?ids:[])}/> Selecionar até 500 ({valid.length})</label>{valid.map(x=><input key={x} type="hidden" name="id" value={x}/>)}<input type="hidden" name="operation" value="approve"/><button className="btn btn-primary" disabled={!valid.length}>Aprovar selecionadas</button></form>
 {actions.map(a=><article key={a.id} className="card space-y-3"><div className="flex flex-wrap items-center gap-2"><input type="checkbox" aria-label={'Selecionar '+a.li_leads?.full_name} checked={valid.includes(a.id)} disabled={!ids.includes(a.id)} onChange={e=>setSelected(v=>e.target.checked?[...v,a.id]:v.filter(x=>x!==a.id))}/><h3 className="font-semibold">{a.li_leads?.full_name||'Lead'}</h3><span className="badge">{KINDS[a.kind]}</span><span className="text-xs text-muted">{a.li_leads?.company}</span><span className="ml-auto text-xs text-muted">{a.scheduled_for?new Date(a.scheduled_for).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem data'}</span></div>
 <form action={review} className="space-y-2"><input type="hidden" name="id" value={a.id}/><Field label="Texto da ação"><textarea className="input" rows={3} name="body" defaultValue={a.body||''}/></Field><div className="flex flex-wrap gap-2"><button className="btn" name="operation" value="edit">Salvar texto</button><button className="btn btn-primary" name="operation" value="approve">Aprovar</button><button className="btn text-danger" name="operation" value="reject">Rejeitar</button></div></form></article>)}</div>;
}
const nums=[['daily_invites_limit','Convites por dia'],['daily_messages_limit','Mensagens por dia'],['window_start_hour','Início da janela (0–23h)'],['window_end_hour','Fim da janela (1–24h)'],['min_delay_seconds','Intervalo mínimo (segundos)'],['max_delay_seconds','Intervalo máximo (segundos)']] as const;
export function SettingsEditor({settings}:{settings:LiSettings}){
 const [enabled,setEnabled]=useState(settings.sending_enabled);
 return <form action={saveSettings} className="card space-y-5 max-w-3xl">
 <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{nums.map(([k,label])=><Field key={k} label={label}><input type="number" name={k} min={k==='window_end_hour'?1:0} max={k==='window_start_hour'?23:k==='window_end_hour'?24:k.includes('delay')?86400:10000} defaultValue={settings[k]} required className="input"/></Field>)}</div>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="weekdays_only" defaultChecked={settings.weekdays_only}/> Somente dias úteis</label>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="require_approval" defaultChecked={settings.require_approval}/> Exigir aprovação humana</label>
 <div className="rounded-xl border border-line p-4"><label className="flex items-center gap-2 font-medium"><input type="checkbox" role="switch" name="sending_enabled" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Habilitar execução da fila</label><p className="mt-2 text-xs text-muted">Não envia mensagens automaticamente. Autoriza a reserva de ações durante a janela configurada para execução pessoal.</p>{enabled&&<label className="mt-3 flex items-center gap-2 text-sm text-warn"><input required type="checkbox" name="confirm_sending"/> Confirmo que desejo habilitar a execução.</label>}</div>
 <SubmitButton>Salvar limites</SubmitButton></form>;
}

'use server';
import { revalidatePath } from 'next/cache';
import { requireModule, flash } from '@/lib/session';
import { parseCSV, STAGES, KINDS, type Stage } from '@/lib/linkedin';
import { z } from 'zod';
const path=(tab:string)=>'/linkedin?tab='+tab;
const id=z.string().uuid();
const field=(f:FormData,k:string)=>String(f.get(k)??'').trim();
const check=(f:FormData,k:string)=>id.parse(field(f,k));
const int=(f:FormData,k:string,min:number,max:number)=>z.coerce.number().int().min(min).max(max).parse(field(f,k));
async function run(tab:string, fn:(s:Awaited<ReturnType<typeof requireModule>>)=>Promise<string>){
 const s=await requireModule('linkedin');
 let result:string;
 try{result=await fn(s);}catch(e){flash(path(tab),'err',e instanceof Error?e.message:'Não foi possível concluir.');}
 revalidatePath('/linkedin');flash(path(tab),'ok',result!);
}
function assertError(e:{message:string}|null){if(e)throw new Error(e.message);}
export async function moveLinkedInLead(leadId:string,stage:Stage){
 const {supabase}=await requireModule('linkedin');
 if(!id.safeParse(leadId).success||!Object.hasOwn(STAGES,stage))return 'Dados inválidos.';
 const {error}=await supabase.rpc('li_change_stage',{p_lead:leadId,p_stage:stage});
 if(error)return error.message;
 revalidatePath('/linkedin');return null;
}
export async function importLeads(f:FormData){return run('leads',async({supabase,user})=>{
 const file=f.get('csv');if(!(file instanceof File)||file.size===0||file.size>2_000_000)throw new Error('Selecione um CSV de até 2 MB.');
 const parsed=parseCSV(await file.text());
 let inserted=0;
 for(let i=0;i<parsed.rows.length;i+=200){
  const rows=parsed.rows.slice(i,i+200).map(l=>({...l,source:'csv',stage:'novo',owner_id:user.id,created_by:user.id}));
  const {data,error}=await supabase.from('li_leads').upsert(rows,{onConflict:'linkedin_url_norm',ignoreDuplicates:true}).select('id');
  assertError(error);inserted+=data?.length??0;
 }
 return `${inserted} importados · ${parsed.duplicates+parsed.rows.length-inserted} duplicados ignorados · ${parsed.invalid} inválidos.`;
});}
export async function enroll(f:FormData){return run('leads',async({supabase})=>{
 const {error}=await supabase.rpc('li_enroll',{p_lead:check(f,'lead'),p_cadence:check(f,'cadence')});assertError(error);return 'Lead inscrito na cadência.';
});}
export async function saveCadence(f:FormData){return run('cadencias',async({supabase,user})=>{
 const name=z.string().min(1).max(200).parse(field(f,'name'));
 const payload={name,description:field(f,'description')||null,active:f.has('active')};
 const existing=field(f,'id');
 const {error}=existing?await supabase.from('li_cadences').update(payload).eq('id',id.parse(existing)):await supabase.from('li_cadences').insert({...payload,created_by:user.id});
 assertError(error);return 'Cadência salva.';
});}
export async function deleteCadence(f:FormData){return run('cadencias',async({supabase})=>{
 const {error}=await supabase.from('li_cadences').delete().eq('id',check(f,'id'));assertError(error);return 'Cadência excluída.';
});}
export async function changeStep(f:FormData){return run('cadencias',async({supabase})=>{
 const op=z.enum(['add','edit','delete','up','down']).parse(field(f,'operation'));
 const kind=field(f,'kind')||'visit';
 if(!Object.hasOwn(KINDS,kind))throw new Error('Tipo inválido.');
 const {error}=await supabase.rpc('li_step_change',{p_cadence:check(f,'cadence'),p_step:field(f,'step')?check(f,'step'):null,p_operation:op,p_kind:kind,p_delay:int(f,'delay',0,3650),p_template:field(f,'template')});assertError(error);return 'Passos atualizados.';
});}
export async function review(f:FormData){return run('fila',async({supabase,user})=>{
 const action=z.enum(['edit','approve','reject']).parse(field(f,'operation'));
 const actionIds=z.array(id).min(1).max(500).parse(f.getAll('id'));
 if(action==='edit'&&actionIds.length!==1)throw new Error('Selecione uma ação.');
 const patch=action==='reject'?{status:'cancelada'}:action==='approve'?{status:'aprovada',approved_by:user.id,approved_at:new Date().toISOString(),...(actionIds.length===1&&f.has('body')?{body:z.string().max(15000).parse(field(f,'body'))}:{})}:{body:z.string().max(15000).parse(field(f,'body'))};
 const {data,error}=await supabase.from('li_actions').update(patch).in('id',actionIds).eq('status','pendente').select('id');assertError(error);
 return `${data?.length??0} ação(ões) atualizada(s).`;
});}
export async function generate(){return run('fila',async({supabase})=>{
 const {data,error}=await supabase.rpc('li_generate_actions');assertError(error);return `${data??0} ações geradas dentro dos limites e da janela atual.`;
});}
export async function saveSettings(f:FormData){return run('limites',async({supabase,profile})=>{
 if(profile.role!=='admin')throw new Error('Apenas administradores podem alterar limites.');
 const settings={daily_invites_limit:int(f,'daily_invites_limit',0,10000),daily_messages_limit:int(f,'daily_messages_limit',0,10000),window_start_hour:int(f,'window_start_hour',0,23),window_end_hour:int(f,'window_end_hour',1,24),min_delay_seconds:int(f,'min_delay_seconds',0,86400),max_delay_seconds:int(f,'max_delay_seconds',0,86400),weekdays_only:f.has('weekdays_only'),require_approval:f.has('require_approval'),sending_enabled:f.has('sending_enabled')};
 if(settings.window_start_hour>=settings.window_end_hour||settings.min_delay_seconds>settings.max_delay_seconds)throw new Error('Confira os intervalos de horário e atraso.');
 if(settings.sending_enabled&&!f.has('confirm_sending'))throw new Error('Confirme a ativação da execução.');
 const {error}=await supabase.from('li_settings').update(settings).eq('id',1);assertError(error);return 'Limites salvos.';
});}

export async function reserveAction(){return run('fila',async({supabase})=>{
 const {data,error}=await supabase.rpc('li_claim_next');assertError(error);
 return data?'Ação reservada. Execute pessoalmente no LinkedIn somente após conferir o perfil.':'Nenhuma ação elegível neste momento. Confira a aprovação, a conexão, os limites e o horário.';
});}
export async function recordAction(f:FormData){return run('fila',async({supabase})=>{
 const success=z.enum(['success','failure']).parse(field(f,'result'))==='success';
 const reason=success?null:z.string().min(3,'Informe o motivo da falha.').max(2000).parse(field(f,'reason'));
 if(success&&!f.has('confirmed'))throw new Error('Confirme que você realmente concluiu a ação no LinkedIn.');
 const {error}=await supabase.rpc('li_record_result',{p_action:check(f,'id'),p_success:success,p_error:reason});assertError(error);
 return success?'Resultado confirmado e registrado.':'Falha registrada. Nenhuma tentativa automática será feita.';
});}

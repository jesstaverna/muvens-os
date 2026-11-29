import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { flowSchema } from '@/lib/instagram/automation-schema';
import { SubmitButton } from '@/components/SubmitButton';
import { ManyChatDrafts } from './ManyChatDrafts';
import { AutomationHistory } from './AutomationHistory';
import { AutomationEditor } from './AutomationEditor';
import { importAutomationDrafts,saveAutomationDraft,archiveAutomationDraft } from './automation-actions';
import type { InstagramBrand } from '@/lib/instagram/connection';
const example={version:1,flows:[{slug:'exemplo',name:'Exemplo de estrutura',trigger:{kind:'comment',keywords:['PALAVRA'],match:'exact',media_ids:[]},steps:[{type:'private_reply',text:'Mensagem a definir'}]}]};
export async function AutomationWorkspace({brand}:{brand:InstagramBrand}){
 const {profile}=await requireModule('marketing');if(profile.role!=='admin')return null;
 const {data,error}=await createAdminClient().from('instagram_automation_flows').select('id,name,slug,definition,status').eq('brand',brand).order('created_at',{ascending:false}).limit(100);
 if(error)return <section className="card text-sm text-muted">Banco de automações ainda indisponível. Nenhum envio habilitado.</section>;
 const rows=data??[];
 return <section className="space-y-4"><ManyChatDrafts brand={brand}/><div className="card"><h3 className="font-semibold">Importar planejamento</h3><p className="mt-2 text-sm text-muted">Cole o JSON versionado. A marca é definida pela aba selecionada. Os fluxos entram como rascunhos, sem ativação e sem sobrescrever registros.</p><form className="mt-3 space-y-3" action={importAutomationDrafts.bind(null,brand)}><textarea className="input font-mono text-xs" name="payload" required rows={8} maxLength={250000} placeholder={JSON.stringify(example,null,2)}/><SubmitButton>Importar rascunhos</SubmitButton></form><details className="mt-3"><summary className="text-xs cursor-pointer">Formato de importação (exemplo, não cadastrado)</summary><pre className="mt-2 overflow-auto text-xs">{JSON.stringify(example,null,2)}</pre></details></div>
 <div className="flex items-center justify-between"><h3 className="font-semibold">Fluxos cadastrados</h3><span className="text-xs text-muted">{rows.filter(r=>r.status==='draft').length} rascunhos</span></div>
 {rows.length===0&&<div className="card text-sm text-muted">Aguardando os fluxos do planejamento. Nenhuma automação provisória criada.</div>}
 {rows.map(r=>{const parsed=flowSchema.safeParse(r.definition);return <details key={r.id} className="card"><summary className="cursor-pointer text-sm font-medium">{r.name} · {r.status==='draft'?'Rascunho':'Arquivado'}</summary>{r.status==='draft'&&parsed.success?<div className="mt-4 space-y-4"><AutomationEditor initial={parsed.data} action={saveAutomationDraft.bind(null,brand,r.id)}/><form action={archiveAutomationDraft.bind(null,brand,r.id)}><SubmitButton className="btn btn-sm" confirm="Arquivar este rascunho?">Arquivar</SubmitButton></form></div>:<p className="mt-3 text-xs text-muted">Somente leitura.</p>}</details>})}
 <AutomationHistory brand={brand}/>
 <p className="text-xs text-muted">Editor de etapas com uma condição Sim / Não por fluxo. Execução real e integração CRM serão adicionados depois de validar os contratos da Meta. ManyChat permanece ativo.</p></section>;
}

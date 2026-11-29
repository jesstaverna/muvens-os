import { createAdminClient } from '@/lib/supabase/admin';
import { requireModule } from '@/lib/session';
import { SubmitButton } from '@/components/SubmitButton';
import { simulateSavedDrafts } from './simulation-actions';
import type { InstagramBrand } from '@/lib/instagram/connection';
const statuses:Record<string,string>={matched:'Correspondeu',no_match:'Não correspondeu',conflict:'Conflito de respostas'};
export async function AutomationHistory({brand}:{brand:InstagramBrand}){
 const {profile}=await requireModule('marketing');if(profile.role!=='admin')return null;
 const {data,error}=await createAdminClient().from('instagram_automation_runs').select('id,flow_name,status,result,created_at').eq('brand',brand).order('created_at',{ascending:false}).limit(30);
 return <section className="card space-y-4"><h3 className="font-semibold">Teste integrado e histórico</h3><p className="text-xs text-muted">Simule todos os rascunhos salvos da marca para detectar regras que responderiam ao mesmo evento. Nenhum envio ou alteração de CRM.</p>
 {error?<p className="text-sm text-muted">Histórico ainda indisponível.</p>:<><form action={simulateSavedDrafts.bind(null,brand)} className="grid gap-2 sm:grid-cols-2"><select name="kind" className="input"><option value="comment">Comentário</option><option value="message">Direct</option></select><input name="mediaId" className="input" placeholder="ID da publicação (opcional)"/><input name="text" className="input sm:col-span-2" required maxLength={4000} placeholder="Texto fictício de teste"/><SubmitButton>Simular rascunhos salvos</SubmitButton></form>
 {(data??[]).length===0?<p className="text-sm text-muted">Nenhuma simulação registrada.</p>:(data??[]).map(r=><details key={r.id} className="rounded-lg border border-line p-3"><summary className="cursor-pointer text-sm">{r.flow_name} · {statuses[r.status]??r.status} <span className="text-xs text-muted">{new Date(r.created_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</span></summary><pre className="mt-2 whitespace-pre-wrap break-words text-xs">{JSON.stringify(r.result,null,2)}</pre></details>)}</>}
 </section>;
}

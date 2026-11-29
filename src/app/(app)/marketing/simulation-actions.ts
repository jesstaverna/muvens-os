'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireModule,flash } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { evaluateDrafts,simulationRecord } from '@/lib/instagram/automation-evaluator';
const back=(brand:string)=>'/marketing?brand='+brand+'&tab=automation';
const schema=z.object({kind:z.enum(['comment','message']),text:z.string().trim().min(1).max(4000),mediaId:z.string().trim().regex(/^\d{0,32}$/).optional()});
export async function simulateSavedDrafts(brand:string,fd:FormData){
 const {profile,user}=await requireModule('marketing');
 if(profile.role!=='admin'||!['muvens','guria'].includes(brand))flash('/marketing','err','Sem acesso.');
 const parsed=schema.safeParse(Object.fromEntries(fd));
 if(!parsed.success)flash(back(brand),'err','Informe um evento de teste válido.');
 const db=createAdminClient();
 const {data,error}=await db.from('instagram_automation_flows').select('id,brand,definition').eq('brand',brand).eq('status','draft').limit(100);
 if(error||!data)flash(back(brand),'err','Rascunhos indisponíveis.');
 const evaluation=evaluateDrafts(brand,data,parsed.data);
 if(!evaluation.results.length)flash(back(brand),'err','Nenhum rascunho válido para simular.');
 const rows=evaluation.results.map(r=>({brand,flow_id:r.id,flow_name:r.flow.name,flow_snapshot:r.flow,created_by:user.id,...simulationRecord(r.flow,parsed.data,evaluation.conflict)}));
 const {error:writeError}=await db.from('instagram_automation_runs').insert(rows);
 if(writeError)flash(back(brand),'err','Histórico indisponível. Nenhuma ação executada.');
 revalidatePath('/marketing');flash(back(brand),'ok',evaluation.matches.length+' fluxo(s) correspondente(s). '+(evaluation.conflict?'Conflito de respostas detectado. ':'')+'Simulação registrada, nenhuma mensagem enviada.');
}

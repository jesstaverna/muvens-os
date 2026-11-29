'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireModule,flash } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { flowSchema,importSchema } from '@/lib/instagram/automation-schema';
const brands=z.enum(['muvens','guria']);
const back=(brand:string)=>'/marketing?tab=automation&brand='+brand;
async function authorized(brand:string){
 const s=await requireModule('marketing');
 if(s.profile.role!=='admin'||!brands.safeParse(brand).success)flash('/marketing','err','Sem acesso à automação.');
 return s;
}
export async function importAutomationDrafts(brand:string,fd:FormData){
 const s=await authorized(brand);
 const raw=fd.get('payload');
 if(typeof raw!=='string'||raw.length>250000)flash(back(brand),'err','Arquivo inválido ou muito grande.');
 let value:unknown;
 try{value=JSON.parse(raw);}catch{flash(back(brand),'err','JSON inválido.');}
 const parsed=importSchema.safeParse(value);
 if(!parsed.success)flash(back(brand),'err','Lote inválido: '+parsed.error.issues[0].message);
 const rows=parsed.data.flows.map(f=>({brand,slug:f.slug,name:f.name,definition:f,created_by:s.user.id}));
 const {error}=await createAdminClient().from('instagram_automation_flows').insert(rows);
 if(error)flash(back(brand),'err',error.code==='23505'?'Slug já cadastrado. Nenhum fluxo do lote foi importado.':'Falha ao importar fluxos.');
 revalidatePath('/marketing');flash(back(brand),'ok',rows.length+' rascunho(s) importado(s), sem ativação.');
}
export async function saveAutomationDraft(brand:string,id:string,fd:FormData){
 await authorized(brand);
 if(!z.string().uuid().safeParse(id).success)flash(back(brand),'err','Fluxo inválido.');
 const raw=fd.get('payload');
 if(typeof raw!=='string'||raw.length>30000)flash(back(brand),'err','Definição inválida.');
 let value:unknown;try{value=JSON.parse(raw);}catch{flash(back(brand),'err','JSON inválido.');}
 const parsed=flowSchema.safeParse(value);if(!parsed.success)flash(back(brand),'err',parsed.error.issues[0].message);
 const {data,error}=await createAdminClient().from('instagram_automation_flows').update({name:parsed.data.name,slug:parsed.data.slug,definition:parsed.data,updated_at:new Date().toISOString()}).eq('brand',brand).eq('id',id).eq('status','draft').select('id').maybeSingle();
 if(error||!data)flash(back(brand),'err','Não foi possível salvar o rascunho.');
 revalidatePath('/marketing');flash(back(brand),'ok','Rascunho atualizado.');
}
export async function archiveAutomationDraft(brand:string,id:string){
 await authorized(brand);
 if(!z.string().uuid().safeParse(id).success)flash(back(brand),'err','Fluxo inválido.');
 const {data,error}=await createAdminClient().from('instagram_automation_flows').update({status:'archived',updated_at:new Date().toISOString()}).eq('brand',brand).eq('id',id).eq('status','draft').select('id').maybeSingle();
 if(error||!data)flash(back(brand),'err','Não foi possível arquivar.');
 revalidatePath('/marketing');flash(back(brand),'ok','Rascunho arquivado.');
}

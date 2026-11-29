'use server';
import { revalidatePath } from 'next/cache';
import { requireModule,flash } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { migrationBatchSchema } from '@/lib/instagram/migration-draft';
export async function importManyChatDrafts(brand:string,fd:FormData){
 const back='/marketing?tab=automation&brand='+brand;
 const {profile,user}=await requireModule('marketing');
 if(profile.role!=='admin'||!['muvens','guria'].includes(brand))flash('/marketing','err','Sem acesso.');
 const raw=fd.get('payload');
 if(typeof raw!=='string'||raw.length>500000)flash(back,'err','Lote inválido ou muito grande.');
 let value:unknown;try{value=JSON.parse(raw);}catch{flash(back,'err','JSON inválido.');}
 const parsed=migrationBatchSchema.safeParse(value);
 if(!parsed.success)flash(back,'err','Lote inválido: '+parsed.error.issues[0].message);
 if(parsed.data.brand!==brand)flash(back,'err','A marca do lote não corresponde à aba selecionada.');
 const rows=parsed.data.flows.map(f=>({brand,source:'manychat',source_id:f.source_id,slug:f.slug,name:f.name,category:f.category??null,definition:f,created_by:user.id}));
 const db=createAdminClient();
 const {error}=await db.from('instagram_migration_drafts').insert(rows);
 if(error)flash(back,'err',error.code==='23505'?'ID de origem ou slug já cadastrado. Nenhum item deste lote foi gravado.':'Falha ao importar lote.');
 revalidatePath('/marketing');flash(back,'ok',rows.length+' automação(ões) preservada(s) como rascunhos de migração. Nenhum envio habilitado.');
}

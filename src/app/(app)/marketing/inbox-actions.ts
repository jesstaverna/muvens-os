'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireModule,flash } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
const back=(brand:string)=>'/marketing?brand='+brand+'&tab=inbox';
export async function updateInboxState(brand:string,id:string,state:'received'|'reviewed'|'ignored'){
 const {profile}=await requireModule('marketing');
 if(profile.role!=='admin'||!['muvens','guria'].includes(brand)||!z.string().uuid().safeParse(id).success||!['received','reviewed','ignored'].includes(state))flash('/marketing','err','Operação inválida.');
 const {data,error}=await createAdminClient().from('instagram_inbound_events').update({state}).eq('brand',brand).eq('id',id).select('id').maybeSingle();
 if(error||!data)flash(back(brand),'err','Não foi possível atualizar o evento.');
 revalidatePath('/marketing');flash(back(brand),'ok','Situação atualizada internamente. Nenhuma ação no Instagram.');
}

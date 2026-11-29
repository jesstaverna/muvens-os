'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { flash,requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { advancePublication } from '@/lib/instagram/publication-runner';

const back='/marketing?brand=muvens&tab=schedule';
export async function confirmManualStage(id:string,stage:'prepared'|'container_ready',fd:FormData) {
  const {profile}=await requireModule('marketing');
  if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success||!['prepared','container_ready'].includes(stage)||fd.get('confirmation')!=='yes')flash(back,'err','Confirme a operação explicitamente.');
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true'||process.env.INSTAGRAM_MANUAL_PUBLISH_ENABLED!=='true')flash(back,'err','Publicação manual ainda não habilitada.');
  const outcome=await advancePublication(createAdminClient(),id,'manual',stage);
  revalidatePath('/marketing');
  flash(back,['container_ready','published'].includes(outcome.state)?'ok':'err',outcome.detail);
}

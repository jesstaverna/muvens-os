'use server';
import {requireModule,flash} from '@/lib/session';
import {revalidatePath} from 'next/cache';
import {validPilotLimit,validPilotScore} from '@/lib/prospecting/pilot-plan';
const path='/prospeccao/piloto';
export async function savePilot(fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');
 if(profile.role!=='admin')flash(path,'err','Apenas administradores podem configurar o piloto.');
 const enabled=fd.get('enabled')==='on',ack=fd.get('cost_acknowledged')==='on';
 const limit=Number(fd.get('daily_limit')),score=Number(fd.get('min_score'));
 if(!validPilotLimit(limit)||!validPilotScore(score)||enabled&&!ack)flash(path,'err','Confira os limites e confirme os custos antes de ativar.');
 const {error}=await supabase.from('prospect_pilot_settings').update({enabled,cost_acknowledged:ack,daily_limit:limit,min_score:score,updated_by:profile.id,updated_at:new Date().toISOString()}).eq('id',1);
 if(error)flash(path,'err','Não foi possível salvar a configuração.');
 revalidatePath(path);flash(path,'ok',enabled?'Piloto habilitado para a próxima execução programada.':'Piloto pausado. Configurações salvas.');
}

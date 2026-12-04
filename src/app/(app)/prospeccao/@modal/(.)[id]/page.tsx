import {notFound} from 'next/navigation';
import {requireModule} from '@/lib/session';
import {ProspectDetailOverlay} from '../../ProspectDetailOverlay';
import {
  parseProspectModalSource,prospectNeighbors
} from '@/lib/prospecting/modal-navigation';
import {ProspectDetailContent} from '../../ProspectDetailContent';
import {MIN_VISIBLE_PROSPECT_SCORE} from '@/lib/prospecting/high-score';

export default async function ProspectInterceptedModal({
  params,searchParams
}:{
  params:Promise<{id:string}>;
  searchParams:Promise<{from?:string}>;
}){
  const {id}=await params;
  // Static module routes can also match the intercepted dynamic slot on soft navigation.
  // The main route owns its own 404; never replace a valid dashboard with a slot 404.
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return null;

  const {supabase}=await requireModule('prospeccao');
  const {data:prospect}=await supabase.from('prospects')
    .select('id,name,source').eq('id',id).maybeSingle();
  if(!prospect)notFound();

  const source=parseProspectModalSource((await searchParams).from);

  // A navegação usa apenas registros de nota >60 visíveis à sessão via RLS.
  // Radar e Kanban excluem a base inbound; listagem/filas mantêm ambas.
  let query=supabase.from('prospects')
    .select('id,name').gt('score',MIN_VISIBLE_PROSPECT_SCORE).order('score',{ascending:false,nullsFirst:false})
    .order('id',{ascending:true}).limit(500);
  if(source==='radar'||source==='kanban')query=query.neq('source','inbound');
  const {data:available,error:navError}=await query;
  const {previous,next}=navError
    ?{previous:null,next:null}
    :prospectNeighbors(available??[],id);

  return <ProspectDetailOverlay
    key={id}
    id={id}
    name={prospect.name}
    source={source}
    previous={previous}
    next={next}>
    <ProspectDetailContent params={Promise.resolve({id})} embedded/>
  </ProspectDetailOverlay>;
}

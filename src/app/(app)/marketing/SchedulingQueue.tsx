import Link from 'next/link';
import { CalendarClock, ShieldCheck } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';
import { checkPublishingQuota, type InstagramBrand } from '@/lib/instagram/connection';
import { Field } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { preparePublication,cancelPrepared } from './schedule-actions';
import { PublicationMode } from './PublicationMode';
import { ManualPublicationReview } from './ManualPublicationReview';
import { AutomaticPublicationReview } from './AutomaticPublicationReview';
import { publicationKind } from '@/lib/instagram/publication-formats';
import { PublicationMediaSelection } from './PublicationMediaSelection';
import { PreparedPublicationEditor } from './PreparedPublicationEditor';
import { canEditPreparedPublication,publicationStatusAdvice } from '@/lib/publication-queue-edit';
import { editorialCaption } from '@/lib/editorial-caption';
const stateLabels:Record<string,string>={prepared:'Preparado',cancelled:'Cancelado',creating:'Processando mídia',container_ready:'Contêiner criado',publishing:'Publicando',published:'Publicado',failed:'Falha',uncertain:'Requer verificação'};

export async function SchedulingQueue({brand,selected}:{brand:InstagramBrand;selected?:string}) {
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin') return null;
  if(brand!=='muvens') return <section className="card text-sm text-muted">Nenhum planejamento de publicação vinculado à Guria do Design.</section>;
  const admin=createAdminClient();
  const [{data:activities,error},{data:queue,error:queueError}]=await Promise.all([
    supabase.from('marketing_activities').select('id,title,format,planned_on,description').eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').eq('status','aprovado').eq('channel','instagram').order('planned_on').limit(50),
    admin.from('editorial_publish_queue').select('id,activity_id,publication_mode,scheduled_at,state,caption,media_path,published_media_id,last_error,armed_at,claimed_at,container_id,media_kind,media_paths,child_container_ids').eq('brand','muvens').order('scheduled_at').limit(100)
  ]);
  if(error||queueError) return <section className="card text-sm text-muted">Fila de preparação ainda indisponível. A publicação automática permanece desativada.</section>;
  // A fila também contém itens já publicados, cancelados ou em processamento.
  // Consultar só os atualmente aprovados fazia alguns títulos sumirem da interface.
  const queuedIds=[...new Set((queue??[]).map(q=>q.activity_id))];
  const {data:queuedActivities}=queuedIds.length
    ?await supabase.from('marketing_activities')
      .select('id,title,planned_on')
      .eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
      .in('id',queuedIds)
    :{data:[] as {id:string;title:string;planned_on:string|null}[]};
  const activityById=new Map([...(activities??[]),...(queuedActivities??[])].map(a=>[a.id,a]));
  const calendarHref=(id:string,plannedOn:string|null|undefined)=>{
    const params=new URLSearchParams({brand:'muvens',tab:'calendar',view:'month',selected:id});
    if(plannedOn)params.set('month',plannedOn.slice(0,7));
    return '/marketing?'+params.toString()+'#editorial-detail';
  };
  const quota=await checkPublishingQuota(brand);
  const manualEnabled=process.env.INSTAGRAM_PUBLISH_ENABLED==='true'&&process.env.INSTAGRAM_MANUAL_PUBLISH_ENABLED==='true';
  const automaticEnabled=manualEnabled&&process.env.INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED==='true'&&(queue??[]).some(q=>q.publication_mode==='manual'&&q.state==='published'&&q.published_media_id);
  const recorded=new Set((queue??[]).map(q=>q.activity_id));
  const eligible=(activities??[]).filter(a=>publicationKind(a.format)!==null&&!recorded.has(a.id));
  const candidates=await Promise.all(eligible.map(async a=>{
    const result=await admin.storage.from(EDITORIAL_MEDIA_BUCKET).list('muvens/'+a.id,{limit:100});
    const kind=publicationKind(a.format)!;
    const images=(result.data??[]).filter(f=>f.id&&(kind==='reel'?f.metadata?.mimetype==='video/mp4'&&/\.mp4$/i.test(f.name):f.metadata?.mimetype==='image/jpeg'&&/\.jpe?g$/i.test(f.name)));
    return {...a,images,kind};
  }));
  const selectedFound=selected&&((queue??[]).some(q=>q.activity_id===selected)||candidates.some(a=>a.id===selected));
  return <section className="space-y-4">
    <div className="card flex items-start gap-3 !p-4"><ShieldCheck className="h-5 w-5 shrink-0 text-ok"/><div><h3 className="font-semibold">{manualEnabled?'Publicação manual habilitada':'Envio à Meta desativado'}</h3><p className="mt-1 text-sm text-muted">Nesta fase, prepare posts estáticos, carrosséis em JPG e Reels em MP4 aprovados e legenda final, escolhendo publicação manual ou automática. {automaticEnabled?'Agendamentos exigem autorização individual.':'A publicação automática está bloqueada até a validação.'} A manual depende de confirmação e habilitação específica.</p></div></div>
    {selected&&!selectedFound&&<p role="status" className="rounded-xl border border-line bg-subtle p-3 text-sm text-muted">
      Este conteúdo não está entre as preparações e posts aprovados carregados. Confira se continua aprovado para Instagram e se possui mídias válidas.
      <Link className="ml-1 font-semibold underline underline-offset-2" href="/marketing?brand=muvens&tab=calendar">Voltar ao calendário</Link>
    </p>}
    <div className="card !p-4"><h3 className="font-semibold">Verificação de publicação · Meta</h3>{quota.available?<p className="mt-2 text-sm">Cota consultada: {quota.used} de {quota.limit} publicações{quota.duration ? ` em ${Math.round(quota.duration/3600)} horas` : ""}. {quota.used!>=quota.limit!?"Limite atingido.":"Há capacidade na cota informada."}</p>:<p className="mt-2 text-sm text-muted">{quota.detail}</p>}<p className="mt-2 text-xs text-muted">Consulta somente leitura. Não comprova autorização de envio e não publica conteúdos.</p></div>
    <div className="card"><h3 className="mb-3 flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4"/>Fila de preparação</h3>
      {queue?.length?<div className="space-y-3">{queue.map(q=><div key={q.id} id={'publication-'+q.activity_id}
        className={'scroll-mt-24 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 last:border-0 '+
          (selected===q.activity_id?'rounded-xl border-l-2 border-l-lime bg-lime/5 px-3 pt-3':'')}><div><p className="text-sm font-medium">{activityById.has(q.activity_id)
      ?<Link className="hover:underline focus-visible:underline" href={calendarHref(q.activity_id,activityById.get(q.activity_id)?.planned_on)}>
        {activityById.get(q.activity_id)?.title}
      </Link>
      :'Conteúdo '+q.activity_id.slice(0,8)}</p><p className="text-xs text-muted">{q.publication_mode==='manual'?'Manual':q.scheduled_at?'Automática · '+new Date(q.scheduled_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Automática · horário indisponível'} · {stateLabels[q.state]??q.state}{q.media_kind==='carousel'&&q.state==='prepared'?' · '+(q.child_container_ids?.length??0)+' de '+(q.media_paths?.length??0)+' cards preparados':''}</p></div>{canEditPreparedPublication(q)&&<form action={cancelPrepared.bind(null,q.id)}><SubmitButton className="btn btn-sm" confirm="Cancelar este registro de preparação?">Cancelar</SubmitButton></form>}{q.last_error&&<p className="w-full text-xs text-muted">{q.last_error}</p>}{q.published_media_id&&<p className="w-full text-xs text-muted">ID Meta: {q.published_media_id}</p>}
        {canEditPreparedPublication(q)&&<PreparedPublicationEditor id={q.id}
          mode={q.publication_mode==='automatic'?'automatic':'manual'}
          scheduledAt={q.scheduled_at} caption={q.caption}/>}
        {publicationStatusAdvice(q.state)&&<p role={['failed','uncertain'].includes(q.state)?'alert':'status'}
          className={'w-full rounded-lg border px-3 py-2 text-xs leading-5 '+
            (['failed','uncertain'].includes(q.state)?'border-amber-500/25 bg-amber-500/10 text-warn':'border-line bg-subtle text-muted')}>
          {publicationStatusAdvice(q.state)}
        </p>}
        {q.publication_mode==='manual'?<ManualPublicationReview id={q.id} activityId={q.activity_id} mediaPath={q.media_path} mediaPaths={q.media_paths} caption={q.caption} state={q.state}/>:<AutomaticPublicationReview id={q.id} activityId={q.activity_id} mediaPath={q.media_path} mediaPaths={q.media_paths} caption={q.caption} state={q.state} armedAt={q.armed_at} scheduledAt={q.scheduled_at} enabled={automaticEnabled}/>}</div>)}</div>:<p className="text-sm text-muted">Nenhum conteúdo preparado.</p>}
    </div>
    <div className="rounded-xl border border-line bg-subtle/40 px-4 py-3 text-xs leading-5 text-muted">
      <strong className="text-fg">Planejamento → aprovação → preparação → publicação.</strong> Somente conteúdos editoriais aprovados entram nesta lista. Preparar um registro não publica nem confirma o agendamento; acompanhe o estado real na fila acima.
    </div>
    <h3 className="font-semibold">Posts aprovados disponíveis</h3>
    {candidates.length===0&&<section className="card text-sm text-muted">Nenhum conteúdo aprovado disponível. <Link className="underline" href="/marketing?brand=muvens&tab=calendar">Abrir calendário</Link></section>}
    {candidates.map(a=>{
      const caption=editorialCaption(a.description);
      return <details key={a.id} id={'publication-'+a.id}
        open={selected===a.id||undefined}
        className={'card scroll-mt-24 '+(selected===a.id?'!border-lime bg-lime/5':'')}>
        <summary className="cursor-pointer text-sm font-medium">{a.title}</summary>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <Link href={calendarHref(a.id,a.planned_on)} className="font-semibold underline underline-offset-2">Revisar briefing</Link>
          <Link href={'/marketing/midias/'+a.id} className="font-semibold underline underline-offset-2">Artes e vídeos</Link>
        </div>
        {a.images.length<(a.kind==='carousel'?2:1)?
          <p className="mt-3 text-sm text-muted">Anexe as mídias exigidas pelo formato antes de preparar. <Link className="underline" href={'/marketing/midias/'+a.id}>Abrir mídias</Link></p>
          :<form action={preparePublication.bind(null,a.id)} className="mt-4 space-y-3">
            <PublicationMediaSelection kind={a.kind} files={a.images}/>
            <PublicationMode date={a.planned_on??''} time={a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1]??''}/>
            <Field label="Legenda final">
              <textarea name="caption" required maxLength={2200} rows={5} className="input"
                defaultValue={caption} placeholder="Revise a legenda final que será publicada no Instagram."/>
            </Field>
            {caption&&<p className="text-xs text-muted">Legenda recuperada do briefing, sem alteração automática. Revise texto, links e CTA antes de preparar.</p>}
            {caption.length>2200&&<p role="alert" className="text-xs text-warn">A legenda do briefing tem {caption.length} caracteres e excede 2.200. Reduza-a no campo acima antes de preparar.</p>}
            {!caption&&<p className="text-xs text-muted">O briefing não possui seção LEGENDA. Preencha a legenda final antes de preparar.</p>}
            <SubmitButton>Preparar publicação</SubmitButton>
          </form>}
      </details>;
    })}
    <p className="text-xs text-muted">Você pode editar legenda, modalidade e horário de preparações ainda não autorizadas. Alterações de mídia exigem nova revisão; estados com processamento, falha ou resultado incerto não são reenviados automaticamente. Registros cancelados permanecem no histórico.</p>
  </section>;
}

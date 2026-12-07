import Link from 'next/link';
import { personName } from '@/lib/people';
import {EDITORIAL_PLAN_IDS,EDITORIAL_STATES,editorialStatus} from '@/lib/editorial';
import {shiftCalendarMonth} from '@/lib/editorial-calendar';
import {summarizeFormats,monthlyContentHref} from '@/lib/monthly-editorial';
import {saveMonthlyEditorial,saveMonthlyEditorialInline} from '../marketing/editorial-actions';
import {EditorialBriefingTabs} from '../marketing/EditorialBriefingTabs';
import { AssigneePicker } from '@/components/AssigneePicker';
import { notFound } from 'next/navigation';
import { requireModule } from '@/lib/session';
import { PageHeader, Field } from '@/components/ui';
import { TaskDetailLayout } from './tarefas/[id]/TaskDetailLayout';
import { taskDisplayTitle } from '@/lib/projects/task-label';
import { SubmitButton } from '@/components/SubmitButton';
import { FileUploader } from './FileUploader';
import { addChecklistItem,addChecklistItemInline,addComment,addCommentInline,addTaskLink,addTaskLinkInline,removeTaskLink,removeTaskLinkInline,setTaskContacts,setTaskContactsInline,deleteTaskFile,deleteTaskFileInline,deleteTime,deleteTimeInline,toggleFileVisible,toggleFileVisibleInline,logTime,logTimeInline,removeChecklistItem,removeChecklistItemInline,setTaskStatus,setTaskStatusInline,toggleChecklistItem,toggleChecklistItemInline,updateTask,updateTaskInline,saveTaskTeam,saveTaskTeamInline,saveTaskPlanning,saveTaskPlanningInline,saveTaskVisibility,saveTaskVisibilityInline } from './actions';
import {TaskActionForm,TaskStageSelect} from './TaskActionForm';
import {TaskTagsCard} from './TaskTagsCard';
import {TaskStopwatch} from './TaskStopwatch';
import { PRIORITY, TASK_STATUS, TASK_FLOW, fmtMinutes, todayBR } from '@/lib/domain';
import { dateTimeBR, dateBR } from '@/lib/format';
import { LinkButton } from '@/components/LinkButton';
import { CommentConversation } from '@/components/CommentConversation';
import { MessageCircle, LockKeyhole, CalendarDays, Paperclip, Link2, ChevronDown, CheckCircle2, UsersRound, History, Clock3, Pencil, ArrowRight, Tag, Flag, Sparkles, Building2 } from 'lucide-react';

const EVT: Record<string, string> = { criada: 'Criada', status: 'Status', responsavel: 'Responsável', prazo: 'Prazo', prioridade: 'Prioridade', fora_escopo: 'Escopo' };
const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export async function TaskDetailContent({ params, embedded=false }: { params: Promise<{ id: string }>; embedded?:boolean }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireModule('projetos');
  const canWrite = ['admin', 'comercial', 'designer', 'trafego'].includes(profile.role);
  const { data: t } = await supabase.from('tasks').select('*, projects(id, name, client_id, client_visible, status, clients(name))').eq('id', id).maybeSingle();
  if (!t) notFound();
  const [{ data: people }, { data: items }, { data: comments, error: commentsError }, { data: events }, { data: files }, { data: time }, { data: links }, { data: coRows }, { data: services }, { data: contactsAll }, { data: tcRows }, {data: previousTasks}, {data: nextTasks}, {data: availableTags,error:tagsError}, {data: taggedRows,error:assignedTagsError}] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email').in('role', ['admin', 'comercial', 'designer', 'trafego']).eq('active', true).order('full_name'),
    supabase.from('task_checklist_items').select('*').eq('task_id', id).order('position'),
    supabase.from('task_comments').select('id, author_id, body, created_at, from_client, client_visible, author:profiles(full_name, email)').eq('task_id', id).order('created_at', { ascending: false }),
    supabase.from('task_events').select('id, kind, detail, created_at, actor:profiles(full_name, email)').eq('task_id', id).order('created_at', { ascending: false }).limit(60),
    supabase.from('task_files').select('id, name, size, created_at, client_visible').eq('task_id', id).order('created_at', { ascending: false }),
    supabase.from('time_entries').select('id, minutes, worked_on, note, user_id, who:profiles(full_name, email)').eq('task_id', id).order('worked_on', { ascending: false }),
    supabase.from('task_links').select('id, kind, label, url, from_client, client_visible, created_at').eq('task_id', id).order('created_at'),
    supabase.from('task_assignees').select('user_id').eq('task_id', id),
    supabase.rpc('staff_service_options', { p_client: null }),
    supabase.from('client_contacts').select('id, name, role_title, email, phone, is_primary, client_id'),
    supabase.from('task_contacts').select('contact_id').eq('task_id', id),
    // Navegação entre demandas do mesmo projeto, sem carregar o quadro inteiro.
    supabase.from('tasks').select('id').eq('project_id',t.project_id).neq('status','cancelada')
      .lt('created_at',t.created_at).order('created_at',{ascending:false}).limit(1),
    supabase.from('tasks').select('id').eq('project_id',t.project_id).neq('status','cancelada')
      .gt('created_at',t.created_at).order('created_at',{ascending:true}).limit(1),
    supabase.from('workspace_tags').select('id,name,color').eq('module','tarefas').order('name'),
    supabase.from('task_tag_assignments').select('tag_id').eq('task_id',id)
  ]);
  const proj = one(t.projects) as { id:string; name:string; client_id:string; client_visible:boolean; status:string; clients:{name:string}|{name:string}[]|null }|null;
  // A tarefa acessa o briefing editorial vivo; não criamos uma cópia desatualizada.
  // Marketing é restrito à administração pelo módulo e pelas políticas RLS.
  const {data:editorial}=profile.role==='admin'
    ?await supabase.from('marketing_activities')
      .select('id,title,description,planned_on,status,format')
      .eq('task_id',id).eq('kind','conteudo')
      .eq('plan_id','faa64499-52e2-44fd-9688-83a06a34b23a')
      .maybeSingle()
    :{data:null};

  const editorialMonth=typeof t.editorial_month==='string'&&t.editorial_plan_id===EDITORIAL_PLAN_IDS.muvens?t.editorial_month.slice(0,7):null;
  const {data:monthlyItems,error:monthlyError}=editorialMonth&&profile.role==='admin'
    ?await supabase.from('marketing_activities').select('id,title,channel,format,status,planned_on,description,cta,destination_url')
      .eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
      .gte('planned_on',editorialMonth+'-01').lt('planned_on',shiftCalendarMonth(editorialMonth,1)+'-01')
      .order('planned_on')
    :{data:[],error:null};

  const myContacts = (contactsAll ?? []).filter((c) => c.client_id === proj?.client_id).sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name));
  const picked = new Set((tcRows ?? []).map((r) => r.contact_id as string));
  const nameOf = new Map((people ?? []).map((p) => [p.id, personName(p)]));
  const team = [...(t.assignee_id && nameOf.get(t.assignee_id) ? [{ id: t.assignee_id, name: nameOf.get(t.assignee_id)!, role: 'Responsável' }] : []),
    ...(coRows ?? []).filter((c) => c.user_id !== t.assignee_id && nameOf.get(c.user_id)).map((c) => ({ id: c.user_id as string, name: nameOf.get(c.user_id)!, role: 'Colaborador' }))];
  const clientPeople = [...new Set((comments ?? []).filter((c) => c.from_client).map((c) => personName(one(c.author), '')).filter((n) => !!n))];
  const st = TASK_STATUS[t.status] ?? {label:t.status, tone:'bg-subtle text-muted'};
  const completedItems=(items ?? []).filter(i=>i.done).length;
  const totalItems=(items ?? []).length;
  const totalMin = (time ?? []).reduce((a, e) => a + e.minutes, 0);
  const late = t.due_on && t.due_on < todayBR() && !['entregue', 'aprovado', 'cancelada'].includes(t.status);
  const progressPercent=totalItems?Math.round(completedItems/totalItems*100):0;
  const canManagePortal=['admin','comercial'].includes(profile.role);
  const portalVisible=!t.internal&&!!proj?.client_visible&&proj?.status!=='cancelado';
  const nextPending=(items??[]).find(item=>!item.done);
  const btn = (status: string, label: string, opts: { primary?: boolean; ask?: boolean; confirm?: string } = {}) => (
    <TaskActionForm embedded={embedded} taskId={id} action={setTaskStatus.bind(null,id,status)} inlineAction={setTaskStatusInline.bind(null,id,status)} className="flex flex-wrap items-center gap-2">{opts.ask && <input name="note" placeholder="Observação (opcional)" className="input !w-full !py-2 text-xs" aria-label="Observação" />}
      <SubmitButton className={opts.primary ? 'btn btn-sm btn-primary !h-auto min-h-9 whitespace-normal !py-2' : 'btn btn-sm !h-auto min-h-9 whitespace-normal !py-2'} pendingText="…" confirm={opts.confirm}>{label}</SubmitButton></TaskActionForm>);
  const next: Record<string, React.ReactNode> = {
    solicitada: <>{btn('a_fazer', 'Aceitar e colocar na fila', { primary: true })}{btn('aguardando_cliente', 'Pedir conteúdo ao cliente')}</>,
    aguardando_cliente: btn('a_fazer', 'Conteúdo recebido — colocar na fila', { primary: true }),
    a_fazer: <>{btn('em_andamento', 'Iniciar', { primary: true })}{btn('aguardando_cliente', 'Pedir conteúdo ao cliente')}</>,
    em_andamento: btn('produzido', 'Marcar como produzido', { primary: true }),
    produzido: <>{btn('enviado', 'Enviar ao cliente para aprovação', { primary: true })}{btn('em_andamento', 'Voltar para andamento')}</>,
    enviado: <>{btn('aprovado', 'Registrar aprovação do cliente', { primary: true, ask: true, confirm: 'O cliente aprovou esta peça?' })}{btn('ajustes', 'Cliente pediu ajustes', { ask: true })}</>,
    ajustes: <>{btn('produzido', 'Ajustes feitos — pronto para reenvio', { primary: true })}{btn('em_andamento', 'Voltar para andamento')}</>,
    aprovado: btn('entregue', 'Marcar como entregue (arquivos finais)', { primary: true }),
    entregue: profile.role === 'admin' ? btn('em_andamento', 'Reabrir', { confirm: 'Reabrir tarefa entregue?' }) : null,
  };


  return (
    <>
      {!embedded&&<PageHeader
        icon={false}
        title={taskDisplayTitle(t.task_number, one(proj?.clients)?.name, t.title)}
        subtitle={[one(proj?.clients)?.name, proj?.name].filter(Boolean).join(' · ')}
        actions={<>
          <LinkButton href={proj?.id ? '/projetos?view=kanban&project='+proj.id : '/projetos'} className="btn btn-sm">← Quadro</LinkButton>
          {previousTasks?.[0]&&<LinkButton href={'/projetos/tarefas/'+previousTasks[0].id} className="btn btn-sm" >Anterior</LinkButton>}
          {nextTasks?.[0]&&<LinkButton href={'/projetos/tarefas/'+nextTasks[0].id} className="btn btn-sm">Próxima →</LinkButton>}
        </>}
      />}
      {embedded&&<section aria-label="Resumo da tarefa" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[11px] sm:gap-5">
        <span className={`inline-flex items-center rounded-lg px-3 py-1.5 font-semibold ${st.tone}`}>{st.label}</span>
        <span className="inline-flex items-center gap-1.5 text-muted"><CalendarDays className="h-3.5 w-3.5" aria-hidden/>
          <strong className={late?'text-danger':'text-fg'}>{dateBR(t.due_on)}{late?' · Atrasada':''}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 text-muted"><Flag className="h-3.5 w-3.5" aria-hidden/>
          <strong className={PRIORITY[t.priority]?.tone??'text-fg'}>{PRIORITY[t.priority]?.label??t.priority}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 text-muted"><UsersRound className="h-3.5 w-3.5" aria-hidden/>
          <strong className="max-w-[210px] truncate text-fg">{team.find(person=>person.role==='Responsável')?.name??'Sem responsável'}{team.length>1?' +'+(team.length-1):''}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 text-muted"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden/>
          <strong className="text-fg">{totalItems?progressPercent+'%':'Sem checklist'}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 text-muted"><Clock3 className="h-3.5 w-3.5" aria-hidden/>
          <strong className="text-fg">{fmtMinutes(totalMin)}</strong>
        </span>
      </section>}
      {t.out_of_scope && <div className="mb-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-[13px]">
        <strong className="text-warn">Fora do escopo contratado.</strong> {t.out_of_scope_note ?? 'Orçar à parte.'}
      </div>}
      <TaskDetailLayout
        taskId={id}
        stepCount={totalItems}
        doneCount={completedItems}
        commentCount={(comments??[]).length}
        fileCount={(files??[]).length}
        historyCount={(events??[]).length}
        description={<>
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Briefing da tarefa</h2>
                <p className="mt-1 text-xs text-muted">Orientações para a produção, em um só lugar.</p>
              </div>
              {t.internal && <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-1 text-[11px] text-muted">
                <LockKeyhole className="h-3 w-3"/> Interno
              </span>}
            </div>
            {editorial&&<div className="rounded-xl border border-lime/30 bg-lime/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[13px] font-semibold">
                  <Link2 className="h-4 w-4 text-lime" aria-hidden/>
                  Briefing editorial vinculado
                </h3>
                <Link href={'/marketing?brand=muvens&tab=calendar&view=month&month='+
                    (editorial.planned_on?.slice(0,7)??'')+'&selected='+editorial.id+'#editorial-detail'}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold underline underline-offset-2">
                  Abrir na Central de Marketing <ArrowRight className="h-3 w-3"/>
                </Link>
              </div>
              <p className="mt-2 text-[11px] text-muted">
                Publicação prevista: {dateBR(editorial.planned_on)} · Prazo de produção: {dateBR(t.due_on)}.
                O conteúdo editorial é a fonte de verdade do briefing e não altera o prazo da tarefa.
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-6 [overflow-wrap:anywhere]">
                {(editorial.description??'').slice(0,700)||'Briefing editorial ainda não informado.'}
                {(editorial.description?.length??0)>700?'…':''}
              </p>
              {(editorial.description?.length??0)>700&&<details className="mt-3 border-t border-line pt-3">
                <summary className="cursor-pointer text-[12px] font-semibold">Ler briefing editorial completo</summary>
                <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-6 [overflow-wrap:anywhere]">{editorial.description}</p>
              </details>}
            </div>}
            {t.briefing
              ? <div className="text-[13px] leading-6">
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{t.briefing.length>850 ? t.briefing.slice(0,850)+'…' : t.briefing}</p>
                  {t.briefing.length>850 && <details className="mt-3 rounded-xl border border-line p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-fg">Ler briefing completo</summary>
                    <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-6 [overflow-wrap:anywhere]">{t.briefing}</p>
                  </details>}
                </div>
              : <p className="rounded-xl bg-subtle/60 p-4 text-[13px] text-muted">Nenhum briefing interno cadastrado.</p>}
            {t.briefing_public && <div className="rounded-xl border border-line bg-subtle/30 p-3">
              <h3 className="mb-2 text-xs font-semibold">Descrição para o cliente</h3>
              <p className="whitespace-pre-wrap break-words text-[13px] leading-6">{t.briefing_public}</p>
            </div>}
            {canWrite && <details className="group border-t border-line pt-4">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-semibold hover:text-fg">
                <Pencil className="h-4 w-4 text-muted"/> Editar briefing e informações
                <ChevronDown className="ml-auto h-4 w-4 text-muted transition-transform group-open:rotate-180"/>
              </summary>

          <TaskActionForm embedded={embedded} action={updateTask.bind(null,id)} inlineAction={updateTaskInline.bind(null,id)} className="space-y-5 border-t border-line pt-4"><h3 className="text-sm font-semibold">Editar informações da tarefa</h3><fieldset disabled={!canWrite} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2"><Field label="Título"><input name="title" defaultValue={t.title} required className="input" /></Field>
              <div className="sm:col-span-2"><AssigneePicker people={people ?? []} selected={(coRows ?? []).map((c) => c.user_id as string)} primary={t.assignee_id} disabled={!canWrite} /></div>
              <Field label="Início"><input type="date" name="starts_on" defaultValue={t.starts_on ?? ''} className="input" /></Field>
              <Field label="Entrega"><input type="date" name="due_on" defaultValue={t.due_on ?? ''} className={`input ${late ? 'border-danger' : ''}`} /></Field>
              <Field label="Devolução da revisão (cliente)" hint="Até quando o cliente deve aprovar ou pedir ajustes. Sugerida ao enviar para aprovação."><input type="date" name="review_due_on" defaultValue={t.review_due_on ?? ''} className="input" /></Field>
              <Field label="Entrega das alterações (equipe)" hint="Até quando a equipe refaz os ajustes. Sugerida ao registrar ajustes."><input type="date" name="changes_due_on" defaultValue={t.changes_due_on ?? ''} className="input" /></Field>
              <Field label="Serviço do cliente"><select name="service_id" defaultValue={t.service_id ?? ''} className="input"><option value="">—</option>{(services ?? []).filter((sv: { client_id: string }) => sv.client_id === proj?.client_id).map((sv: { id: string; service: string }) => <option key={sv.id} value={sv.id}>{sv.service}</option>)}</select></Field>
              <Field label="Área"><select name="area" defaultValue={t.area ?? ''} className="input"><option value="">—</option><option value="diagramacao">Diagramação</option><option value="social_media">Social Media</option><option value="outro">Outra</option></select></Field>
              <Field label="Prioridade"><select name="priority" defaultValue={t.priority} className="input">{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field></div>
            <Field label="Briefing (interno)"><textarea name="briefing" rows={6} defaultValue={t.briefing ?? ''} className="input" /></Field>
            <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-start"><label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" name="internal" defaultChecked={t.internal} /> Interna (oculta no portal)</label>
              <Field label="Descrição para o cliente" hint="Texto mostrado ao cliente na aprovação. O briefing interno nunca aparece no portal."><textarea name="briefing_public" rows={2} defaultValue={t.briefing_public ?? ''} className="input" /></Field></div>
            <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-end"><label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" name="out_of_scope" defaultChecked={t.out_of_scope} /> Fora do escopo</label><Field label="Observação sobre o escopo"><input name="out_of_scope_note" defaultValue={t.out_of_scope_note ?? ''} className="input" /></Field></div></fieldset>
            {canWrite && <SubmitButton>Salvar</SubmitButton>}</TaskActionForm>

            </details>}
          </section>
          {editorialMonth&&profile.role==='admin'&&<section aria-label="Conteúdos do mês" className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="text-base font-semibold">Conteúdos do mês</h2><p className="mt-1 text-xs text-muted">Planejamento e briefings vinculados ao mês desta tarefa.</p></div>
              <Link href={monthlyContentHref({month:editorialMonth,brand:'muvens'})} target="_blank" rel="noopener" className="btn btn-sm">Calendário de publicações</Link>
            </div>
            {monthlyError?<p className="text-sm text-warn">Não foi possível carregar os conteúdos do mês.</p>:<>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-lg bg-lime/15 px-3 py-2 text-xs font-semibold">{monthlyItems?.length??0} conteúdos planejados</span>
                {summarizeFormats(monthlyItems??[]).map(([format,count])=><span key={format} className="rounded-lg border border-line px-3 py-2 text-xs">{count} · {format}</span>)}
              </div>
              {(monthlyItems??[]).map(item=><details key={item.id} className="rounded-xl border border-line p-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  <span className="text-xs font-normal text-muted">{dateBR(item.planned_on)} · {item.format??'Conteúdo'} · </span>
                  {item.title} <span className={'ml-1 badge '+editorialStatus(item.status).tone}>{editorialStatus(item.status).label}</span>
                </summary>
                <EditorialBriefingTabs activityId={item.id} description={item.description} cta={item.cta} destination={item.destination_url}/>
                {EDITORIAL_STATES.some(stage=>stage.value===item.status)&&<details className="mt-3 rounded-xl border border-line p-3">
                  <summary className="cursor-pointer text-xs font-semibold">Editar conteúdo e data</summary>
                  <TaskActionForm embedded={embedded} action={saveMonthlyEditorial.bind(null,id,item.id)} inlineAction={saveMonthlyEditorialInline.bind(null,id,item.id)} className="mt-3 space-y-3">
                    <Field label="Título"><input name="title" required maxLength={180} className="input" defaultValue={item.title}/></Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Publicação prevista"><input type="date" required name="planned_on" className="input" defaultValue={item.planned_on}/></Field>
                      <Field label="Horário (Brasília)"><input type="time" name="time" className="input" defaultValue={item.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1]??''}/></Field>
                      <Field label="Formato"><input name="format" className="input" maxLength={80} defaultValue={item.format??''}/></Field>
                      <Field label="Situação"><select name="status" className="input" defaultValue={item.status}>{EDITORIAL_STATES.map(stage=><option key={stage.value} value={stage.value}>{stage.label}</option>)}</select></Field>
                    </div>
                    <Field label="Briefing completo"><textarea name="description" rows={12} maxLength={60000} className="input text-xs" defaultValue={item.description??''}/></Field>
                    <Field label="CTA / palavra-chave"><input name="cta" maxLength={500} className="input" defaultValue={item.cta??''}/></Field>
                    <Field label="URL de destino"><input name="destination_url" type="url" maxLength={2000} className="input" defaultValue={item.destination_url??''}/></Field>
                    <SubmitButton className="btn btn-sm">Salvar conteúdo</SubmitButton>
                  </TaskActionForm>
                </details>}
              </details>)}
              {!monthlyItems?.length&&<p className="text-xs text-muted">Nenhum conteúdo editorial neste mês. Registre a estratégia no briefing da tarefa.</p>}
            </>}
          </section>}
          {editorialMonth&&profile.role!=='admin'&&<p className="rounded-xl border border-line p-3 text-xs text-muted">Planejamento editorial completo disponível para a administração. Use o briefing, anexos e checklist da tarefa para a produção.</p>}


        </>}
        checklist={<>
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold">Checklist</h2>
              <span className="text-xs tabular-nums text-muted">{completedItems}/{totalItems} concluídos</span>
            </div>
            {totalItems>0&&<div className="h-2 overflow-hidden rounded-full bg-subtle" role="progressbar"
              aria-label="Progresso do checklist" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={Math.round(completedItems/totalItems*100)}>
              <div className="h-full rounded-full bg-lime transition-[width]"
                style={{width:Math.round(completedItems/totalItems*100)+'%'}}/>
            </div>}

          <section className="card"><h2 className="mb-2 text-base font-semibold">Checklist de produção</h2>
            <ul className="mb-4 space-y-2">{items?.map((i) => (<li key={i.id} className="flex items-center justify-between gap-2 text-sm"><TaskActionForm embedded={embedded} action={toggleChecklistItem.bind(null,id,i.id,!i.done)} inlineAction={toggleChecklistItemInline.bind(null,id,i.id,!i.done)} className="flex items-center gap-2"><button className="grid h-5 w-5 place-items-center rounded border border-line text-xs" aria-label={i.done ? 'Desmarcar' : 'Marcar'} disabled={!canWrite}>{i.done ? '✓' : ''}</button><span className={i.done ? 'text-muted line-through' : ''}>{i.text}</span></TaskActionForm>
              {canWrite && <TaskActionForm embedded={embedded} action={removeChecklistItem.bind(null,id,i.id)} inlineAction={removeChecklistItemInline.bind(null,id,i.id)}><button className="text-xs text-muted hover:text-danger" aria-label="Remover">remover</button></TaskActionForm>}</li>))}{!items?.length && <li className="text-sm text-muted">Sem itens.</li>}</ul>
            {canWrite && <TaskActionForm embedded={embedded} action={addChecklistItem.bind(null,id)} inlineAction={addChecklistItemInline.bind(null,id)} className="flex gap-2"><input name="text" required placeholder="Novo item" className="input" aria-label="Novo item" /><SubmitButton className="btn btn-sm" pendingText="…">Adicionar</SubmitButton></TaskActionForm>}</section>

          </section>

        </>}
        hours={<>
          <section className="card !p-4"><h2 className="mb-1 text-base font-semibold">Horas</h2><p className="mb-4 text-2xl font-semibold">{fmtMinutes(totalMin)}</p>
            {canWrite && <TaskActionForm embedded={embedded} action={logTime.bind(null,id)} inlineAction={logTimeInline.bind(null,id)} className="mb-4 space-y-3"><div className="grid grid-cols-2 gap-2"><Field label="Tempo"><input name="duration" required placeholder="1:30 ou 1,5" className="input" /></Field><Field label="Dia"><input type="date" name="worked_on" defaultValue={todayBR()} className="input" /></Field></div><Field label="Nota"><input name="note" className="input" /></Field><SubmitButton className="btn btn-sm" pendingText="…">Apontar horas</SubmitButton></TaskActionForm>}
            <ul className="space-y-2 text-sm">{time?.map((e) => (<li key={e.id} className="flex items-start justify-between gap-2"><span>{fmtMinutes(e.minutes)} · {personName(one(e.who), '—')}<span className="block text-xs text-muted">{e.worked_on.split('-').reverse().join('/')}{e.note ? ` — ${e.note}` : ''}</span></span>{(e.user_id === profile.id || profile.role === 'admin') && <TaskActionForm embedded={embedded} action={deleteTime.bind(null,id,e.id)} inlineAction={deleteTimeInline.bind(null,id,e.id)}><button className="text-xs text-muted hover:text-danger">remover</button></TaskActionForm>}</li>))}</ul></section>
        </>}
        files={<>
          <section className="card"><h2 className="mb-1 text-base font-semibold">Links</h2><p className="mb-4 text-xs text-muted">Onde estão os conteúdos (do cliente) e as entregas (da Muvens). Links marcados como visíveis aparecem no portal.</p>
            <ul className="mb-4 space-y-2 text-sm">{links?.map((l) => (<li key={l.id} className="flex items-center justify-between gap-2"><span className="min-w-0"><span className="block text-xs text-muted">{{ conteudo: 'Conteúdo do cliente', referencia: 'Referência', entrega: 'Entrega' }[l.kind as string]}{l.from_client ? ' · enviado pelo cliente' : ''}{l.client_visible ? '' : ' · oculto ao cliente'}</span><a href={l.url} target="_blank" rel="noopener noreferrer" className="block truncate underline">{l.label || l.url}</a></span>{canWrite && <TaskActionForm embedded={embedded} action={removeTaskLink.bind(null,id,l.id)} inlineAction={removeTaskLinkInline.bind(null,id,l.id)}><button className="text-xs text-muted hover:text-danger" aria-label="Remover link">remover</button></TaskActionForm>}</li>))}{!links?.length && <li className="text-muted">Nenhum link.</li>}</ul>
            {canWrite && <TaskActionForm embedded={embedded} action={addTaskLink.bind(null,id)} inlineAction={addTaskLinkInline.bind(null,id)} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]"><Field label="Link"><input type="url" name="url" required placeholder="https://…" className="input" /></Field><Field label="Tipo"><select name="kind" defaultValue="entrega" className="input"><option value="entrega">Entrega (arquivos finais)</option><option value="conteudo">Conteúdo do cliente</option><option value="referencia">Referência</option></select></Field><Field label="Nome"><input name="label" maxLength={120} className="input" placeholder="Pasta final" /></Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="client_visible" defaultChecked /> Visível ao cliente no portal</label><SubmitButton className="btn btn-sm" pendingText="…">Adicionar link</SubmitButton></TaskActionForm>}</section>
          <section className="card !p-4"><h2 className="mb-4 text-base font-semibold">Arquivos</h2>
            <ul className="mb-4 space-y-2 text-sm">{files?.map((f) => (<li key={f.id} className="flex items-center justify-between gap-2"><a className="truncate underline" href={`/projetos/tarefas/${id}/arquivo?f=${f.id}`} target="_blank" rel="noreferrer">{f.name}</a>{canWrite && <span className="flex shrink-0 items-center gap-2"><TaskActionForm embedded={embedded} action={toggleFileVisible.bind(null,id,f.id,!f.client_visible)} inlineAction={toggleFileVisibleInline.bind(null,id,f.id,!f.client_visible)}><button className={`badge ${f.client_visible ? 'bg-lime/40' : ''}`} title="Alternar visibilidade para o cliente">{f.client_visible ? 'visível ao cliente' : 'só equipe'}</button></TaskActionForm><TaskActionForm embedded={embedded} action={deleteTaskFile.bind(null,id,f.id)} inlineAction={deleteTaskFileInline.bind(null,id,f.id)}><button className="text-xs text-muted hover:text-danger">remover</button></TaskActionForm></span>}</li>))}{!files?.length && <li className="text-muted">Nenhum arquivo.</li>}</ul>
            {canWrite && <FileUploader taskId={id} />}</section>
        </>}
        history={<>
          <section className="card !p-4"><h2 className="mb-4 text-base font-semibold">Histórico de alterações</h2>
            <ol className="space-y-2.5 text-sm">{events?.map((e) => (<li key={e.id}><div className="text-xs text-muted">{dateTimeBR(e.created_at)} · {personName(one(e.actor), 'sistema')}</div><b>{EVT[e.kind] ?? e.kind}</b>{e.detail ? `: ${e.detail}` : ''}</li>))}</ol></section>
        </>}
        approval={<>
          <section className="card">
            <h2 className="text-base font-semibold">Andamento da produção</h2>
            <p className="mt-1 text-xs text-muted">A etapa atual e as fases até a entrega.</p>
            <div className="mt-4 space-y-2">
              {TASK_FLOW.map((stage,index)=>{
                const info=TASK_STATUS[stage];
                const current=stage===t.status;
                const currentIndex=TASK_FLOW.indexOf(t.status as typeof TASK_FLOW[number]);
                const finished=currentIndex>index;
                return <div key={stage} className={'flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] '+
                  (current?'border border-lime/45 bg-lime/10':'border border-transparent')}>
                  <span className={'grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-semibold '+
                    (current?'border-lime bg-lime text-black':finished?'border-lime/40 bg-lime/20':'border-line text-muted')}>
                    {finished?<CheckCircle2 className="h-3.5 w-3.5"/>:index+1}
                  </span>
                  <span className={current?'font-semibold':'text-muted'}>{info.label}</span>
                  {current && <span className="ml-auto shrink-0 text-[10px] font-medium text-muted">Atual</span>}
                </div>;
              })}
            </div>
            {t.status==='cancelada'&&<p className="mt-3 text-xs text-warn">Esta tarefa foi cancelada.</p>}
          </section>

        </>}
        comments={<>
          <section aria-label="Informações fixadas" className="rounded-2xl border border-line bg-subtle/55 p-4">
            <p className="text-[11px] font-semibold text-muted">Informações fixadas</p>
            <h3 className="mt-2 text-sm font-semibold">Briefing e materiais</h3>
            <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-muted">
              {t.briefing?.slice(0,280)||'Nenhum briefing interno fixado. Consulte a aba Descrição.'}
              {(t.briefing?.length??0)>280?'…':''}
            </p>
            {!!links?.length&&<div className="mt-3 flex flex-wrap gap-2">
              {links.filter(link=>/^https?:\/\//i.test(link.url)).slice(0,3).map(link=>
                <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1.5 text-[11px] font-semibold hover:border-lime/50">
                  <Link2 className="h-3.5 w-3.5 text-lime" aria-hidden/>
                  {link.label||'Material vinculado'}
                </a>)}
            </div>}
          </section>
          <section className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-semibold"><MessageCircle className="h-5 w-5" aria-hidden/>Conversas da tarefa</h2><span className="text-xs text-muted">{commentsError?'Histórico indisponível':(comments??[]).length+' comentários'}</span></div>
            <p className="text-xs text-muted">Suas mensagens ficam à direita, as demais à esquerda. Atividades do sistema aparecem em destaque na ordem em que ocorreram.</p>
            {commentsError?<p className="rounded-xl border border-line p-4 text-sm text-warn">Não foi possível carregar a conversa. Atualize a página.</p>:<div className="max-h-[min(62vh,680px)] overflow-y-auto overscroll-contain rounded-2xl"><CommentConversation comments={comments??[]} viewerId={profile.id}
              activities={(events??[]).map(event=>({
                id:event.id,created_at:event.created_at,actor:event.actor,
                description:event.kind==='criada'?'Criou a tarefa':event.kind==='status'
                  ?'Moveu a tarefa: '+(event.detail??'').split(' → ').map((status:string)=>TASK_STATUS[status]?.label??status).join(' → ')
                  :(EVT[event.kind]??event.kind)+(event.detail?': '+event.detail:'')
              }))}/></div>}
            {canWrite && <TaskActionForm embedded={embedded} action={addComment.bind(null,id)} inlineAction={addCommentInline.bind(null,id)} className="space-y-3 border-t border-line pt-3"><Field label="Nova mensagem"><textarea name="body" rows={3} required placeholder="Escreva uma mensagem…" className="input resize-y" aria-label="Mensagem da tarefa"/></Field><div className="flex flex-wrap items-center justify-between gap-3"><label className="flex items-start gap-2 text-xs text-muted"><input type="checkbox" name="client_visible" className="mt-0.5"/><span>Visível ao cliente no portal<span className="mt-0.5 flex items-center gap-1"><LockKeyhole className="h-3 w-3" aria-hidden/>Desmarcado: somente equipe</span></span></label><SubmitButton pendingText="Enviando…">Enviar mensagem</SubmitButton></div></TaskActionForm>}
          </section>

        </>}
        sidebar={<>
          <section aria-label="Atribuições da tarefa" className="card !p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[14px] font-semibold"><UsersRound className="h-4 w-4 text-lime" aria-hidden/>Atribuições</h2>
              <span className="rounded-md bg-subtle px-2 py-0.5 text-[10px] font-semibold text-muted">{team.length} pessoa(s)</span>
            </div>
            {team.length?<ul className="mt-3 space-y-2">
              {team.map(person=><li key={person.id} className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-subtle text-xs font-bold text-lime">
                  {person.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{person.name}</span>
                  <span className="block text-[10px] text-muted">{person.role==='Responsável'?'Responsável principal':'Colaborador'}</span>
                </span>
                {person.role==='Responsável'&&<span className="rounded-md border border-lime/30 px-1.5 py-0.5 text-[10px] font-semibold text-lime">Principal</span>}
              </li>)}
            </ul>:<p className="mt-3 text-xs text-muted">Atribua alguém à tarefa para definir quem acompanha a entrega.</p>}
            {canWrite&&<details className="mt-3 border-t border-line pt-3">
              <summary className="cursor-pointer text-xs font-semibold text-lime hover:underline">Editar atribuições</summary>
              <TaskActionForm embedded={embedded} action={saveTaskTeam.bind(null,id)}
                inlineAction={saveTaskTeamInline.bind(null,id)} className="mt-3 space-y-3">
                <AssigneePicker compact people={people??[]} selected={(coRows??[]).map(row=>row.user_id as string)}
                  primary={t.assignee_id} disabled={!canWrite}/>
                <SubmitButton className="btn btn-sm" pendingText="Salvando…">Salvar responsáveis</SubmitButton>
              </TaskActionForm>
            </details>}
          </section>

          <section aria-label="Dados principais da tarefa" className="card !p-4">
            <h2 className="mb-3 text-[14px] font-semibold">Detalhes da tarefa</h2>
            <dl className="space-y-2.5 text-[12px]">
              <div><dt className="text-muted">Cliente</dt>
                <dd className="mt-0.5 font-semibold">{one(proj?.clients)?.name??'Cliente não definido'}</dd></div>
              <div><dt className="text-muted">Tipo</dt>
                <dd className="mt-0.5 font-semibold">{t.category||t.area||'Não informado'}</dd></div>
              <div><dt className="text-muted">Projeto</dt>
                <dd className="mt-0.5 font-semibold">{proj?.name??'—'}</dd></div>
            </dl>
          </section>
          <section className="card !p-4">
            <h2 className="text-[14px] font-semibold">Etapa da tarefa</h2>
            <div className="mt-3"><span className={'inline-flex rounded-lg px-3 py-2 text-[12px] font-semibold '+st.tone}>{st.label}</span></div>
            {canWrite&&(profile.role==='admin'||!['entregue','cancelada'].includes(t.status))&&
              <TaskStageSelect key={id+':'+t.status} taskId={id} currentStatus={t.status}/>}
            {canWrite && next[t.status] && <div className="mt-4 space-y-2 border-t border-line pt-4">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Ações rápidas</h3>
              <div className="space-y-2 [&_form]:w-full [&_form_button]:w-full">{next[t.status]}</div>
              <p className="mt-2 text-[11px] leading-5 text-muted">As regras de aprovação são mantidas. Movimentações ficam registradas no histórico.</p>
            </div>}
            {(!canWrite||(profile.role!=='admin'&&['entregue','cancelada'].includes(t.status))) && <p className="mt-3 text-xs text-muted">
              {t.status==='entregue'?'Tarefa entregue e finalizada.':'Nenhuma movimentação disponível para seu perfil nesta etapa.'}
            </p>}
          </section>

          <section className="card !p-4">
            <h2 className="mb-4 text-[14px] font-semibold">Planejamento e progresso</h2>
            <dl className="space-y-3 text-[12px]">
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-2 text-muted"><CalendarDays className="h-4 w-4"/> Entrega</dt>
                <dd className={late?'font-semibold text-danger':'text-right font-medium'}>{dateBR(t.due_on)}{late?' · Atrasada':''}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted">Prioridade</dt>
                <dd className={'text-right font-semibold '+(PRIORITY[t.priority]?.tone??'')}>{PRIORITY[t.priority]?.label??t.priority}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted">Projeto</dt>
                <dd className="max-w-[58%] text-right font-medium">
                  {proj?.id?<Link href={'/projetos/'+proj.id} className="underline decoration-line underline-offset-2 hover:decoration-fg">{proj.name}</Link>:'—'}
                </dd>
              </div>
            </dl>
            <div className="mt-4 space-y-2 border-t border-line pt-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted">Progresso do checklist</span>
                <span className="font-semibold tabular-nums">{totalItems?`${completedItems}/${totalItems} · ${progressPercent}%`:'Sem etapas'}</span>
              </div>
              <div role="progressbar" aria-label="Progresso da tarefa"
                aria-valuenow={totalItems?progressPercent:0} aria-valuemin={0} aria-valuemax={100}
                className="h-2 overflow-hidden rounded-full bg-subtle">
                <div className="h-full rounded-full bg-lime" style={{width:progressPercent+'%'}}/>
              </div>
            </div>
            {canWrite&&<details className="mt-3 border-t border-line pt-3">
              <summary className="cursor-pointer text-xs font-semibold text-lime hover:underline">Alterar prazo ou prioridade</summary>
              <TaskActionForm embedded={embedded} action={saveTaskPlanning.bind(null,id)}
                inlineAction={saveTaskPlanningInline.bind(null,id)} className="mt-3 space-y-2.5">
                <Field label="Entrega"><input type="date" name="due_on" defaultValue={t.due_on??''} className="input" /></Field>
                <Field label="Prioridade"><select name="priority" defaultValue={t.priority} className="input">
                  {Object.entries(PRIORITY).map(([value,item])=><option key={value} value={value}>{item.label}</option>)}
                </select></Field>
                <SubmitButton className="btn btn-sm" pendingText="Salvando…">Salvar planejamento</SubmitButton>
              </TaskActionForm>
            </details>}
          </section>

          {tagsError||assignedTagsError
            ?<section className="card !p-4 text-xs text-warn">As tags ainda não estão disponíveis neste ambiente. Verifique a migração de banco.</section>
            :<TaskTagsCard taskId={id} tags={availableTags??[]} assignedIds={(taggedRows??[]).map(row=>row.tag_id as string)} canEdit={canWrite}/>}

          <TaskStopwatch taskId={id} loggedMinutes={totalMin} canEdit={canWrite}/>

          <section aria-label="Portal do cliente" className="card !p-4">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Building2 className="h-4 w-4 text-lime" aria-hidden/>Portal do cliente</h3>
            <p className="mt-2 text-xs font-semibold">{t.internal?'Somente equipe':portalVisible?'Visível no portal':'Liberada na tarefa; projeto não está visível'}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">A visualização também depende das configurações do projeto e das permissões do cliente.</p>
            {canManagePortal&&<TaskActionForm embedded={embedded}
              action={saveTaskVisibility.bind(null,id)} inlineAction={saveTaskVisibilityInline.bind(null,id)}
              className="mt-3 border-t border-line pt-3">
              <input type="hidden" name="visibility" value={t.internal?'portal':'interno'}/>
              <SubmitButton className="btn btn-sm !w-full"
                confirm={t.internal
                  ?'Liberar esta tarefa para o Portal do Cliente? O projeto também precisa estar visível.'
                  :'Restringir esta tarefa somente à equipe?'} pendingText="Salvando…">
                {t.internal?'Liberar no portal':'Restringir à equipe'}
              </SubmitButton>
            </TaskActionForm>}
          </section>

          <section aria-label="Resumo operacional da tarefa" className="card !p-4">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Sparkles className="h-4 w-4 text-lime" aria-hidden/>Resumo operacional</h3>
            <p className="mt-2 text-[12px] leading-5 text-muted">
              {totalItems?`${completedItems} de ${totalItems} etapas concluídas (${progressPercent}%).`:'Nenhuma etapa cadastrada.'}
              {late?' O prazo de entrega está atrasado.':t.due_on?' Entrega prevista para '+dateBR(t.due_on)+'.':' Ainda não há prazo definido.'}
            </p>
            {nextPending&&<p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-xs">
              <span className="block font-semibold">Próxima pendência</span>
              <span className="mt-1 block text-muted">{nextPending.text}</span>
            </p>}
            <p className="mt-2 text-[10px] text-muted">Resumo calculado a partir do checklist e do prazo atuais.</p>
          </section>

          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-[13px] font-semibold hover:bg-subtle/30">
              <span className="flex items-center gap-2"><UsersRound className="h-4 w-4 text-muted"/> Contatos e participantes do cliente</span>
              <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180"/>
            </summary>
            <div className="mt-2 space-y-3">

          <section className="card !p-4"><h2 className="mb-3 text-base font-semibold">Pessoas envolvidas</h2>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">Equipe Muvens</h3>
            <ul className="mb-5 space-y-2 text-sm">{team.map((p) => (<li key={p.id} className="flex items-center gap-2"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-fg text-[11px] font-bold text-lime">{p.name.trim().charAt(0).toUpperCase()}</span><span className="min-w-0 truncate">{p.name}</span><span className="ml-auto shrink-0 text-xs text-muted">{p.role}</span></li>))}{!team.length && <li className="text-muted">Nenhum responsável definido.</li>}</ul>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">Contatos de {one(proj?.clients)?.name ?? 'o cliente'}</h3>
            <ul className="space-y-3 text-sm">{myContacts.map((c) => (<li key={c.id} className="flex items-start gap-2"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-[11px] font-bold">{c.name.trim().charAt(0).toUpperCase()}</span>
              <span className="min-w-0"><span className="block truncate">{c.name}{c.role_title ? <span className="text-muted"> · {c.role_title}</span> : null}</span>
                <span className="block break-all text-xs text-muted">{c.email ? <a href={`mailto:${c.email}`} className="underline">{c.email}</a> : null}{c.email && c.phone ? ' · ' : ''}{c.phone ? <a href={`https://wa.me/${String(c.phone).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="underline">{c.phone}</a> : null}</span></span>
              {picked.has(c.id) && <span className="ml-auto shrink-0 rounded-full bg-lime/40 px-2 py-0.5 text-[11px] font-medium">Participa</span>}</li>))}
              {!myContacts.length && <li className="text-muted">Nenhum contato cadastrado. <Link href={`/clientes/${proj?.client_id}`} className="underline">Cadastrar contatos</Link></li>}
              {clientPeople.filter((n) => !myContacts.some((c) => c.name === n)).map((n) => (<li key={n} className="flex items-center gap-2"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-[11px] font-bold">{n.trim().charAt(0).toUpperCase()}</span><span className="min-w-0 truncate">{n}</span><span className="ml-auto shrink-0 text-xs text-muted">comentou</span></li>))}</ul></section>
          <TaskActionForm embedded={embedded} action={setTaskContacts.bind(null,id)} inlineAction={setTaskContactsInline.bind(null,id)} className="card !p-4"><h2 className="mb-1 text-base font-semibold">Quem participa desta tarefa</h2><p className="mb-3 text-xs text-muted">Marque os contatos de <Link href={`/clientes/${proj?.client_id}`} className="underline">{one(proj?.clients)?.name}</Link> que participam desta demanda (quem aprova, quem envia o conteúdo). O cliente vê nome e cargo no portal.</p>
            {!myContacts.length ? <p className="text-sm text-muted">Este cliente ainda não tem contatos cadastrados. <Link href={`/clientes/${proj?.client_id}`} className="underline">Cadastrar contatos</Link></p> : (
              <fieldset disabled={!canWrite} className="space-y-2">{myContacts.map((c) => (<label key={c.id} className="flex items-start gap-2 text-sm"><input type="checkbox" name="contact" value={c.id} defaultChecked={picked.has(c.id)} className="mt-1" /><span><b>{c.name}</b>{c.role_title ? <span className="text-muted"> · {c.role_title}</span> : null}
                <span className="block text-xs text-muted">{[c.email && <a key="m" href={`mailto:${c.email}`} className="underline">{c.email}</a>, c.phone && <a key="p" href={`https://wa.me/${String(c.phone).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="underline">{c.phone}</a>].filter(Boolean).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ' · ', x] : [x]), [])}</span></span></label>))}</fieldset>)}
            {canWrite && myContacts.length > 0 && <div className="mt-4"><SubmitButton className="btn btn-sm" pendingText="…">Salvar contatos</SubmitButton></div>}</TaskActionForm>

            </div>
          </details>


        </>}
      />
    </>
  );
}

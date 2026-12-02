'use client';

import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {
  AlignLeft,ArrowRight,CalendarClock,CalendarDays,CheckCircle2,CheckSquare,Clock3,
  ExternalLink,MessageCircle,RefreshCw,Send,X,
} from 'lucide-react';
import {EDITORIAL_STATES,editorialStatus} from '@/lib/editorial';
import {EditorialBriefingTabs,EditorialProgress} from './EditorialBriefingTabs';
import {listEditorialComments,postEditorialComment,type EditorialComment} from './editorial-comment-actions';
import type {EditorialBoardCard} from './EditorialKanban';
import {EditorialCommentThread} from './EditorialCommentThread';
import {EditorialProductionLink, type ProductionData} from './EditorialProductionLink';
import {EditorialOwnerPicker,type EditorialStaffMember} from './EditorialOwnerPicker';
import {editorialScheduleHref} from '@/lib/editorial-navigation';

type View='descricao'|'etapas'|'comentarios';
const NAV=[
  {key:'descricao' as const,label:'Descrição',Icon:AlignLeft},
  {key:'etapas' as const,label:'Etapas',Icon:CheckSquare},
  {key:'comentarios' as const,label:'Comentários',Icon:MessageCircle},
];
function date(iso:string|null){
  if(!iso)return 'Não definida';
  const parts=iso.split('-');
  return parts.length===3?parts[2]+'/'+parts[1]+'/'+parts[0]:'Não definida';
}

function Comments({activityId,enabled}:{activityId:string;enabled:boolean}){
  const [items,setItems]=useState<EditorialComment[]>([]);
  const [viewerId,setViewerId]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [draft,setDraft]=useState('');
  const [posting,setPosting]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [requested,setRequested]=useState(false);
  const end=useRef<HTMLDivElement|null>(null);

  async function load(){
    setLoading(true);
    setError('');
    try {
      const result=await listEditorialComments(activityId);
      if(result.ok){setItems(result.comments??[]);setViewerId(result.viewer_id??'');setLoaded(true);}
      else setError(result.message??'Não foi possível carregar os comentários.');
    }catch{setError('Não foi possível carregar os comentários agora.');}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(enabled&&!requested){setRequested(true);void load();}},[enabled,requested]);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!draft.trim()||posting)return;
    setPosting(true);
    setError('');
    const text=draft.trim();
    try{
      const result=await postEditorialComment(activityId,text);
      if(!result.ok)setError(result.message??'Não foi possível enviar o comentário.');
      else{
        setDraft('');
        await load();
        requestAnimationFrame(()=>end.current?.scrollIntoView({behavior:'smooth',block:'nearest'}));
      }
    }catch{setError('Não foi possível enviar o comentário. Tente novamente.');}
    finally{setPosting(false);}
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-[15px] font-semibold">Conversa sobre este conteúdo</h3>
        <p className="mt-1 text-xs leading-5 text-muted">Registre ajustes e decisões internas. Até 150 mensagens recentes, em ordem cronológica.</p>
      </div>
      <button type="button" aria-label="Atualizar comentários" disabled={loading||posting}
        onClick={()=>void load()}
        className="btn btn-sm inline-flex items-center gap-2 disabled:opacity-50">
        <RefreshCw className={'h-3.5 w-3.5 '+(loading?'animate-spin':'')} aria-hidden/>
        {loading?'Atualizando...':'Atualizar'}
      </button>
    </div>
    <div className="min-h-[160px]">
      {loading&&!loaded&&<p className="py-8 text-center text-sm text-muted">Carregando comentários...</p>}
      {error&&!loaded&&!loading&&<button type="button" className="btn btn-sm mx-auto block" onClick={()=>void load()}>Tentar novamente</button>}
      {loaded&&<EditorialCommentThread comments={items} viewerId={viewerId}/>}
      <div ref={end}/>
    </div>
    <form onSubmit={e=>void submit(e)} className="space-y-2">
      <label htmlFor={'comment-'+activityId} className="block text-xs font-semibold">Escrever comentário</label>
      <textarea id={'comment-'+activityId} value={draft} onChange={e=>setDraft(e.target.value)}
        rows={3} maxLength={4000} placeholder="Escreva sua atualização sobre este conteúdo..."
        className="input min-h-[90px] !w-full resize-y !text-sm" disabled={posting}/>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-muted tabular-nums">{draft.length}/4.000 caracteres</span>
        <button type="submit" disabled={posting||!draft.trim()}
          className="btn btn-primary inline-flex items-center gap-2 disabled:opacity-50">
          <Send className="h-3.5 w-3.5"/> {posting?'Enviando...':'Comentar'}
        </button>
      </div>
      {error&&<p role="alert" className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-warn">{error}</p>}
    </form>
  </div>;
}

export function EditorialDetailModal({
  card,production,people,assignmentReady,canEdit,saving,onMove,onClose,fullHref,
}:{
  card:EditorialBoardCard;
  production:ProductionData|null;
  people:EditorialStaffMember[];
  assignmentReady:boolean;
  canEdit:boolean;
  saving:boolean;
  onMove:(id:string,to:string)=>void;
  onClose:()=>void;
  fullHref:string;
}){
  const [tab,setTab]=useState<View>('descricao');
  const dialog=useRef<HTMLDivElement|null>(null);
  const tabs=useRef<Array<HTMLButtonElement|null>>([]);
  useEffect(()=>{
    const element=dialog.current;
    if(!element)return;
    element.focus();
    // Impede que Tab navegue para o Kanban atrás da janela de detalhes.
    const trapFocus=(event:KeyboardEvent)=>{
      if(event.key!=='Tab')return;
      const focusable=Array.from(element.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )).filter(node=>node.getClientRects().length>0&&node.getAttribute('aria-hidden')!=='true');
      if(!focusable.length){event.preventDefault();element.focus();return;}
      const first=focusable[0],last=focusable[focusable.length-1];
      const active=document.activeElement;
      if(event.shiftKey&&(active===first||!element.contains(active))){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&(active===last||!element.contains(active))){
        event.preventDefault();first.focus();
      }
    };
    document.addEventListener('keydown',trapFocus);
    return ()=>document.removeEventListener('keydown',trapFocus);
  },[]);
  return <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#080B08]/65 p-0 backdrop-blur-[3px] sm:p-3 lg:p-6"
    onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="editorial-full-title" tabIndex={-1}
      className="mx-auto flex h-[100dvh] w-full max-w-[1200px] flex-col overflow-hidden border border-line bg-surface shadow-[0_30px_110px_rgba(0,0,0,.35)] outline-none sm:h-[calc(100dvh-1.5rem)] sm:rounded-2xl lg:h-[calc(100dvh-3rem)]">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3 sm:px-7">
        <div className="flex min-w-0 items-center gap-2 text-[11px] font-medium text-muted">
          <span>Central de Marketing</span>
          <ArrowRight className="h-3 w-3"/>
          <span>Conteúdos</span>
          <ArrowRight className="h-3 w-3"/>
          <span className="truncate text-fg">Detalhes</span>
        </div>
        <button type="button" aria-label="Fechar e voltar ao Kanban" title="Fechar (Esc)"
          onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-subtle hover:text-fg">
          <X className="h-5 w-5"/>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
        <div className="grid min-h-full lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_325px]">
          <main className="min-w-0 lg:min-h-0 lg:overflow-y-auto">
            <div className="p-5 sm:p-7 lg:p-8">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted">
                <span className="rounded-full bg-[#DCEA1E]/20 px-3 py-1 text-fg">{editorialStatus(card.status).label}</span>
                <span>{card.format||'Conteúdo'}</span>
                {card.channel&&<><span>·</span><span>{card.channel}</span></>}
              </div>
              <h2 id="editorial-full-title" className="mt-3 max-w-[690px] break-words text-[23px] font-semibold leading-tight tracking-[-.03em] sm:text-[30px]">{card.title}</h2>
              <div role="tablist" aria-label="Seções do conteúdo" className="sticky top-0 z-10 mt-7 flex gap-1 rounded-xl border border-line bg-surface p-1.5 shadow-sm">
                {NAV.map((item,index)=><button key={item.key} type="button"
                  role="tab" id={'editorial-main-tab-'+item.key}
                  aria-controls={'editorial-main-panel-'+item.key}
                  aria-selected={tab===item.key}
                  tabIndex={tab===item.key?0:-1}
                  ref={node=>{tabs.current[index]=node;}}
                  onClick={()=>setTab(item.key)}
                  onKeyDown={event=>{
                    const next=event.key==='ArrowRight'?(index+1)%NAV.length:
                      event.key==='ArrowLeft'?(index-1+NAV.length)%NAV.length:
                        event.key==='Home'?0:event.key==='End'?NAV.length-1:-1;
                    if(next>=0){event.preventDefault();setTab(NAV[next].key);tabs.current[next]?.focus();}
                  }}
                  className={'flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-3 text-[12px] font-semibold transition sm:text-sm '+
                    (tab===item.key?'bg-[#DCEA1E] text-[#181C0C]':'text-muted hover:bg-subtle hover:text-fg')}>
                  <item.Icon aria-hidden className="h-4 w-4 shrink-0"/>
                  <span className="truncate">{item.label}</span>
                </button>)}
              </div>
              <div id="editorial-main-panel-descricao" role="tabpanel" aria-labelledby="editorial-main-tab-descricao"
                hidden={tab!=='descricao'} className="pt-5">
                {tab==='descricao'&&<EditorialBriefingTabs mode="briefing" description={card.description} cta={card.cta}
                  destination={card.destination_url} activityId={card.id}/>}
              </div>
              <div id="editorial-main-panel-etapas" role="tabpanel" aria-labelledby="editorial-main-tab-etapas"
                hidden={tab!=='etapas'} className="pt-6">
                {tab==='etapas'&&<EditorialBriefingTabs mode="steps" description={card.description} cta={card.cta}
                  destination={card.destination_url} activityId={card.id}/>}
              </div>
              <div id="editorial-main-panel-comentarios" role="tabpanel" aria-labelledby="editorial-main-tab-comentarios"
                hidden={tab!=='comentarios'} className="pt-6">
                {tab==='comentarios'&&<Comments activityId={card.id} enabled={tab==='comentarios'}/>}
              </div>
            </div>
          </main>
          <aside aria-label="Etapa e detalhes do conteúdo"
            className="min-w-0 border-t border-line bg-subtle/40 px-5 py-6 sm:px-7 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-t-0">
            <h3 className="mb-5 text-[14px] font-semibold">Detalhes do conteúdo</h3>
            <div className="space-y-5">
              <div>
                <label htmlFor={'stage-'+card.id} className="block text-[11px] font-semibold text-muted">Etapa de produção</label>
                {canEdit?<select id={'stage-'+card.id} value={card.status}
                  onChange={e=>onMove(card.id,e.target.value)} disabled={saving}
                  className="input mt-2 !w-full !py-2.5 !text-sm">
                  {EDITORIAL_STATES.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
                </select>:<p className="mt-2 text-sm font-medium">{editorialStatus(card.status).label}</p>}
                <p className="mt-1 text-[11px] leading-5 text-muted">Alterar a etapa não agenda nem publica o conteúdo.</p>
              </div>
              <EditorialOwnerPicker
                activityId={card.id} ownerId={card.editorial_owner_id}
                people={people} canEdit={canEdit} available={assignmentReady}/>
              {card.status==='entregue'&&<div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs text-muted">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500"/>
                Finalizado e entregue. Continua disponível no histórico.
              </div>}
              <div className="border-t border-line pt-4">
                <span className="flex items-center gap-2 text-[11px] font-semibold text-muted"><CalendarDays className="h-4 w-4"/> Data prevista</span>
                <p className="mt-2 text-[14px] font-medium">{date(card.planned_on)}</p>
                {card.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1]&&
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><Clock3 className="h-3.5 w-3.5"/>
                    {card.description.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1]} (Brasília)
                  </p>}
              </div>
              <div className="border-t border-line pt-4">
                <span className="text-[11px] font-semibold text-muted">Formato</span>
                <p className="mt-2 text-[14px] font-medium">{card.format||'Não informado'}</p>
              </div>
              <div className="border-t border-line pt-4">
                <span className="text-[11px] font-semibold text-muted">Progresso</span>
                <EditorialProgress description={card.description}/>
              </div>
              {card.cta&&<div className="border-t border-line pt-4">
                <span className="text-[11px] font-semibold text-muted">CTA / palavra-chave</span>
                <p className="mt-2 break-words text-[13px]">{card.cta}</p>
              </div>}
              {card.destination_url&&<div className="border-t border-line pt-4">
                <span className="text-[11px] font-semibold text-muted">URL de destino</span>
                <a href={card.destination_url} target="_blank" rel="noopener noreferrer"
                  className="mt-2 flex items-center gap-1.5 break-all text-[12px] font-medium underline underline-offset-2">
                  Abrir link <ExternalLink className="h-3.5 w-3.5 shrink-0"/>
                </a>
              </div>}
            </div>
            <EditorialProductionLink key={card.id} activityId={card.id} linkedId={card.task_id} production={production} canEdit={canEdit}/>
            {card.status==='aprovado'&&card.channel?.toLowerCase()==='instagram'&&
              <Link href={editorialScheduleHref(card.id)}
                className="btn mt-6 inline-flex w-full items-center justify-center gap-2">
                <CalendarClock className="h-4 w-4" aria-hidden/> Ver preparação da publicação
              </Link>}
            <Link href={fullHref} className="btn btn-primary mt-4 inline-flex w-full items-center justify-center gap-2">
              Editar briefing completo <ArrowRight className="h-4 w-4"/>
            </Link>
            <p className="mt-2 text-center text-[11px] leading-5 text-muted">Abre a edição completa sem perder o conteúdo.</p>
          </aside>
        </div>
      </div>
    </div>
  </div>;
}

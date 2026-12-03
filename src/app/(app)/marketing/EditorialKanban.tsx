'use client';

import {useEffect,useRef,useState} from 'react';
import type {DragEvent,MouseEvent} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {editorialScheduleHref} from '@/lib/editorial-navigation';
import {CalendarClock,CalendarDays,ChevronLeft,ChevronRight,Clapperboard,Columns3,Copy,GripVertical,Image as ImageIcon,MoveRight,Pause,Search,UserRound} from 'lucide-react';
import {EDITORIAL_STATES,editorialStatus} from '@/lib/editorial';
import {EditorialProgress} from './EditorialBriefingTabs';
import {moveEditorialCard} from './editorial-actions';
import {EditorialDetailModal} from './EditorialDetailModal';
import type {ProductionData} from './EditorialProductionLink';
import type {EditorialStaffMember} from './EditorialOwnerPicker';

export type EditorialBoardCard={
  id:string;title:string;channel:string|null;format:string|null;status:string;
  planned_on:string|null;description:string|null;cta:string|null;destination_url:string|null;
  task_id:string|null;editorial_owner_id:string|null;
};
const COLORS:Record<string,string>={
  ideia:'#93999D',planejado:'#5F93DE',em_producao:'#DDA345',
  em_revisao:'#A783D8',aprovado:'#A4C827',entregue:'#A4AAA9',pausado:'#87919A'
};
const isStage=(v:string)=>EDITORIAL_STATES.some(s=>s.value===v);
const formatDate=(iso:string|null)=>iso?iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4):'Sem data';
const formatTime=(description:string|null)=>description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1];
function FormatIcon({format}:{format:string|null}){
  const Icon=/reels|video|vídeo/i.test(format??'')?Clapperboard:/carrossel/i.test(format??'')?Copy:ImageIcon;
  return <Icon className="h-3.5 w-3.5" aria-hidden="true"/>;
}
function detailsUrl(brand:string,month:string,id:string,format?:string){
  const params=new URLSearchParams({brand,tab:'calendar',month,view:'kanban',selected:id});
  if(format)params.set('format',format);
  return '/marketing?'+params+'#editorial-detail';
}

export function EditorialKanban({initialCards,brand,month,format,canEdit,production,people,assignmentReady}:{
  initialCards:EditorialBoardCard[];brand:string;month:string;format?:string;canEdit:boolean;
  production:ProductionData|null;people:EditorialStaffMember[];assignmentReady:boolean;
}){
  const router=useRouter();
  const [cards,setCards]=useState(initialCards);
  const [search,setSearch]=useState('');
  const [ownerFilter,setOwnerFilter]=useState('all');
  const [showPaused,setShowPaused]=useState(false);
  const [dragging,setDragging]=useState<string|null>(null);
  const [dropStage,setDropStage]=useState<string|null>(null);
  const [saving,setSaving]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [scrollLeft,setScrollLeft]=useState(false);
  const [scrollRight,setScrollRight]=useState(false);
  const board=useRef<HTMLDivElement|null>(null);
  const sourceId=useRef<string|null>(null);
  const pending=useRef(false);
  const previousFocus=useRef<HTMLElement|null>(null);

  useEffect(()=>{setCards(initialCards);},[initialCards]);
  const pausedCount=cards.filter(x=>x.status==='pausado').length;
  const columns=[
    ...EDITORIAL_STATES.filter(s=>s.value!=='entregue'&&(s.value!=='pausado'||showPaused)),
    ...[...new Set(cards.map(x=>x.status))].filter(s=>!isStage(s)).map(s=>editorialStatus(s)),
    ...EDITORIAL_STATES.filter(s=>s.value==='entregue')
  ];
  const query=search.trim().toLocaleLowerCase('pt-BR');
  const visible=cards.filter(x=>{
    const matchesSearch=!query||[x.title,x.channel,x.format,formatDate(x.planned_on)]
      .some(value=>value?.toLocaleLowerCase('pt-BR').includes(query));
    const matchesOwner=ownerFilter==='all'||(ownerFilter==='unassigned'
      ?!x.editorial_owner_id:x.editorial_owner_id===ownerFilter);
    return matchesSearch&&matchesOwner;
  });
  const selected=cards.find(x=>x.id===selectedId);

  function updateArrows(){
    const element=board.current;
    if(!element)return;
    setScrollLeft(element.scrollLeft>5);
    setScrollRight(element.scrollLeft+element.clientWidth<element.scrollWidth-5);
  }
  useEffect(()=>{
    updateArrows();
    const element=board.current;
    if(!element)return;
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(updateArrows):null;
    observer?.observe(element);
    return ()=>observer?.disconnect();
  },[showPaused,cards.length]);

  useEffect(()=>{
    if(!selectedId)return;
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setSelectedId(null);};
    window.addEventListener('keydown',onKey);
    const old=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{
      window.removeEventListener('keydown',onKey);
      document.body.style.overflow=old;
      previousFocus.current?.focus();
    };
  },[selectedId]);

  async function move(id:string,to:string){
    const card=cards.find(x=>x.id===id);
    if(!canEdit||!card||!isStage(card.status)||!isStage(to)||card.status===to||pending.current)return;
    pending.current=true;
    setSaving(id);
    setNotice('');
    const from=card.status;
    setCards(prev=>prev.map(x=>x.id===id?{...x,status:to}:x));
    if(to==='pausado')setShowPaused(true);
    try{
      const res=await moveEditorialCard(id,from,to);
      if(!res.ok){
        setCards(prev=>prev.map(x=>x.id===id?{...x,status:from}:x));
        setNotice(res.message??'Não foi possível salvar a etapa.');
      }else{
        setNotice('Conteúdo movido para '+editorialStatus(to).label+'.');
        router.refresh();
      }
    }catch{
      setCards(prev=>prev.map(x=>x.id===id?{...x,status:from}:x));
      setNotice('A conexão falhou. O card voltou à etapa anterior.');
    }finally{
      pending.current=false;
      setSaving(null);
    }
  }
  function startDrag(e:DragEvent<HTMLElement>,id:string){
    if(!canEdit||pending.current){e.preventDefault();return;}
    sourceId.current=id;
    setDragging(id);
    e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain',id);
  }
  function dragOver(e:DragEvent<HTMLElement>,status:string){
    if(!canEdit||!sourceId.current||!isStage(status))return;
    e.preventDefault();
    e.dataTransfer.dropEffect='move';
    setDropStage(status);
    const el=board.current;
    if(el){
      const box=el.getBoundingClientRect();
      if(e.clientX<box.left+80)el.scrollLeft-=30;
      else if(e.clientX>box.right-80)el.scrollLeft+=30;
    }
  }
  function clearDrag(){sourceId.current=null;setDragging(null);setDropStage(null);}
  function drop(e:DragEvent<HTMLElement>,status:string){
    e.preventDefault();
    const id=sourceId.current;
    clearDrag();
    if(id)void move(id,status);
  }
  function open(e:MouseEvent<HTMLButtonElement>,id:string){
    previousFocus.current=e.currentTarget;
    setSelectedId(id);
  }

  return <section aria-label="Quadro editorial" className="mb-5 rounded-2xl border border-line bg-surface p-3 sm:p-4">
    <header className="mb-4 flex flex-wrap items-center gap-2">
      <div className="mr-auto">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold"><Columns3 className="h-4 w-4 text-muted"/> Conteúdos por etapa
          <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] text-muted">{cards.length}</span>
        </h3>
        <p className="mt-1 text-[11px] text-muted">{canEdit?'Arraste cartões para mudar de etapa; use “Mover” no celular.':'Clique em um cartão para ver os detalhes.'}</p>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Colunas anteriores" disabled={!scrollLeft} onClick={()=>board.current?.scrollBy({left:-300,behavior:'smooth'})}
          className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30"><ChevronLeft className="h-4 w-4"/></button>
        <button type="button" aria-label="Próximas colunas" disabled={!scrollRight} onClick={()=>board.current?.scrollBy({left:300,behavior:'smooth'})}
          className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30"><ChevronRight className="h-4 w-4"/></button>
      </div>
    </header>

    <div className="mb-4 flex flex-wrap items-center gap-2">
      <label className="relative min-w-[185px] flex-1 sm:max-w-[320px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"/>
        <input type="search" aria-label="Buscar conteúdo" value={search} onChange={e=>setSearch(e.target.value)}
          placeholder="Buscar conteúdo..." className="input !py-2 !pl-9 !text-xs"/>
      </label>
      <button type="button" aria-pressed={showPaused} onClick={()=>setShowPaused(x=>!x)}
        className={'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-subtle '+
          (showPaused?'border-fg/40 bg-subtle':'border-line')}>
        <Pause className="h-3.5 w-3.5"/> {showPaused?'Ocultar pausados':'Pausados'} ({pausedCount})
      </button>
      {assignmentReady&&<select aria-label="Filtrar por responsável editorial"
        value={ownerFilter} onChange={e=>setOwnerFilter(e.target.value)}
        className="input !w-auto !min-w-[180px] !py-2 !text-xs">
        <option value="all">Todos os responsáveis</option>
        <option value="unassigned">Sem responsável</option>
        {people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
      </select>}
      {(search||ownerFilter!=='all')&&<button type="button" className="text-xs text-muted underline"
        onClick={()=>{setSearch('');setOwnerFilter('all');}}>Limpar filtros</button>}
    </div>

    <div ref={board} onScroll={updateArrows} aria-label="Colunas do quadro"
      className="min-w-0 snap-x snap-proximity overflow-x-auto overscroll-x-contain pb-3">
      <div className="flex min-w-max items-start gap-2.5">
        {columns.map(stage=>{
          const contents=visible.filter(c=>c.status===stage.value);
          const focused=dropStage===stage.value&&!!dragging;
          const completed=stage.value==='entregue';
          return <section key={stage.value} aria-label={stage.label+' — '+contents.length+' conteúdos'}
            onDragOver={e=>dragOver(e,stage.value)} onDrop={e=>drop(e,stage.value)}
            className={'w-[252px] shrink-0 snap-start rounded-xl border p-2.5 transition-colors sm:w-[265px] '+
              (focused?'border-[#9BB826] bg-[#DCEA1E]/15 ring-2 ring-[#DCEA1E]/30':completed?'border-line/60 bg-subtle/25 opacity-60 hover:opacity-100 focus-within:opacity-100':'border-line bg-subtle/50')}>
            <div className="mb-3 flex items-center justify-between gap-2 px-1 py-1">
              <h4 className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{backgroundColor:COLORS[stage.value]??'#888'}}/>
                <span className="truncate">{stage.label}</span>
              </h4>
              <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">{contents.length}</span>
            </div>
            {completed&&<p className="mb-2 px-1 text-[10px] leading-4 text-muted">Finalizados e entregues · apenas histórico</p>}
            <div className="max-h-[min(62vh,610px)] min-h-[125px] space-y-2 overflow-y-auto overscroll-contain pr-0.5">
              {contents.map(c=><article key={c.id}
                draggable={canEdit&&isStage(c.status)&&!saving}
                onDragStart={e=>startDrag(e,c.id)} onDragEnd={clearDrag}
                className={'rounded-xl border bg-surface p-3 shadow-sm transition '+
                  (dragging===c.id?'border-[#9BB826] opacity-40':'border-line hover:border-fg/30 hover:shadow-md')+
                  (canEdit&&isStage(c.status)?' cursor-grab active:cursor-grabbing':'')}>
                <div className="flex items-start gap-1.5">
                  {canEdit&&isStage(c.status)&&<GripVertical className="mt-1 h-4 w-4 shrink-0 text-muted/55" aria-hidden/>}
                  <button type="button" onClick={e=>open(e,c.id)}
                    className="min-w-0 flex-1 break-words text-left text-[12.5px] font-semibold leading-5 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
                    {c.title}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-muted">
                  <span className="inline-flex items-center gap-1 rounded bg-subtle px-1.5 py-1">
                    <FormatIcon format={c.format}/>{c.format||'Post'}</span>
                  <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3"/>{formatDate(c.planned_on)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className={'inline-flex min-w-0 max-w-full items-center gap-1 rounded-full border px-2 py-1 text-[10px] '+
                    (c.editorial_owner_id?'border-lime/30 bg-lime/10 text-fg':'border-line bg-subtle text-muted')}
                    title="Responsável editorial">
                    <UserRound className="h-3 w-3 shrink-0" aria-hidden/>
                    <span className="truncate">{c.editorial_owner_id
                      ?people.find(person=>person.id===c.editorial_owner_id)?.name??'Integrante indisponível'
                      :'Sem responsável'}</span>
                  </span>
                  {c.task_id&&<span className="inline-flex items-center gap-1 rounded-full border border-lime/30 bg-lime/10 px-2 py-1 text-[10px] text-fg">Tarefa vinculada</span>}
                </div>
                <EditorialProgress description={c.description}/>
                {c.status==='aprovado'&&c.channel?.toLowerCase()==='instagram'&&
                  <Link href={editorialScheduleHref(c.id)}
                    onDragStart={event=>event.stopPropagation()}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-lime/30 bg-lime/10 px-2 py-1.5 text-[11px] font-semibold text-fg hover:bg-lime/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden/> Ver agendamento
                  </Link>}
                {canEdit&&isStage(c.status)&&<details className="mt-3 border-t border-line pt-2">
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] text-muted hover:text-fg">
                    <MoveRight className="h-3.5 w-3.5"/> Mover para...
                  </summary>
                  <select aria-label={'Mover '+c.title+' para etapa'} value={c.status} disabled={!!saving}
                    onChange={e=>void move(c.id,e.target.value)}
                    className="input mt-2 !w-full !py-1.5 !text-xs">
                    {EDITORIAL_STATES.map(s=><option value={s.value} key={s.value}>{s.label}</option>)}
                  </select>
                </details>}
                {saving===c.id&&<p className="mt-2 text-[11px] text-muted">Salvando...</p>}
              </article>)}
              {!contents.length&&<div className={'grid min-h-[108px] place-items-center rounded-lg border border-dashed p-3 text-center text-xs '+
                (focused?'border-[#9BB826] text-fg':'border-line text-muted')}>
                {focused?'Solte o conteúdo aqui':search?'Sem resultados nesta etapa':'Arraste um cartão para cá'}
              </div>}
            </div>
          </section>;
        })}
      </div>
    </div>
    <p className="mt-1 text-[11px] text-muted">Role lateralmente ou use as setas. Cada coluna rola verticalmente, sem alongar toda a página.</p>
    <p role="status" aria-live="polite" className={'mt-2 min-h-5 text-xs '+(notice.startsWith('Conteúdo movido')?'text-ok':'text-warn')}>{notice}</p>

    {selected&&<EditorialDetailModal
      key={selected.id}
      card={selected}
      production={production}
      people={people}
      assignmentReady={assignmentReady}
      canEdit={canEdit}
      saving={!!saving}
      onMove={(id,to)=>void move(id,to)}
      onClose={()=>setSelectedId(null)}
      fullHref={detailsUrl(brand,month,selected.id,format)}
    />}
  </section>;
}

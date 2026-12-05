'use client';

import {useEffect,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {Clock3,Pause,Play,RotateCcw,Save} from 'lucide-react';
import {logTimeInline,recordTaskActivity} from './actions';
import {readable,elapsedAt,normalizeTimer,type TimerState} from '@/lib/projects/task-timer';

const EVENT='muvens:task-timer-change';
const EMPTY:TimerState={elapsed:0,startedAt:null,registeringUntil:0};
function read(key:string):TimerState{
  try{return normalizeTimer(JSON.parse(window.sessionStorage.getItem(key)??'null'),Date.now());}catch{return EMPTY;}
}

/** Card e ficha compartilham o mesmo relógio nesta aba, inclusive dentro do iframe da ficha. */
export function TaskStopwatch({taskId,loggedMinutes,canEdit,compact=false}:{
  taskId:string;loggedMinutes:number;canEdit:boolean;compact?:boolean;
}){
  const router=useRouter();
  const key='muvens:task-timer:'+taskId;
  const [timer,setTimer]=useState<TimerState>(EMPTY);
  const [tick,setTick]=useState(0);
  const [hydrated,setHydrated]=useState(false);
  const [pending,startTransition]=useTransition();
  const [feedback,setFeedback]=useState('');
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const sync=()=>{setTimer(read(key));setTick(Date.now());};
    const local=(event:Event)=>{if((event as CustomEvent<string>).detail===key)sync();};
    const external=(event:StorageEvent)=>{if(event.key===key||event.key===null)sync();};
    sync();setHydrated(true);
    window.addEventListener(EVENT,local);
    window.addEventListener('storage',external);
    return()=>{window.removeEventListener(EVENT,local);window.removeEventListener('storage',external);};
  },[key]);
  useEffect(()=>{
    if(timer.startedAt===null&&!timer.registeringUntil)return;
    const interval=window.setInterval(()=>setTick(Date.now()),500);
    return()=>window.clearInterval(interval);
  },[timer.startedAt,timer.registeringUntil]);
  function write(next:TimerState){
    setTimer(next);setTick(Date.now());
    try{window.sessionStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new CustomEvent(EVENT,{detail:key}));}
    catch{/* o relógio permanece nesta instância se o storage estiver indisponível */}
  }
  function latest(){try{return window.sessionStorage.getItem(key)!==null?read(key):timer;}catch{return timer;}}
  const duration=elapsedAt(timer,tick);
  const locked=pending||timer.registeringUntil>tick;
  function activity(kind:'cronometro_iniciado'|'cronometro_pausado'){
    void recordTaskActivity(taskId,kind).then(r=>{if(!r.ok){setFailed(true);setFeedback(r.message);}else router.refresh();}).catch(()=>{setFailed(true);setFeedback('Não foi possível registrar a atividade.');});
  }
  function start(){
    const now=Date.now(),current=latest();
    if(!canEdit||current.startedAt!==null||current.registeringUntil>now||current.elapsed>=86400000)return;
    setFeedback('');write({...current,startedAt:now});activity('cronometro_iniciado');
  }
  function pause(){
    const now=Date.now(),current=latest();
    if(!canEdit||current.startedAt===null||current.registeringUntil>now)return;
    write({...current,elapsed:elapsedAt(current,now),startedAt:null});activity('cronometro_pausado');
  }
  function reset(){
    const now=Date.now(),current=latest();
    if(!canEdit||current.startedAt!==null||current.registeringUntil>now)return;
    write(EMPTY);setFeedback('');
  }
  function register(){
    const now=Date.now(),current=latest(),ms=elapsedAt(current,now);
    if(!canEdit||pending||current.registeringUntil>now||ms<=0)return;
    const minutes=Math.ceil(ms/60000),hh=Math.floor(minutes/60),mm=minutes%60;
    const fd=new FormData();
    fd.set('duration',hh+':'+String(mm).padStart(2,'0'));
    fd.set('worked_on',new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date(now)));
    fd.set('note','Cronômetro da tarefa');
    const paused={elapsed:ms,startedAt:null,registeringUntil:0};
    // Impede dois registros simultâneos do mesmo relógio no card e na ficha.
    write({...paused,registeringUntil:now+120000});
    setFeedback('');setFailed(false);
    startTransition(async()=>{
      try{
        const result=await logTimeInline(taskId,fd);
        setFailed(!result.ok);setFeedback(result.message);
        write(result.ok?EMPTY:paused);
        if(result.ok)router.refresh();
      }catch{
        write(paused);setFailed(true);setFeedback('Falha ao registrar. O tempo permanece salvo nesta aba.');
      }
    });
  }
  const buttons=canEdit&&<div className={'flex flex-wrap gap-1.5 '+(compact?'':'mt-3')}>
    {timer.startedAt===null?<button type="button" onClick={start} disabled={!hydrated||locked||duration>=86400000}
      aria-label={duration>0?'Continuar cronômetro':'Iniciar cronômetro'} title={duration>0?'Continuar':'Iniciar'} className="btn btn-sm btn-primary"><Play className="h-3.5 w-3.5" aria-hidden/>{!compact&&(duration>0?'Continuar':'Iniciar')}</button>
    :<button type="button" onClick={pause} disabled={locked} aria-label="Pausar cronômetro" title="Pausar" className="btn btn-sm"><Pause className="h-3.5 w-3.5" aria-hidden/>{!compact&&'Pausar'}</button>}
    <button type="button" onClick={register} disabled={!hydrated||locked||duration===0} aria-label="Registrar horas" title="Registrar horas" className="btn btn-sm"><Save className="h-3.5 w-3.5" aria-hidden/>{!compact&&(locked?'Registrando…':'Registrar')}</button>
    {!compact&&<button type="button" onClick={reset} disabled={locked||timer.startedAt!==null||duration===0}
      title="Zerar tempo ainda não registrado" aria-label="Zerar cronômetro" className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted disabled:opacity-30"><RotateCcw className="h-3.5 w-3.5"/></button>}
  </div>;
  const registered='Registrado: '+Math.floor(loggedMinutes/60)+'h'+String(loggedMinutes%60).padStart(2,'0');
  if(compact)return <section aria-label="Cronômetro da tarefa" className="relative z-10 mt-2 rounded-lg border border-line bg-surface p-2" onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} draggable={false}>
    <div className="flex flex-wrap items-center justify-between gap-1"><span className="flex items-center gap-1 font-mono text-xs font-semibold tabular-nums" aria-live="off"><Clock3 className="h-3.5 w-3.5 text-lime"/>{readable(duration)}</span>{buttons}</div>
    <p className="mt-1 text-[10px] text-muted">{registered}</p>
    {feedback&&<p role={failed?'alert':'status'} className={'mt-1 text-[10px] '+(failed?'text-warn':'text-lime')}>{feedback}</p>}
  </section>;
  return <section aria-label="Cronômetro da tarefa" className="card !p-4">
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Clock3 className="h-4 w-4 text-lime" aria-hidden/>Cronômetro</h3>
      <span className="text-[11px] text-muted">{registered}</span>
    </div>
    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-wider" aria-live="off">{readable(duration)}</p>
    {buttons}
    <p className="mt-2 text-[11px] leading-5 text-muted">O cronômetro funciona nesta aba e no card; nada é lançado automaticamente. Use Registrar para salvar nas horas da tarefa.</p>
    {feedback&&<p role={failed?'alert':'status'} className={'mt-2 text-xs '+(failed?'text-warn':'text-lime')}>{feedback}</p>}
  </section>;
}

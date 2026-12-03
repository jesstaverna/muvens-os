'use client';

import {useEffect,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {Clock3,Pause,Play,RotateCcw,Save} from 'lucide-react';
import {logTimeInline} from './actions';

function readable(ms:number){
  const seconds=Math.floor(Math.max(0,ms)/1000);
  const hours=String(Math.floor(seconds/3600)).padStart(2,'0');
  const minutes=String(Math.floor(seconds%3600/60)).padStart(2,'0');
  const secs=String(seconds%60).padStart(2,'0');
  return hours+':'+minutes+':'+secs;
}

/** Cronômetro local do navegador. O tempo só é lançado ao clicar em Registrar. */
export function TaskStopwatch({taskId,loggedMinutes,canEdit}:{
  taskId:string;loggedMinutes:number;canEdit:boolean;
}){
  const router=useRouter();
  const storageKey='muvens:task-timer:'+taskId;
  const [base,setBase]=useState(0);
  const [startedAt,setStartedAt]=useState<number|null>(null);
  const [tick,setTick]=useState(0);
  const [hydrated,setHydrated]=useState(false);
  const [pending,startTransition]=useTransition();
  const [feedback,setFeedback]=useState('');
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    try{
      const raw=window.sessionStorage.getItem(storageKey);
      if(raw){
        const item=JSON.parse(raw) as {elapsed?:number;startedAt?:number|null};
        if(Number.isFinite(item.elapsed)&&item.elapsed!>=0)setBase(Math.min(item.elapsed!,86400000));
        if(item.startedAt&&Number.isFinite(item.startedAt)&&item.startedAt<=Date.now()){
          setStartedAt(item.startedAt);
        }
      }
    }catch{/* sem storage persistente */}
    setHydrated(true);
  },[storageKey]);
  useEffect(()=>{
    if(!hydrated)return;
    try{window.sessionStorage.setItem(storageKey,JSON.stringify({elapsed:base,startedAt}));}
    catch{/* sem storage persistente */}
  },[storageKey,base,startedAt,hydrated]);
  useEffect(()=>{
    if(startedAt===null)return;
    const timer=window.setInterval(()=>setTick(Date.now()),500);
    return()=>window.clearInterval(timer);
  },[startedAt]);
  const elapsed=Math.max(0,base+(startedAt===null?0:(tick||Date.now())-startedAt));
  const duration=Math.min(86400000,elapsed);
  function start(){
    setFeedback('');
    if(startedAt===null){setTick(Date.now());setStartedAt(Date.now());}
  }
  function pause(){
    if(startedAt===null)return;
    setBase(duration);setStartedAt(null);
  }
  function reset(){
    if(startedAt!==null)return;
    setBase(0);setFeedback('');
    try{window.sessionStorage.removeItem(storageKey);}catch{}
  }
  function register(){
    const ms=duration;
    if(!canEdit||pending||ms<=0||ms>86400000)return;
    // Arredonda para cima para um lançamento mínimo de um minuto.
    const minutes=Math.ceil(ms/60000);
    const hh=Math.floor(minutes/60),mm=minutes%60;
    const fd=new FormData();
    fd.set('duration',hh+':'+String(mm).padStart(2,'0'));
    fd.set('worked_on',new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date()));
    fd.set('note','Cronômetro da tarefa');
    if(startedAt!==null)pause();
    setFeedback('');setFailed(false);
    startTransition(async()=>{
      try{
        const result=await logTimeInline(taskId,fd);
        setFailed(!result.ok);setFeedback(result.message);
        if(result.ok){
          setBase(0);setStartedAt(null);
          try{window.sessionStorage.removeItem(storageKey);}catch{}
          router.refresh();
        }
      }catch{
        setFailed(true);setFeedback('Falha ao registrar o tempo. O cronômetro continua salvo nesta aba.');
      }
    });
  }

  return <section aria-label="Cronômetro da tarefa" className="card !p-4">
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Clock3 className="h-4 w-4 text-lime" aria-hidden/>Cronômetro</h3>
      <span className="text-[11px] text-muted">Registrado: {Math.floor(loggedMinutes/60)}h{String(loggedMinutes%60).padStart(2,'0')}</span>
    </div>
    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-wider" aria-live="off">{readable(duration)}</p>
    {canEdit&&<div className="mt-3 flex flex-wrap gap-1.5">
      {startedAt===null?<button type="button" onClick={start} disabled={pending||duration>=86400000}
        className="btn btn-sm btn-primary"><Play className="h-3.5 w-3.5" aria-hidden/>{duration>0?'Continuar':'Iniciar'}</button>
      :<button type="button" onClick={pause} disabled={pending} className="btn btn-sm"><Pause className="h-3.5 w-3.5" aria-hidden/>Pausar</button>}
      <button type="button" onClick={register} disabled={pending||duration===0}
        className="btn btn-sm"><Save className="h-3.5 w-3.5" aria-hidden/>{pending?'Registrando…':'Registrar'}</button>
      <button type="button" onClick={reset} disabled={pending||startedAt!==null||duration===0}
        title="Zerar tempo ainda não registrado" aria-label="Zerar cronômetro"
        className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted disabled:opacity-30"><RotateCcw className="h-3.5 w-3.5"/></button>
    </div>}
    <p className="mt-2 text-[11px] leading-5 text-muted">O cronômetro funciona nesta aba; nada é lançado automaticamente. Use Registrar para salvar nas horas da tarefa.</p>
    {feedback&&<p role={failed?'alert':'status'} className={'mt-2 text-xs '+(failed?'text-warn':'text-lime')}>{feedback}</p>}
  </section>;
}

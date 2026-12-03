'use client';

import {useState} from 'react';
import {CalendarClock,FilePenLine,ShieldCheck} from 'lucide-react';
import {SubmitButton} from '@/components/SubmitButton';
import {updatePreparedPublication} from './prepared-edit-actions';

type Mode='manual'|'automatic';

function brasiliaDateTime(iso:string|null):{date:string;time:string}{
  if(!iso)return {date:'',time:''};
  const parsed=new Date(iso);
  if(!Number.isFinite(parsed.getTime()))return {date:'',time:''};
  const parts=new Intl.DateTimeFormat('en-US',{
    timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(parsed);
  const get=(type:string)=>parts.find(part=>part.type===type)?.value??'';
  return {date:get('year')+'-'+get('month')+'-'+get('day'),time:get('hour')+':'+get('minute')};
}

/** Never renders for armed, claimed or externally processed queue items. */
export function PreparedPublicationEditor({id,mode:initialMode,scheduledAt,caption}:{
  id:string;mode:Mode;scheduledAt:string|null;caption:string;
}){
  const [mode,setMode]=useState<Mode>(initialMode);
  const [text,setText]=useState(caption);
  const brasilia=brasiliaDateTime(scheduledAt);
  return <details className="mt-3 w-full rounded-xl border border-line bg-subtle/30 p-3">
    <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
      <FilePenLine className="h-4 w-4" aria-hidden/> Editar preparação
    </summary>
    <form action={updatePreparedPublication.bind(null,id)} className="mt-4 space-y-3">
      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-muted">Modalidade</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className={'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-xs '+(mode==='manual'?'border-lime bg-lime/10':'border-line')}>
            <input type="radio" name="mode" value="manual" checked={mode==='manual'} onChange={()=>setMode('manual')}/> Manual
          </label>
          <label className={'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-xs '+(mode==='automatic'?'border-lime bg-lime/10':'border-line')}>
            <input type="radio" name="mode" value="automatic" checked={mode==='automatic'} onChange={()=>setMode('automatic')}/>
            <CalendarClock className="h-3.5 w-3.5" aria-hidden/> Automática
          </label>
        </div>
      </fieldset>
      {mode==='automatic'&&<div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-muted">Nova data (Brasília)
          <input type="date" name="date" defaultValue={brasilia.date} required className="input mt-1 !w-full !text-sm"/>
        </label>
        <label className="text-xs font-semibold text-muted">Novo horário (Brasília)
          <input type="time" name="time" defaultValue={brasilia.time} required className="input mt-1 !w-full !text-sm"/>
        </label>
      </div>}
      <label className="block text-xs font-semibold text-muted">
        Legenda final
        <textarea name="caption" value={text} onChange={e=>setText(e.target.value)}
          required minLength={1} maxLength={2200} rows={5}
          className="input mt-1 !w-full resize-y !text-sm"/>
      </label>
      <p className="text-right text-[11px] tabular-nums text-muted">{text.length}/2.200</p>
      <p className="flex items-start gap-2 text-xs leading-5 text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden/>
        Salvar altera somente a preparação ainda não autorizada. Não altera a arte, não publica e não autoriza envio.
      </p>
      <SubmitButton className="btn btn-primary">Salvar alterações</SubmitButton>
    </form>
  </details>;
}

'use client';
import { useState } from 'react';
import { Field } from '@/components/ui';
import { Send, CalendarClock } from 'lucide-react';

export function PublicationMode({date,time}:{date:string;time:string}) {
  const [mode,setMode]=useState<'manual'|'automatic'>('manual');
  return <div className="space-y-3">
    <Field label="Modalidade de publicação"><div className="grid gap-2 sm:grid-cols-2">
      <label className={'flex cursor-pointer items-start gap-2 rounded-xl border p-3 '+(mode==='manual'?'border-lime':'border-line')}><input type="radio" name="mode" value="manual" checked={mode==='manual'} onChange={()=>setMode('manual')}/><div><span className="flex items-center gap-2 text-sm font-medium"><Send className="h-4 w-4"/>Manual</span><span className="mt-1 block text-xs text-muted">Preparar para publicar mediante sua confirmação.</span></div></label>
      <label className={'flex cursor-pointer items-start gap-2 rounded-xl border p-3 '+(mode==='automatic'?'border-lime':'border-line')}><input type="radio" name="mode" value="automatic" checked={mode==='automatic'} onChange={()=>setMode('automatic')}/><div><span className="flex items-center gap-2 text-sm font-medium"><CalendarClock className="h-4 w-4"/>Automática</span><span className="mt-1 block text-xs text-muted">Preparar com data e horário programados.</span></div></label>
    </div></Field>
    {mode==='automatic'&&<div className="grid gap-3 sm:grid-cols-2"><Field label="Data prevista"><input type="date" name="date" required className="input" defaultValue={date}/></Field><Field label="Horário de Brasília"><input type="time" name="time" required className="input" defaultValue={time}/></Field></div>}
    <p className="text-xs text-muted">Nesta versão, ambas as modalidades apenas salvam a preparação. O envio real à Meta continua bloqueado.</p>
  </div>;
}

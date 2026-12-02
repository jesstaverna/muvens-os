'use client';
import { FormOriginTag, type FormOrigin } from '@/components/FormOriginTag';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { moveLead } from './actions';
import { StageTag } from './StageTag';
import {leadModalHref,type LeadModalFilters} from '@/lib/leads/modal-navigation';

export interface KLead { id: string; name: string; company: string | null; potential_value: number; owner: string | null; stage_id: string; daysSinceContact: number; stale: boolean; origin?: FormOrigin | null }
export interface KStage { id: string; name: string; kind: 'open' | 'won' | 'lost' }

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function KanbanBoard({ stages, leads, modalFilters }: { stages: KStage[]; leads: KLead[]; modalFilters:LeadModalFilters }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  function move(leadId: string, stage: KStage) {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.stage_id === stage.id) return;
    let reason: string | undefined;
    if (stage.kind === 'lost') {
      const r = window.prompt('Motivo da perda (obrigatório):');
      if (!r?.trim()) return;
      reason = r;
    }
    setError(null);
    start(async () => {
      const err = await moveLead(leadId, stage.id, reason);
      if (err) setError(err);
      router.refresh();
    });
  }

  return (
    <div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div className={`flex gap-4 overflow-x-auto pb-4 ${pending ? 'opacity-70' : ''}`}>
        {stages.map((s) => {
          const items = leads.filter((l) => l.stage_id === s.id);
          const total = items.reduce((a, l) => a + Number(l.potential_value), 0);
          return (
            <section key={s.id} aria-label={s.name}
              onDragOver={(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/plain'), s); }}
              className={`w-72 shrink-0 rounded-2xl border bg-subtle/50 p-3 ${over === s.id ? 'border-fg' : 'border-line'}`}>
              <header className="mb-3 flex items-baseline justify-between px-1.5">
                <h3 className="text-sm font-semibold">{s.name}</h3>
                <span className="text-xs text-muted">{items.length} · {brl(total)}</span>
              </header>
              <div className="space-y-2.5">
                {items.map((l) => (
                  <article key={l.id} draggable={!pending}
                    onDragStart={(e) => {if(pending){e.preventDefault();return;}e.dataTransfer.setData('text/plain',l.id);e.dataTransfer.effectAllowed='move';}}
                    className="group rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-lime/50 focus-within:border-lime/50">
                    <Link href={leadModalHref(l.id,modalFilters)} scroll={false} draggable={false}
                      aria-label={'Abrir detalhes do lead '+l.name}
                      className="block rounded-md outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
                      <span className="block text-sm font-semibold group-hover:text-lime">{l.name}</span>
                      {l.origin&&<span className="mt-1 block"><FormOriginTag origin={l.origin}/></span>}
                      {l.company&&<span className="mt-1 block text-xs text-muted">{l.company}</span>}
                      <span className="mt-2 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium">{brl(Number(l.potential_value))}</span>
                        <span className="truncate text-muted">{l.owner??'Sem responsável'}</span>
                      </span>
                      {l.stale&&s.kind==='open'&&<span className="mt-2 block rounded-md bg-amber-500/15 px-2 py-1 text-[11px] text-warn">Sem contato há {l.daysSinceContact} dias</span>}
                    </Link>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <StageTag name={s.name} kind={s.kind}/>
                      <details className="text-xs">
                        <summary className="cursor-pointer text-muted hover:text-fg">Mover</summary>
                        <div className="mt-2 grid gap-1">
                          {stages.filter(x=>x.id!==s.id).map(x=><button key={x.id} type="button" disabled={pending}
                            onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');move(l.id,x);}}
                            className="rounded-md border border-line px-2 py-1 text-left hover:bg-subtle">{x.name}</button>)}
                        </div>
                      </details>
                    </div>
                  </article>
                ))}
                {!items.length && <p className="px-1.5 py-6 text-center text-xs text-muted">Arraste um lead para cá</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

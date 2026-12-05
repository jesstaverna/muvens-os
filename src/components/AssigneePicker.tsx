import { personName } from '@/lib/people';

/** Escolha de responsáveis: marque quem participa e indique o principal (usado nas métricas e nos avisos de atraso). Sem JavaScript: formulário comum. */
export function AssigneePicker({ people, selected, primary, disabled,compact=false }: { people: { id: string; full_name: string | null; email: string | null }[]; selected: string[]; primary: string | null; disabled?: boolean; compact?:boolean }) {
  return (
    <fieldset disabled={disabled} className={"rounded-xl border border-line p-3 "+(compact?"bg-subtle/20":"") }>
      <legend className="px-1 text-xs font-medium uppercase tracking-wider text-muted">Responsáveis</legend>
      <ul className={"grid gap-x-6 gap-y-2 "+(compact?"grid-cols-1":"sm:grid-cols-2")}>{people.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
          <label className="flex min-w-0 items-center gap-2"><input type="checkbox" name="assignee" value={p.id} defaultChecked={selected.includes(p.id) || primary === p.id} /><span className="truncate">{personName(p)}</span></label>
          <label className="flex shrink-0 items-center gap-1 text-xs text-muted" title="Responsável principal (métricas e avisos de atraso)"><input type="radio" name="assignee_primary" value={p.id} defaultChecked={primary === p.id} />principal</label>
        </li>))}</ul>
      <label className="mt-3 flex items-center gap-2 border-t border-line pt-2 text-xs text-muted">
        <input type="radio" name="assignee_primary" value="" defaultChecked={!primary}/>
        Principal automático (ou nenhum, se não houver participantes)
      </label>
      {!people.length&&<p className="mt-2 text-xs text-muted">Nenhuma pessoa ativa disponível.</p>}
      <p className="mt-2 text-[11px] leading-5 text-muted">{compact
        ?'Marque os participantes e escolha um responsável principal. O principal recebe os indicadores e avisos de atraso.'
        :<>Marque todas as pessoas envolvidas. O <b>principal</b> é quem responde pela tarefa; quem for incluído recebe um aviso. Sem principal marcado, vale o primeiro da lista.</>}</p>
    </fieldset>
  );
}

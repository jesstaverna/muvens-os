'use client';
import {useMemo,useState,useTransition} from 'react';
import {latestComparableRows,periodOptions,type SavedBatch} from '@/lib/market-history';
import {saveMarketResearch} from './actions';
import {MarketOverview} from './MarketOverview';
import type {ReviewProspect} from './MarketNextActions';
import {NICHES,REGIONS,summarizeProspects} from '@/lib/market-intelligence';
const fmt=new Intl.NumberFormat('pt-BR');
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const display=(n:number|null,currency=false)=>n===null?'—':(currency?money:fmt).format(n);
export function MarketWorkspace({summary,canRead,initialBatches,historyError,historyTotal,prospects,ads,lastSync,syncError}:{summary:ReturnType<typeof summarizeProspects>;canRead:boolean;initialBatches:SavedBatch[];historyError:boolean;historyTotal:number|null;prospects:ReviewProspect[];ads:{configured:boolean;enabled:boolean};lastSync:{run_day:string;status:string;rows_count:number;niche:string;region:string}|null;syncError:boolean}){
  const [tab,setTab]=useState('visao');
  const [niche,setNiche]=useState<string>(NICHES[0].name);
  const [region,setRegion]=useState('Brasil');
  const [custom,setCustom]=useState('');
  const [startMonth,setStartMonth]=useState('');
  const [endMonth,setEndMonth]=useState('');
  const [observedOn,setObservedOn]=useState('');
  const [comparison,setComparison]=useState('');
  const [filterNiche,setFilterNiche]=useState('');
  const [filterRegion,setFilterRegion]=useState('');
  const [filterTerm,setFilterTerm]=useState('');
  const [pending,startTransition]=useTransition();
  const [raw,setRaw]=useState('');
  const [batches,setBatches]=useState<SavedBatch[]>(initialBatches);
  const [notice,setNotice]=useState('');
  const [city,setCity]=useState('');
  const selected=NICHES.find(n=>n.name===niche)??NICHES[0];
  const cities=[...new Set(summary.map(x=>x.city))].sort();
  const periods=periodOptions(batches);const activePeriod=comparison||periods[0]||'';
  const [from,to]=activePeriod.split('|');
  const ranked=useMemo(()=>latestComparableRows(batches,from,to,filterNiche,filterRegion,filterTerm),[batches,from,to,filterNiche,filterRegion,filterTerm]);
  const terms=[...new Set(batches.filter(b=>b.startMonth===from&&b.endMonth===to&&(!filterNiche||b.niche===filterNiche)&&(!filterRegion||b.region===filterRegion)).flatMap(b=>b.rows.map(r=>r.term)))].sort();
  const savedRegions=[...new Set(batches.map(b=>b.region))].sort();
  const items=[{id:'visao',label:'Visão geral'},{id:'demanda',label:'Pesquisar mercado'},{id:'historico',label:'Histórico'},{id:'radar',label:'Radar semanal'}];
  const secondary=[{id:'nichos',label:'Nichos e ofertas'},...(canRead?[{id:'interno',label:'Dados da prospecção'}]:[])];
  function addBatch(){
    const location=region==='Outra região'?custom.trim():region;
    if(!location||!startMonth||!endMonth||!observedOn){setNotice('Informe região, período e data de coleta.');return;}
    setNotice('');
    startTransition(async()=>{try{const result=await saveMarketResearch({niche,region:location,startMonth,endMonth,observedOn,raw});if(!result.ok){setNotice(result.message);return;}setBatches(prev=>[result.batch,...prev]);setComparison(startMonth+'|'+endMonth);setRaw('');setNotice('Pesquisa salva no histórico compartilhado.');}catch{setNotice('Não foi possível salvar a pesquisa. Tente novamente.');}});
  }
  return <>
    <nav aria-label="Inteligência de mercado" className="mb-5 flex gap-2 overflow-x-auto border-b border-line">
      {items.map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} onClick={()=>setTab(t.id)} className={'whitespace-nowrap rounded-t-xl border-b-2 px-4 py-3 text-sm '+(tab===t.id?'border-lime bg-lime/10 font-semibold text-fg':'border-transparent text-muted hover:bg-subtle')}>{t.label}</button>)}
    </nav>
    <div className="mb-4 flex flex-wrap gap-2 items-center"><span className="text-xs text-muted">Explorar:</span>{secondary.map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} className={'btn btn-sm '+(tab===t.id?'bg-lime/10 font-semibold':'')} onClick={()=>setTab(t.id)}>{t.label}</button>)}</div>
    {tab==='visao'&&<MarketOverview batches={batches} summary={summary} canRead={canRead} historyError={historyError} historyTotal={historyTotal} prospects={prospects} ads={ads} onResearch={()=>setTab('demanda')} onInternal={()=>setTab('interno')}/>}
    {tab==='nichos'&&<>
      <p className="mb-4 text-sm text-muted">Hipóteses comerciais para validação, não um ranking medido de demanda.</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {NICHES.map(n=><article key={n.name} className="card flex flex-col gap-3">
          <h2 className="font-semibold">{n.name}</h2><p className="text-sm text-muted">{n.offer}</p>
          <div className="flex flex-wrap gap-1.5">{n.terms.map(term=><span key={term} className="rounded-lg bg-subtle px-2 py-1 text-xs">{term}</span>)}</div>
          <button type="button" className="btn btn-sm mt-auto self-start" onClick={()=>{setNiche(n.name);setTab('demanda')}}>Pesquisar demanda →</button>
        </article>)}
      </div>
    </>}
    {tab==='demanda'&&<>
      <div className="card mb-5 space-y-3"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Google Ads · coleta automática</h2><span className="badge">{!ads.configured?'Aguardando conexão':ads.enabled?'Habilitada':'Pausada'}</span></div><p className="text-sm text-muted">Coleta mensal por nicho e município do Paraná, distribuída entre os dias 5 e 24. Uma combinação por dia, em português, Rede de Pesquisa Google. Não cria anúncios.</p>{syncError?<p className="text-xs text-warn">Histórico de coletas indisponível.</p>:lastSync?<p className="text-xs text-muted">Última tentativa: {lastSync.run_day} · {lastSync.niche} · {lastSync.region} · {lastSync.status} · {lastSync.rows_count} termos</p>:<p className="text-xs text-muted">Nenhuma coleta automática registrada.</p>}<p className="text-xs text-muted">{ads.configured?'As credenciais estão cadastradas; a conexão real será confirmada na primeira coleta.':'A conexão exige autorização OAuth e projeto Google Cloud com acesso Basic ou Standard autorizado para planejamento de palavras-chave. Configure as credenciais no servidor, nunca neste formulário.'}</p></div>
      <div className="card mb-5 space-y-4">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Adicionar pesquisa regional</h2><a href="https://ads.google.com/aw/keywordplanner/" target="_blank" rel="noreferrer" className="btn btn-sm">Abrir Planejador ↗</a></div>
        <p className="text-sm text-muted">Exporte ou copie os dados do Planejador de Palavras-chave. Use esta alternativa manual se a integração ainda não estiver habilitada. Os dados são salvos no histórico compartilhado com data de coleta, período e fonte.</p>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block text-sm">Nicho<select className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={niche} onChange={e=>setNiche(e.target.value)}>{NICHES.map(n=><option key={n.name}>{n.name}</option>)}</select></label>
          <label className="block text-sm">Região<select className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={region} onChange={e=>setRegion(e.target.value)}>{REGIONS.map(r=><option key={r}>{r}</option>)}</select></label>
          <label className="block text-sm">Mês inicial<input type="month" className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={startMonth} onChange={e=>setStartMonth(e.target.value)}/></label><label className="block text-sm">Mês final<input type="month" className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={endMonth} onChange={e=>setEndMonth(e.target.value)}/></label><label className="block text-sm">Data de coleta<input type="date" className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={observedOn} onChange={e=>setObservedOn(e.target.value)}/></label>
        </div>
        {region==='Outra região'&&<label className="block text-sm">Cidade/estado<input className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
        <div className="rounded-lg bg-subtle p-3 text-sm"><p className="font-medium">Termos sugeridos</p><p className="mt-1 text-muted">{selected.terms.join(' · ')}</p><button type="button" className="btn btn-sm mt-2" onClick={async()=>{try{await navigator.clipboard.writeText(selected.terms.join('\n'));setNotice('Palavras-chave copiadas. Cole no Planejador.');}catch{setNotice('Não foi possível copiar automaticamente. Selecione os termos e copie.');}}}>Copiar palavras-chave</button>{canRead&&<a className="mt-2 inline-flex text-sm underline" href={'/prospeccao?tab=campanhas&'+new URLSearchParams({niche:niche==='Geral'?'':niche,city:region==='Outra região'?custom:region.includes('/')?region:'' ,service:selected.offer}).toString()}>Preparar busca de empresas →</a>}</div>
        <label className="block text-sm">Cole os dados em cinco colunas (separadas por ponto e vírgula ou tabulação)<textarea className="mt-1 min-h-28 w-full rounded-lg border border-line bg-surface p-3 font-mono text-xs" value={raw} onChange={e=>setRaw(e.target.value)} placeholder="Palavra-chave;buscas mensais;concorrência;lance inferior;lance superior"/></label>
        <p className="text-xs text-muted">Lances de topo de página em BRL, não CPC realizado. Campos indisponíveis podem ficar vazios.</p>
        <button type="button" disabled={pending||historyError} className="btn btn-sm" onClick={addBatch}>{pending?'Salvando…':'Salvar pesquisa'}</button>{historyError&&<p className="text-sm text-warn">Histórico indisponível; verifique a migração e os acessos.</p>}
        {notice&&<p role="status" className="text-sm">{notice}</p>}
      </div>
      <div className="card overflow-x-auto">
        <h2 className="mb-3 font-semibold">Comparação por região</h2><div className="mb-3 grid gap-2 md:grid-cols-2 xl:grid-cols-4">{[{label:'Período',value:activePeriod,options:periods,set:(v:string)=>{setComparison(v);setFilterTerm('');}},{label:'Nicho',value:filterNiche,options:NICHES.map(n=>n.name),set:(v:string)=>{setFilterNiche(v);setFilterTerm('');}},{label:'Região',value:filterRegion,options:savedRegions,set:(v:string)=>{setFilterRegion(v);setFilterTerm('');}},{label:'Palavra-chave',value:filterTerm,options:terms,set:setFilterTerm}].map(x=><label key={x.label} className="block text-xs">{x.label}<select className="input mt-1 w-full" value={x.value} onChange={e=>x.set(e.target.value)}>{x.label!=='Período'&&<option value="">Todos</option>}{x.options.map(v=><option key={v} value={v}>{v.replace('|',' – ')}</option>)}</select></label>)}</div>
        {!ranked.length?<p className="text-sm text-muted">Nenhum dado importado. Os volumes não são estimados pelo sistema.</p>:<table className="w-full text-left text-sm"><thead className="text-xs text-muted"><tr>{['Palavra-chave','Nicho','Região','Período','Buscas/mês','Concorrência','Lance mín.','Lance máx.'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{ranked.map((r,i)=><tr key={i} className="border-t border-line"><td className="p-2">{r.term}</td><td className="p-2">{r.niche}</td><td className="p-2">{r.region}</td><td className="p-2">{r.period}</td><td className="p-2 font-semibold">{display(r.volume)}</td><td className="p-2">{r.competition}</td><td className="p-2">{display(r.bidLow,true)}</td><td className="p-2">{display(r.bidHigh,true)}</td></tr>)}</tbody></table>}
        <p className="mt-3 text-xs text-muted">Última coleta disponível por nicho, região e palavra-chave no período selecionado. Selecione a mesma palavra-chave para comparar regiões. Não some volumes de regiões sobrepostas.</p>
      </div>
    </>}
    {tab==='historico'&&<section className="card space-y-3"><h2 className="font-semibold">Histórico de pesquisas</h2><p className="text-xs text-muted">Fontes: Google Ads API ou importação manual do Planejador, identificadas por pesquisa. {historyError?'Consulta indisponível.':batches.length+' pesquisas carregadas'+(historyTotal!==null?' de '+Math.max(historyTotal,batches.length):'')+'; até 100 registros iniciais.'}</p>{!batches.length?<p className="text-sm text-muted">Nenhuma pesquisa registrada.</p>:<div className="divide-y divide-line">{batches.map(b=><article className="py-3 flex flex-wrap justify-between gap-2" key={b.id}><div><h3 className="font-medium">{b.niche} · {b.region}</h3><p className="text-xs text-muted">{b.startMonth} – {b.endMonth} · coletado em {b.observedOn} · {b.rows.length} termos · {b.source==='google_ads_api'?'Google Ads API':'Importação manual'}</p></div><button type="button" className="btn btn-sm" onClick={()=>{setComparison(b.startMonth+'|'+b.endMonth);setFilterNiche(b.niche);setFilterRegion(b.region);setFilterTerm('');setTab('demanda');}}>Comparar dados →</button></article>)}</div>}</section>}
    {tab==='interno'&&canRead&&<div className="card overflow-x-auto">
      <label className="mb-4 block text-sm">Cidade de campanha<select className="ml-2 rounded-lg border border-line bg-surface p-2" value={city} onChange={e=>setCity(e.target.value)}><option value="">Todas</option>{cities.map(c=><option key={c}>{c}</option>)}</select></label>
      <table className="w-full text-left text-sm"><thead className="text-xs text-muted"><tr>{['Categoria','Cidade','Total','Analisados','Score > 60','Convertidos'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{summary.filter(r=>!city||r.city===city).map(r=><tr key={JSON.stringify([r.category,r.city])} className="border-t border-line"><td className="p-2">{r.category}</td><td className="p-2">{r.city}</td><td className="p-2">{r.total}</td><td className="p-2">{r.analyzed}</td><td className="p-2 font-semibold text-ok">{r.qualified}</td><td className="p-2">{r.converted}</td></tr>)}</tbody></table>
      {!summary.length&&<p className="p-3 text-sm text-muted">Nenhum registro acessível.</p>}
    </div>}
    {tab==='radar'&&<div className="card space-y-3">
      <h2 className="font-semibold">Radar semanal de oportunidades</h2>
      <p className="text-sm text-muted">Acompanhe alterações de demanda, regiões, concorrência, oportunidades de oferta e sinais de conversão. O histórico integra importações manuais e coletas via API quando habilitadas. Os volumes são estimativas históricas do Google, atualizadas mensalmente.</p>
      <div className="grid gap-3 sm:grid-cols-2">{['Pesquisa regional de palavras-chave','Comparação de períodos equivalentes','Oportunidades por nicho e cidade','Recomendação de oferta e campanha'].map(x=><div key={x} className="rounded-lg border border-line p-3 text-sm">{x}</div>)}</div>
      <a href="https://trends.google.com/trends/" className="btn btn-sm inline-flex" target="_blank" rel="noreferrer">Consultar Google Trends ↗</a>
    </div>}
  </>;
}

'use client';
import {useMemo,useState,useTransition} from 'react';
import {latestComparableRows,periodOptions,type SavedBatch} from '@/lib/market-history';
import {saveMarketResearch,researchMarket} from './actions';
import {researchDefaults,marketGeoSpec} from '@/lib/google-ads-market';
import {Search,ChevronDown,ClipboardList,ExternalLink} from 'lucide-react';
import {MarketOverview} from './MarketOverview';
import type {ReviewProspect} from './MarketNextActions';
import {NICHES,REGIONS,summarizeProspects,parseKeywordRows} from '@/lib/market-intelligence';
const fmt=new Intl.NumberFormat('pt-BR');
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const display=(n:number|null,currency=false)=>n===null?'—':(currency?money:fmt).format(n);
export function MarketWorkspace({summary,canRead,initialBatches,historyError,historyTotal,prospects,ads,lastSync,syncError,today}:{summary:ReturnType<typeof summarizeProspects>;canRead:boolean;initialBatches:SavedBatch[];historyError:boolean;historyTotal:number|null;prospects:ReviewProspect[];ads:{configured:boolean;enabled:boolean};lastSync:{run_day:string;status:string;rows_count:number;niche:string;region:string}|null;syncError:boolean;today:string}){
  const [tab,setTab]=useState('visao');
  const [niche,setNiche]=useState<string>(NICHES[0].name);
  const [region,setRegion]=useState('Brasil');
  const [custom,setCustom]=useState('');
  const [startMonth,setStartMonth]=useState(()=>researchDefaults(today).startMonth);
  const [endMonth,setEndMonth]=useState(()=>researchDefaults(today).endMonth);
  const [observedOn,setObservedOn]=useState(today);
  const [comparison,setComparison]=useState('');
  const [filterNiche,setFilterNiche]=useState('');
  const [filterRegion,setFilterRegion]=useState('');
  const [filterTerm,setFilterTerm]=useState('');
  const [pending,startTransition]=useTransition();
  const [raw,setRaw]=useState('');
  const [manual,setManual]=useState(false);
  const [entry,setEntry]=useState<'table'|'paste'>('table');
  const [draft,setDraft]=useState<string[][]>(()=>NICHES[0].terms.map(t=>[t,'','','','']));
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
  const location=region==='Outra região'?custom.trim():region;
  const importRaw=entry==='paste'?raw:draft.filter(row=>row[0].trim()).map(row=>row.join(';')).join('\n');
  const preview=useMemo(()=>parseKeywordRows(importRaw),[importRaw]);
  const measured=preview.rows.filter(r=>r.volume!==null||r.bidLow!==null||r.bidHigh!==null||r.competition!=='—').length;
  function chooseNiche(n:string){setNiche(n);setDraft((NICHES.find(x=>x.name===n)??NICHES[0]).terms.map(t=>[t,'','','','']));setRaw('');setNotice('');}
  function showBatch(batch:SavedBatch){setBatches(prev=>[batch,...prev.filter(b=>b.id!==batch.id)]);setComparison(batch.startMonth+'|'+batch.endMonth);setFilterNiche(batch.niche);setFilterRegion(batch.region);setFilterTerm('');}
  function research(){if(!location||!startMonth||!endMonth||startMonth>endMonth){setNotice('Selecione região e período válidos.');return;}setNotice('');startTransition(async()=>{try{const r=await researchMarket({niche,region:location,startMonth,endMonth});if(!r.ok){setNotice(r.message);setManual(true);return;}showBatch(r.batch);setNotice(r.cached?'Pesquisa localizada no histórico · coleta '+r.batch.observedOn+'.':'Pesquisa concluída e salva no histórico.');}catch{setNotice('Não foi possível consultar. Use a importação manual.');setManual(true);}});}
  function addBatch(){
    const location=region==='Outra região'?custom.trim():region;
    if(!location||!startMonth||!endMonth||!observedOn){setNotice('Informe região, período e data de coleta.');return;}
    if(preview.errors||!measured){setNotice('Informe métricas reais e revise as linhas sinalizadas.');return;}
    setNotice('');
    startTransition(async()=>{try{const result=await saveMarketResearch({niche,region:location,startMonth,endMonth,observedOn,raw:importRaw});if(!result.ok){setNotice(result.message);return;}showBatch(result.batch);setRaw('');setManual(false);setNotice('Pesquisa salva no histórico compartilhado.');}catch{setNotice('Não foi possível salvar a pesquisa. Tente novamente.');}});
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
          <button type="button" className="btn btn-sm mt-auto self-start" onClick={()=>{chooseNiche(n.name);setTab('demanda')}}>Pesquisar demanda →</button>
        </article>)}
      </div>
    </>}
    {tab==='demanda'&&<>
      <section className="card mb-4 !p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-semibold">Pesquisar demanda</h2><p className="text-xs text-muted">Selecione o nicho, a região e o período.</p></div><span className="badge">{ads.configured&&ads.enabled?'Google Ads configurado':ads.configured?'Coleta pausada':'Google Ads não conectado'}</span></div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block text-xs text-muted">Nicho<select className="input mt-1 !py-2" value={niche} onChange={e=>chooseNiche(e.target.value)}>{NICHES.map(n=><option key={n.name}>{n.name}</option>)}</select></label>
          <label className="block text-xs text-muted">Região<select className="input mt-1 !py-2" value={region} onChange={e=>setRegion(e.target.value)}>{REGIONS.map(r=><option key={r}>{r}</option>)}</select></label>
          <label className="block text-xs text-muted">De<input type="month" className="input mt-1 !py-2" value={startMonth} onChange={e=>setStartMonth(e.target.value)}/></label>
          <label className="block text-xs text-muted">Até<input type="month" className="input mt-1 !py-2" value={endMonth} onChange={e=>setEndMonth(e.target.value)}/></label>
        </div>
        {region==='Outra região'&&<label className="block text-xs">Cidade/estado<input className="input mt-1" value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
        <div className="flex flex-wrap gap-1.5">{selected.terms.map(t=><span key={t} className="rounded-md bg-subtle px-2 py-1 text-xs">{t}</span>)}</div>
        <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn btn-primary" disabled={pending||historyError} onClick={research}><Search className="h-4 w-4"/>{pending?'Consultando…':'Pesquisar mercado'}</button><button type="button" className="btn btn-sm" onClick={()=>setManual(v=>!v)}><ClipboardList className="h-4 w-4"/>Importar resultados <ChevronDown className="h-3 w-3"/></button>{canRead&&<a className="btn btn-sm" href={'/prospeccao?tab=campanhas&'+new URLSearchParams({niche:niche==='Geral'?'':niche,city:region==='Outra região'?custom:region.includes('/')?region:'',service:selected.offer}).toString()}>Buscar empresas →</a>}</div>
        <p className="text-xs text-muted">{!ads.configured||!ads.enabled?'A pesquisa consulta o histórico disponível. Novas métricas dependem da conexão com o Google Ads; alternativamente, importe os resultados do Planejador.':!marketGeoSpec(location)?'Região sem alvo automático exato; use o Planejador ou consulte o histórico.':'Consulta de métricas, sem criar campanhas.'} {lastSync?'Última coleta automática: '+lastSync.run_day+' · '+lastSync.status+'.':''}{syncError?' Histórico de coletas indisponível.':''}</p>
        {notice&&<p role="status" className="rounded-lg bg-subtle p-3 text-sm">{notice}</p>}
        {manual&&<div className="border-t border-line pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-sm">Importar dados do Planejador</h3><p className="text-xs text-muted">Copie os termos, pesquise no Google Ads e traga as métricas do período selecionado.</p></div><a href="https://ads.google.com/aw/keywordplanner/" target="_blank" rel="noreferrer" className="btn btn-sm">Abrir Planejador <ExternalLink className="h-3 w-3"/></a></div>
          <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn btn-sm" onClick={async()=>{try{await navigator.clipboard.writeText(selected.terms.join('\n'));setNotice('Termos copiados. Cole no Planejador de Palavras-chave.');}catch{setNotice('Não foi possível copiar automaticamente.');}}}>Copiar palavras-chave</button><label className="flex items-center gap-2 text-xs text-muted">Data da coleta <input type="date" className="input !py-1.5" value={observedOn} onChange={e=>setObservedOn(e.target.value)}/></label></div>
          <div className="flex gap-2"><button type="button" aria-pressed={entry==='table'} className={'btn btn-sm '+(entry==='table'?'bg-lime/15':'')} onClick={()=>setEntry('table')}>Preencher tabela</button><button type="button" aria-pressed={entry==='paste'} className={'btn btn-sm '+(entry==='paste'?'bg-lime/15':'')} onClick={()=>setEntry('paste')}>Colar dados</button></div>
          {entry==='table'?<><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-xs"><thead><tr>{['Palavra-chave','Buscas/mês','Concorrência','Lance mínimo (R$)','Lance máximo (R$)'].map(t=><th className="p-1 text-left font-medium text-muted" key={t}>{t}</th>)}<th/></tr></thead><tbody>{draft.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} className="p-1"><input aria-label={['Palavra-chave','Buscas mensais','Concorrência','Lance mínimo','Lance máximo'][j]+' linha '+(i+1)} className={'input !py-1.5 !px-2 !text-xs '+(j===0?'min-w-[180px]':'min-w-[75px]')} value={v} onChange={e=>setDraft(prev=>prev.map((r,k)=>k===i?r.map((x,l)=>l===j?e.target.value:x):r))} placeholder={j===2?'Baixa/Média/Alta':'—'}/></td>)}<td><button type="button" className="btn btn-sm" aria-label={'Excluir linha '+(i+1)} onClick={()=>setDraft(p=>p.filter((_,k)=>i!==k))}>×</button></td></tr>)}</tbody></table></div><button type="button" className="btn btn-sm" onClick={()=>setDraft(p=>[...p,['','','','','']])}>+ Palavra-chave</button></>:<><label className="block text-xs">Cole as cinco colunas na ordem indicada<textarea className="input mt-1 min-h-24 font-mono !text-xs" value={raw} onChange={e=>setRaw(e.target.value)} placeholder="Palavra-chave;buscas mensais;concorrência;lance inferior;lance superior"/></label><p className="text-xs text-muted">Use ponto e vírgula ou tabulação. Lista apenas de termos não contém resultados.</p></>}
          <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={pending||historyError||preview.errors>0||!measured} className="btn btn-primary btn-sm" onClick={addBatch}>{pending?'Salvando…':'Salvar resultados'}</button><span className="text-xs text-muted">{measured} termo(s) com métricas · {preview.errors?'Revise linhas '+preview.invalidLines.join(', '):'Sem erros de formato'}</span></div>
          <p className="text-xs text-muted">Campos indisponíveis ficam vazios. Lances de topo de página, não CPC realizado. Nenhum volume é estimado pelo Muvens OS.</p>
        </div>}
      </section>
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

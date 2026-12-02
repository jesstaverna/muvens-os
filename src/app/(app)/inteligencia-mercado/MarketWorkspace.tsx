'use client';
import {useMemo,useState} from 'react';
import {NICHES,REGIONS,parseKeywordRows,summarizeProspects,type Keyword} from '@/lib/market-intelligence';
const fmt=new Intl.NumberFormat('pt-BR');
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const display=(n:number|null,currency=false)=>n===null?'—':(currency?money:fmt).format(n);
type Batch={niche:string;region:string;period:string;rows:Keyword[]};
export function MarketWorkspace({summary,canRead}:{summary:ReturnType<typeof summarizeProspects>;canRead:boolean}){
  const [tab,setTab]=useState('nichos');
  const [niche,setNiche]=useState<string>(NICHES[0].name);
  const [region,setRegion]=useState('Brasil');
  const [custom,setCustom]=useState('');
  const [period,setPeriod]=useState('');
  const [raw,setRaw]=useState('');
  const [batches,setBatches]=useState<Batch[]>([]);
  const [notice,setNotice]=useState('');
  const [city,setCity]=useState('');
  const selected=NICHES.find(n=>n.name===niche)??NICHES[0];
  const cities=[...new Set(summary.map(x=>x.city))].sort();
  const ranked=useMemo(()=>batches.flatMap(b=>b.rows.map(r=>({...r,niche:b.niche,region:b.region,period:b.period}))).sort((a,b)=>(b.volume??-1)-(a.volume??-1)),[batches]);
  const items=[{id:'nichos',label:'Nichos e ofertas'},{id:'demanda',label:'Demanda e regiões'},{id:'radar',label:'Radar semanal'},...(canRead?[{id:'interno',label:'Dados da prospecção'}]:[])];
  function addBatch(){
    const location=region==='Outra região'?custom.trim():region;
    if(!location||!period.trim()){setNotice('Informe a região e o período da pesquisa.');return;}
    const parsed=parseKeywordRows(raw);
    if(parsed.errors||!parsed.rows.length){setNotice('Importação não concluída: '+parsed.errors+' linhas inválidas ou duplicadas. Confira o formato.');return;}
    setBatches(prev=>[...prev.filter(b=>!(b.niche===niche&&b.region===location&&b.period===period.trim())),{niche,region:location,period:period.trim(),rows:parsed.rows}]);
    setNotice(parsed.rows.length+' palavras-chave adicionadas à comparação.');setRaw('');
  }
  return <>
    <nav aria-label="Inteligência de mercado" className="mb-5 flex gap-2 overflow-x-auto border-b border-line">
      {items.map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} onClick={()=>setTab(t.id)} className={'whitespace-nowrap border-b-2 px-4 py-3 text-sm '+(tab===t.id?'border-lime font-semibold text-fg':'border-transparent text-muted')}>{t.label}</button>)}
    </nav>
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
      <div className="card mb-5 space-y-4">
        <h2 className="font-semibold">Adicionar pesquisa regional</h2>
        <p className="text-sm text-muted">Exporte ou copie os dados do Planejador de Palavras-chave. Não há conexão automática nesta versão. A comparação permanece nesta sessão de página; não é salva no servidor.</p>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block text-sm">Nicho<select className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={niche} onChange={e=>setNiche(e.target.value)}>{NICHES.map(n=><option key={n.name}>{n.name}</option>)}</select></label>
          <label className="block text-sm">Região<select className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={region} onChange={e=>setRegion(e.target.value)}>{REGIONS.map(r=><option key={r}>{r}</option>)}</select></label>
          <label className="block text-sm">Período<input className="mt-1 w-full rounded-lg border border-line bg-surface p-2" placeholder="Ex.: dez/2025–nov/2026" value={period} onChange={e=>setPeriod(e.target.value)}/></label>
        </div>
        {region==='Outra região'&&<label className="block text-sm">Cidade/estado<input className="mt-1 w-full rounded-lg border border-line bg-surface p-2" value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
        <div className="rounded-lg bg-subtle p-3 text-sm"><p className="font-medium">Termos sugeridos</p><p className="mt-1 text-muted">{selected.terms.join(' · ')}</p>{canRead&&<a className="mt-2 inline-flex text-sm underline" href={'/prospeccao?tab=campanhas&'+new URLSearchParams({niche:niche==='Geral'?'':niche,city:region==='Outra região'?custom:region.includes('/')?region:'' ,service:selected.offer}).toString()}>Preparar busca de empresas →</a>}</div>
        <label className="block text-sm">Cole os dados em cinco colunas (separadas por ponto e vírgula ou tabulação)<textarea className="mt-1 min-h-28 w-full rounded-lg border border-line bg-surface p-3 font-mono text-xs" value={raw} onChange={e=>setRaw(e.target.value)} placeholder="Palavra-chave;buscas mensais;concorrência;lance inferior;lance superior"/></label>
        <p className="text-xs text-muted">Lances de topo de página em BRL, não CPC realizado. Campos indisponíveis podem ficar vazios.</p>
        <button type="button" className="btn btn-sm" onClick={addBatch}>Adicionar à comparação</button>
        {notice&&<p role="status" className="text-sm">{notice}</p>}
      </div>
      <div className="card overflow-x-auto">
        <h2 className="mb-3 font-semibold">Comparação por região</h2>
        {!ranked.length?<p className="text-sm text-muted">Nenhum dado importado. Os volumes não são estimados pelo sistema.</p>:<table className="w-full text-left text-sm"><thead className="text-xs text-muted"><tr>{['Palavra-chave','Nicho','Região','Período','Buscas/mês','Concorrência','Lance mín.','Lance máx.'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{ranked.map((r,i)=><tr key={i} className="border-t border-line"><td className="p-2">{r.term}</td><td className="p-2">{r.niche}</td><td className="p-2">{r.region}</td><td className="p-2">{r.period}</td><td className="p-2 font-semibold">{display(r.volume)}</td><td className="p-2">{r.competition}</td><td className="p-2">{display(r.bidLow,true)}</td><td className="p-2">{display(r.bidHigh,true)}</td></tr>)}</tbody></table>}
        <p className="mt-3 text-xs text-muted">Compare o mesmo período e termos equivalentes; não some volumes de regiões sobrepostas.</p>
      </div>
    </>}
    {tab==='interno'&&canRead&&<div className="card overflow-x-auto">
      <label className="mb-4 block text-sm">Cidade de campanha<select className="ml-2 rounded-lg border border-line bg-surface p-2" value={city} onChange={e=>setCity(e.target.value)}><option value="">Todas</option>{cities.map(c=><option key={c}>{c}</option>)}</select></label>
      <table className="w-full text-left text-sm"><thead className="text-xs text-muted"><tr>{['Categoria','Cidade','Total','Analisados','Score > 60','Convertidos'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{summary.filter(r=>!city||r.city===city).map(r=><tr key={JSON.stringify([r.category,r.city])} className="border-t border-line"><td className="p-2">{r.category}</td><td className="p-2">{r.city}</td><td className="p-2">{r.total}</td><td className="p-2">{r.analyzed}</td><td className="p-2 font-semibold text-ok">{r.qualified}</td><td className="p-2">{r.converted}</td></tr>)}</tbody></table>
      {!summary.length&&<p className="p-3 text-sm text-muted">Nenhum registro acessível.</p>}
    </div>}
    {tab==='radar'&&<div className="card space-y-3">
      <h2 className="font-semibold">Radar semanal de oportunidades</h2>
      <p className="text-sm text-muted">Acompanhe alterações de demanda, regiões, concorrência, oportunidades de oferta e sinais de conversão. A coleta automática e o histórico compartilhado ainda não estão integrados ao Muvens OS.</p>
      <div className="grid gap-3 sm:grid-cols-2">{['Pesquisa regional de palavras-chave','Comparação de períodos equivalentes','Oportunidades por nicho e cidade','Recomendação de oferta e campanha'].map(x=><div key={x} className="rounded-lg border border-line p-3 text-sm">{x}</div>)}</div>
      <a href="https://trends.google.com/trends/" className="btn btn-sm inline-flex" target="_blank" rel="noreferrer">Consultar Google Trends ↗</a>
    </div>}
  </>;
}

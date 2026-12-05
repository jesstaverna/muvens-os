import { ArrowRight, CheckCircle2, Globe, MapPin, Search, Share2, MousePointerClick, BarChart3, Gem, Star, MessageSquareText, TriangleAlert } from 'lucide-react';
import { channelSummary } from '@/lib/prospecting/channel-summary';
import { buildReport, type ReportInput } from '@/lib/prospecting/report';
import { segmentFor } from '@/lib/prospecting/market';
import { buildProposal } from '@/lib/prospecting/proposal';
import { MUVENS } from '@/lib/prospecting/muvens';
import { MetricNumber, DiagnosticNav } from './DiagnosticMotion';
import { GmnDiagnosticLanding } from './GmnDiagnosticLanding';
import styles from './diagnostic-motion.module.css';

type Props = ReportInput & { generatedAt?: string; whatsapp?: string; email?: string; prices?: Record<string, { from: number; unit: string }> };
const label = 'text-xs font-semibold uppercase tracking-[.15em] text-neutral-600';
const heading = 'mt-2 text-3xl font-semibold tracking-tight sm:text-4xl';
const panel = 'rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 '+styles.panel;

export function Landing(props: Props) {
  if (!props.website && props.observations.includes('Ausência de site confirmada pela equipe.')) {
    const phone=props.whatsapp?.replace(/\D/g,'');
    const cta=phone?'https://wa.me/'+phone+'?text='+encodeURIComponent('Olá! Gostaria de conversar sobre o site da '+props.name):'https://muvensagencia.com.br/criacao-de-sites';
    return <main className="min-h-screen bg-[#f5f5f1] text-neutral-900"><header className="mx-auto max-w-5xl px-6 py-8"><span className="text-xl font-bold">MUVENS</span><p className="mt-1 text-xs uppercase tracking-widest text-neutral-600">Oportunidade digital · {props.name}</p></header><section className="bg-neutral-950 text-white"><div className="mx-auto max-w-5xl px-6 py-16"><span className="text-[#DCEA1E] text-sm font-semibold">CRIAÇÃO DE SITE</span><h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">{props.name}: seu próximo passo é ter uma presença digital própria.</h1><p className="mt-5 max-w-xl text-lg text-neutral-300">Um site é um espaço da sua empresa para apresentar serviços, construir confiança e facilitar novos contatos.</p></div></section><section className="mx-auto max-w-5xl px-6 py-12"><h2 className="text-3xl font-bold">Por que ter um site?</h2><div className="mt-6 grid gap-4 sm:grid-cols-3">{[{title:'Credibilidade',desc:'Apresente a empresa, seus diferenciais e trabalhos em um canal próprio.'},{title:'Visibilidade',desc:'Estruture conteúdo para ser descoberto em mecanismos de busca, sem prometer posições.'},{title:'Novos contatos',desc:'Facilite pedidos de orçamento com chamadas claras, formulário e WhatsApp.'}].map(item=><article key={item.title} className={panel}><CheckCircle2 className="h-6 w-6"/><h3 className="mt-4 text-xl font-bold">{item.title}</h3><p className="mt-2 text-neutral-700">{item.desc}</p></article>)}</div><section className="mt-10 rounded-2xl bg-white p-6"><h2 className="text-2xl font-bold">O que recomendamos</h2><p className="mt-3 text-neutral-700">Um site responsivo, com apresentação da empresa, serviços, portfólio ou provas sociais reais, SEO técnico básico e um caminho direto até o contato. O escopo final será definido de acordo com seu negócio.</p><a href={cta} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#DCEA1E] px-6 py-3 font-semibold text-black">Conversar sobre meu site <ArrowRight className="h-4 w-4"/></a></section><p className="mt-6 text-xs text-neutral-600">Recomendação baseada na situação informada; não é uma auditoria técnica nem uma garantia de resultados.</p></section></main>;
  }
  if (props.service === 'google_meu_negocio') return <GmnDiagnosticLanding {...props}/>;
  const r = buildReport(props);
  const seg = segmentFor(props.category);
  const site = props.site;
  const googleRating = typeof props.rating === 'number' && props.rating >= 1 && props.rating <= 5 ? props.rating : null;
  const goodReputation = googleRating != null && googleRating >= 4.5 && (props.reviews ?? 0) >= 15;
  const gmnFocus = props.service === 'google_meu_negocio';
  const siteMissing = !gmnFocus && props.analyzed && !r.hasSite;
  const siteUnreachable = props.analyzed && r.hasSite && !r.reachable;
  const headline = goodReputation ? props.name + ': sua reputação já é um diferencial. Sua presença digital pode ir além.' : props.name + ': um olhar estratégico sobre sua presença digital.';
  const phone = props.whatsapp?.replace(/\D/g, '');
  const cta = phone ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent('Olá! Vi o diagnóstico de ' + props.name + ' e gostaria de conversar.') : props.email ? 'mailto:' + props.email + '?subject=' + encodeURIComponent('Diagnóstico — ' + props.name) : null;
  const Cta = ({dark = false}: {dark?: boolean}) => cta ? <a href={cta} className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold ${styles.cta} ${dark ? 'bg-black text-[#DCEA1E]' : 'bg-[#DCEA1E] text-black'}`}>Quero conversar sobre meu diagnóstico <ArrowRight className="h-4 w-4" /></a> : null;
  const googleItems = r.pillars.find(p => p.key === 'google')?.items.filter(x => x.ok === true && !x.label.startsWith('Avaliações')) ?? [];
  const strengths = [
    ...(goodReputation ? [`Reputação no Google: nota ${googleRating.toLocaleString('pt-BR', {minimumFractionDigits:1})} em ${props.reviews} avaliações registradas.`] : []),
    ...googleItems.map(x => x.label),
    ...(r.reachable ? ['Site acessível durante a análise.'] : []),
    ...(r.reachable && site?.https ? ['Conexão HTTPS identificada no site.'] : []),
  ];
  const dimIcons={site:Globe,google:MapPin,social:Share2,presence:MousePointerClick,ads:BarChart3};
  const dims=channelSummary(props).map(d=>({...d,...(gmnFocus && d.key==='site' && !props.website ? {status:'Não verificado' as const,detail:'Site não avaliado neste diagnóstico de Google Meu Negócio.'}:{}),icon:dimIcons[d.key as keyof typeof dimIcons]}));
  const opportunities = [
    ...(gmnFocus ? props.observations.map((finding,index)=>({title:index===0?'Situação do perfil no Google':'Próxima etapa no Google',finding,source:'Informações declaradas no formulário; validação complementar pendente',why:'A presença local facilita a descoberta de serviços.',impact:'Pode facilitar contatos de potenciais clientes, sem garantia de resultados.',action:index===0?'Confirmar a situação do perfil com o responsável e revisar as informações disponíveis.':'Definir e executar o plano de configuração ou otimização do perfil conforme a situação confirmada.'})) : []),
    ...(siteMissing ? [{title:'Presença digital própria', finding:'Não localizamos um site vinculado à empresa nos dados disponíveis. Isso não confirma sua inexistência.', source:'Endereço de site registrado na coleta', why:'Um site pode reunir informações, serviços e canais de contato em um ambiente próprio.', impact:'Pode facilitar a pesquisa e a decisão de potenciais clientes.', action:'Confirmar se já existe um site. Se não existir, avaliar a criação de um site institucional.'}] : []),
    ...(siteUnreachable ? [{title:'Disponibilidade do site',finding:'O endereço registrado não abriu durante a análise.',source:'Consulta ao endereço do site',why:'A disponibilidade é importante para que visitantes consultem informações.',impact:'Pode reduzir obstáculos de acesso se a falha for recorrente.',action:'Confirmar disponibilidade e diagnosticar a causa antes de propor mudanças.'}] : []),
    ...(r.reachable && site?.https === false ? [{title:'Conexão segura',finding:'HTTPS não identificado na coleta.',source:'Consulta técnica ao site',why:'Uma conexão protegida é relevante para a confiança do visitante.',impact:'Pode melhorar a segurança da navegação.',action:'Verificar certificado e redirecionamentos HTTPS.'}] : []),
    ...(r.reachable && site?.hasMetaDescription === false ? [{title:'Descrição para mecanismos de busca',finding:'Descrição da página não identificada.',source:'Consulta técnica ao site',why:'Uma descrição clara ajuda a apresentar o conteúdo da página nas buscas.',impact:'Pode melhorar a apresentação do resultado, sem garantia de posição.',action:'Revisar os metadados das páginas prioritárias.'}] : []),
    ...(r.reachable && site?.hasViewport === false ? [{title:'Experiência em dispositivos móveis',finding:'Configuração de viewport não identificada.',source:'Consulta técnica ao site',why:'A navegação móvel merece atenção.',impact:'Uma experiência adequada pode facilitar o acesso.',action:'Testar em telas pequenas e corrigir problemas confirmados.'}] : []),
    ...(r.reachable && site?.hasWhatsappLink===false && site?.hasContactForm===false ? [{title:'Caminho até o contato',finding:'Não identificamos formulário nem link de WhatsApp nas páginas verificadas.',source:'Consulta técnica ao site',why:'Uma rota de contato clara ajuda quem está pesquisando serviços.',impact:'Pode facilitar solicitações comerciais.',action:'Confirmar os canais existentes e avaliar uma chamada de contato visível.'}] : []),
    ...(r.reachable && typeof site?.pageSpeedScore==='number' && site.pageSpeedScore<50 ? [{title:'Desempenho no celular',finding:'PageSpeed móvel: '+site.pageSpeedScore+'/100 no teste registrado.',source:'PageSpeed Insights',why:'O desempenho pode influenciar a experiência de navegação.',impact:'A otimização pode reduzir atritos de acesso.',action:'Revisar as causas identificadas no relatório técnico.'}] : []),
    ...(r.reachable && site?.hasAdsPixel===false ? [{title:'Mensuração digital',finding:'Tags compatíveis de rastreamento não foram identificadas no HTML consultado.',source:'Consulta técnica ao site',why:'A mensuração ajuda a avaliar contatos e ações de marketing.',impact:'Pode melhorar a compreensão dos resultados.',action:'Verificar a configuração de mensuração com acesso autorizado. Isso não comprova ausência de anúncios.'}] : []),
    ...(r.reachable && site?.hasShareImage===false ? [{title:'Apresentação ao compartilhar',finding:'Imagem de compartilhamento não identificada.',source:'Consulta técnica ao site',why:'Uma prévia de link consistente ajuda a apresentar a marca.',impact:'Pode melhorar a clareza dos links compartilhados.',action:'Configurar e testar metadados de compartilhamento.'}] : []),
  ];
  const steps = buildProposal(r).filter(st => opportunities.length > 0 && (st.service === 'site_institucional' || (r.reachable && st.service === 'consultoria'))).slice(0,3);
  const nav = [['resumo','Resumo'],['oportunidades','Oportunidades'],['raio-x','Raio-X'],['plano','Plano de ação']];
  const journey = [
    ['Descoberta','Pesquisa, indicações e canais digitais.'],
    ['Validação','Reputação, avaliações e informações públicas.'],
    ['Consideração','Serviços, diferenciais e respostas a dúvidas.'],
    ['Decisão','Confiança e clareza sobre o próximo passo.'],
    ['Conversão',r.local?'Contato ou agendamento.':'Contato ou solicitação de proposta.'],
  ];
  return <div data-muvens-diagnostic className="min-h-screen bg-[#F7F7F4] pb-20 text-neutral-900 sm:pb-0" style={{fontFamily:'"Helvetica Neue", Helvetica, Arial, sans-serif'}}>
    <header className="bg-black text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <span className="flex items-center gap-3"><img src="/logo-muvens.svg" alt="Muvens" className="h-9 w-auto"/><span className="font-semibold tracking-[.2em]">MUVENS</span></span>
        <span className="text-xs uppercase tracking-widest text-white/70">Diagnóstico gratuito</span>
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-5 sm:px-8 sm:pb-14 sm:pt-10">
        <p className={`text-xs font-semibold uppercase tracking-widest text-[#DCEA1E] ${styles.heroEntry}`}>{props.category || seg.label}{props.generatedAt ? ' · ' + props.generatedAt : ''}</p>
        <h1 className={`mt-5 max-w-4xl text-3xl font-semibold leading-[1.08] tracking-tight sm:text-5xl ${styles.heroEntry}`} style={{animationDelay:'70ms'}}>{headline}</h1>
        <p className={`mt-5 max-w-2xl text-lg text-white/80 ${styles.heroEntry}`} style={{animationDelay:'130ms'}}>Veja o que identificamos na sua presença digital e quais melhorias podem facilitar o próximo passo de seus clientes.</p>
        <a href="#oportunidades" className={`mt-8 inline-flex items-center gap-2 rounded-full bg-[#DCEA1E] px-6 py-3 text-sm font-semibold text-black ${styles.cta} ${styles.heroEntry}`} style={{animationDelay:'190ms'}}>Conheça as oportunidades identificadas <ArrowRight className="h-4 w-4"/></a>
        <div className={`mt-8 grid grid-cols-2 gap-x-3 gap-y-5 border-t border-white/20 pt-6 sm:gap-4 sm:grid-cols-4 ${styles.metrics}`}>
          {googleRating != null && <div className={styles.metric}><span className={styles.metricIcon}><Star aria-hidden="true" className="h-5 w-5"/></span><p className="mt-3 text-3xl sm:text-4xl font-semibold tabular-nums text-[#DCEA1E]"><MetricNumber value={googleRating} decimals={1} suffix="/5"/></p><p className="mt-1.5 text-sm text-white/70">Nota no Google</p></div>}
          {props.reviews != null && <div className={styles.metric}><span className={styles.metricIcon}><MessageSquareText aria-hidden="true" className="h-5 w-5"/></span><p className="mt-3 text-3xl sm:text-4xl font-semibold tabular-nums"><MetricNumber value={props.reviews}/></p><p className="mt-1.5 text-sm text-white/70">Avaliações registradas</p></div>}
          <div className={styles.metric}><span className={styles.metricIcon}><TriangleAlert aria-hidden="true" className="h-5 w-5"/></span><p className="mt-3 text-3xl sm:text-4xl font-semibold tabular-nums text-[#DCEA1E]"><MetricNumber value={opportunities.length}/></p><p className="mt-1.5 text-sm text-white/70">Pontos para revisar</p></div>
          <div className={styles.metric}><span className={styles.metricIcon}><Globe aria-hidden="true" className="h-5 w-5"/></span><p className="mt-3 text-xl sm:text-2xl font-semibold">{siteMissing?'Não localizado':r.reachable?'Acessível':siteUnreachable?'A confirmar':'Não avaliado'}</p><p className="mt-1.5 text-sm text-white/70">Site institucional</p></div>
        </div>
      </div>
    </header>
    <DiagnosticNav items={nav}/>
    <main className="mx-auto max-w-6xl space-y-10 px-5 py-8 sm:px-8 sm:py-12">
      <section id="resumo" className="scroll-mt-20">
        <p className={label}>Resumo executivo</p><h2 className={heading}>O que esta análise revela</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <article className={panel}><h3 className="text-xl font-semibold">O cenário atual</h3><p className="mt-3 leading-relaxed text-neutral-700">{goodReputation?'A reputação registrada no Google é um ponto favorável. ':''}{siteMissing?'O site próprio não foi localizado nas informações disponíveis; vale confirmar.':siteUnreachable?'O site registrado não pôde ser acessado na coleta.':r.reachable?'O site estava acessível durante a análise.':'A cobertura da análise é limitada.'} Os demais canais precisam de avaliação específica.</p></article>
          <article className="rounded-2xl bg-black p-6 text-white sm:p-8"><h3 className="text-xl font-semibold text-[#DCEA1E]">O próximo passo</h3><p className="mt-3 leading-relaxed text-white/80">Priorizar oportunidades apoiadas pelos dados e confirmar as lacunas antes de definir investimentos.</p></article>
        </div>
      </section>
      {strengths.length > 0 && <section><p className={label}>Pontos fortes</p><h2 className={heading}>O que já está funcionando</h2><div className="mt-6 grid gap-4 sm:grid-cols-2">{strengths.map(x=><div key={x} className={panel+' flex gap-3'}><CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-700"/><p>{x}</p></div>)}</div></section>}
      <section id="oportunidades" className="scroll-mt-20"><p className={label}>Evidências e oportunidades</p><h2 className={heading}>Onde vale investir atenção</h2>
        <div className="mt-6 grid gap-3 lg:grid-cols-2">{opportunities.map((o,i)=><article key={o.title} className={panel}><p className="inline-flex items-center gap-2 rounded-lg bg-[#DCEA1E]/30 px-3 py-1 text-xs font-semibold text-neutral-900">Ponto {String(i+1).padStart(2,'0')}</p><h3 className="mt-3 text-xl font-semibold">{o.title}</h3><div className="mt-4 grid gap-3">{[['O que identificamos',o.finding],['O que recomendamos',o.action]].map(([t,v])=><div key={t}><h4 className="font-semibold">{t}</h4><p className="mt-1 text-sm leading-relaxed text-neutral-700">{v}</p></div>)}</div><p className="mt-3 text-sm leading-relaxed text-neutral-700">{o.impact}</p><p className="mt-4 border-t border-neutral-200 pt-3 text-xs text-neutral-600">Fonte: {o.source}. {props.generatedAt?'Registro da análise: '+props.generatedAt+'.':'Data da coleta não disponível.'}</p></article>)}
        {opportunities.length===0 && <p className={panel}>Os dados disponíveis ainda não sustentam recomendações específicas. Uma auditoria complementar pode ajudar a definir prioridades.</p>}</div>
      </section>
      <section id="raio-x" className="scroll-mt-20"><p className={label}>Raio-X digital</p><h2 className={heading}>Como está a presença digital hoje</h2><p className="mt-3 text-neutral-700">O que foi observado e o que ainda precisa ser confirmado, por dimensão.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{dims.map(({icon:Icon,...d})=><article key={d.title} className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><Icon className="h-6 w-6"/><span className={`text-xs font-semibold ${d.status==='Revisar'?'text-amber-800':'text-neutral-600'}`}>{d.status==='Não verificado'?'Não avaliado':d.status}</span></div><h3 className="mt-4 text-lg font-semibold">{d.title}</h3><p className="mt-2 text-sm leading-relaxed text-neutral-700">{d.detail}</p>{d.source&&<a className="mt-2 inline-block text-xs underline text-neutral-600" href={d.source} target="_blank" rel="noopener noreferrer">Fonte consultada{d.checkedAt?' · '+new Date(d.checkedAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):''}</a>}</article>)}</div>
      </section>
      <details className={panel}><summary className="cursor-pointer font-semibold">Jornada do cliente · {seg.label}</summary><h2 className="mt-3 text-xl font-semibold">Da descoberta à conversão</h2><p className="mt-3 max-w-3xl text-neutral-700">{seg.behavior} Modelo ilustrativo do segmento, não uma jornada medida nesta empresa.</p><ol className="mt-6 grid gap-3 md:grid-cols-5">{journey.map(([t,d],i)=><li key={t} className="rounded-2xl bg-black p-5 text-white"><span className="text-lg font-semibold text-[#DCEA1E]">{String(i+1).padStart(2,'0')}</span><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-2 text-sm text-white/80">{d}</p></li>)}</ol></details>
      <section id="plano" className="scroll-mt-20"><p className={label}>Plano de ação</p><h2 className={heading}>Próximos passos para {props.name}</h2><ol className="mt-6 space-y-4">
        <li className={panel}><h3 className="text-xl font-semibold">01 · Confirmar o cenário</h3><p className="mt-2 text-neutral-700">Validar as informações do diagnóstico com a equipe e identificar o que faz sentido para o momento do negócio.</p></li>
        {siteMissing && <li className={panel}><h3 className="text-xl font-semibold">02 · Estruturar a presença digital própria, se necessário</h3><p className="mt-2 text-neutral-700">Caso a ausência de site seja confirmada, avaliar um site institucional com apresentação dos serviços, informações de contato e experiência móvel.</p></li>}
        {!siteMissing && opportunities.map((o,i)=><li key={o.title} className={panel}><h3 className="text-xl font-semibold">{String(i+2).padStart(2,'0')} · {o.title}</h3><p className="mt-2 text-neutral-700">{o.action}</p></li>)}
        {siteMissing && steps.length>0 && <li className="text-sm text-neutral-600">Possíveis entregas, se o projeto fizer sentido: {steps[0].deliverables.join('; ')}.</li>}
      </ol><p className="mt-4 text-sm text-neutral-600">Escopo, investimento e prazos são definidos após uma conversa. Sem garantia de resultados.</p></section>
      <section className="rounded-2xl bg-black p-6 text-white sm:p-8"><p className="text-xs font-semibold uppercase tracking-widest text-[#DCEA1E]">Quem é a Muvens</p><h2 className="mt-3 max-w-3xl text-3xl font-semibold sm:text-4xl">{MUVENS.tagline}</h2><p className="mt-4 max-w-3xl leading-relaxed text-white/80">{MUVENS.about}</p></section>
      <section className="rounded-2xl bg-[#DCEA1E] p-6 text-center sm:p-10"><h2 className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">Vamos conversar sobre as oportunidades de {props.name}?</h2><p className="mx-auto mt-4 max-w-xl">Uma conversa gratuita e sem compromisso para entender quais ações fazem sentido para o seu negócio.</p><div className="mt-6"><Cta dark/></div></section>
    </main>
    <footer className="border-t border-neutral-200 bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-6 text-xs text-neutral-600 sm:px-8"><img src="/logo-muvens.svg" alt="Muvens" className="h-6 rounded bg-black p-1"/><p>Análise preliminar baseada nas informações disponíveis; não substitui auditoria completa. {props.generatedAt && 'Registro da análise: '+props.generatedAt+'.'} <a href="/privacidade" className="underline">Privacidade</a></p></div></footer>
    {cta && <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black p-3 text-center sm:hidden"><Cta/></div>}
  </div>;
}

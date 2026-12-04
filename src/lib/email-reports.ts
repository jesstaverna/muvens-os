import 'server-only';
import { getTrafficReport } from '@/lib/meta-ads/traffic-report';
import { createAdminClient } from '@/lib/supabase/admin';
import { googleAdsEmailSection } from '@/lib/google-ads/email';

export type ReportKind = 'daily' | 'weekly' | 'monthly';
const titles = {daily:'Resumo diário',weekly:'Desempenho semanal',monthly:'Fechamento mensal'};
const iso = (d: Date) => d.toISOString().slice(0,10);
const shift = (s: string,n: number) => iso(new Date(Date.parse(s)+n*86400000));
export function reportPeriod(kind: ReportKind, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const to = shift(today,-1);
  const from = kind==='monthly' ? to.slice(0,7)+'-01' : shift(to,kind==='weekly'?-6:0);
  const prevTo = shift(from,-1);
  const prevFrom = kind==='monthly' ? prevTo.slice(0,7)+'-01' : shift(prevTo,kind==='weekly'?-6:0);
  return {today,from,to,prevFrom,prevTo};
}
const fmt = (v: number|null, currency=false) => v===null?'Indisponível':new Intl.NumberFormat('pt-BR',currency?{style:'currency',currency:'BRL'}:{}).format(v);
const br = (s:string) => s.split('-').reverse().join('/');
const esc = (s:string) => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c));
export async function buildReport(kind:ReportKind, now=new Date()) {
  const p=reportPeriod(kind,now);
  const db=createAdminClient();
  const count = async (q:PromiseLike<{count:number|null;error:unknown}>)=>{const r=await q;return r.error?null:r.count;};
  const metric = async(from:string,to:string)=>{const r=await db.rpc('dashboard_metrics',{p_from:from,p_to:to,p_client:null});return r.error?null:r.data as Record<string,unknown>|null;};
  const [m,prev,leads,oldLeads,late,active,created,goal] = await Promise.all([
    metric(p.from,p.to),metric(p.prevFrom,p.prevTo),
    count(db.from('leads').select('id',{count:'exact',head:true}).gte('created_at',p.from+'T00:00:00-03:00').lt('created_at',shift(p.to,1)+'T00:00:00-03:00')),
    count(db.from('leads').select('id',{count:'exact',head:true}).gte('created_at',p.prevFrom+'T00:00:00-03:00').lt('created_at',shift(p.prevTo,1)+'T00:00:00-03:00')),
    count(db.from('tasks').select('id',{count:'exact',head:true}).lt('due_on',p.today).in('status',['solicitada','aguardando_cliente','a_fazer','em_andamento','produzido','enviado','ajustes','aprovado'])),
    count(db.from('projects').select('id',{count:'exact',head:true}).eq('status','em_andamento')),
    count(db.from('tasks').select('id',{count:'exact',head:true}).gte('created_at',p.from+'T00:00:00-03:00').lt('created_at',shift(p.to,1)+'T00:00:00-03:00')),
    kind==='monthly'?db.from('goals').select('revenue_target,basis').eq('period_type','mensal').eq('period_start',p.from).maybeSingle():Promise.resolve({data:null,error:null})
  ]);
  const start=p.from+'T00:00:00-03:00', end=shift(p.to,1)+'T00:00:00-03:00';
  const head=(table:string)=>db.from(table).select('id',{count:'exact',head:true});
  const [prospects,qualified,emails,whats,views,plans,traffic]=await Promise.all([
    count(head('prospects').gte('created_at',start).lt('created_at',end)),
    count(head('prospects').gte('created_at',start).lt('created_at',end).gte('score',61)),
    count(head('outreach_messages').eq('channel','email').eq('status','enviada').gte('sent_at',start).lt('sent_at',end)),
    count(head('outreach_messages').eq('channel','whatsapp_manual').eq('status','enviada').gte('sent_at',start).lt('sent_at',end)),
    count(head('prospects').gte('report_first_viewed_at',start).lt('report_first_viewed_at',end)),
    count(head('marketing_activities').gte('planned_on',p.from).lte('planned_on',p.to)),
    getTrafficReport('muvens','custom',p.from,p.to).catch(()=>null)
  ]);
  const googleAdsHtml=await googleAdsEmailSection(p);
  const ad=traffic?.state==='connected'?traffic.total:undefined;
  const val=(obj:Record<string,unknown>|null,k:string)=>obj?.[k]==null||!Number.isFinite(Number(obj[k]))?null:Number(obj[k]);
  const delta=(a:number|null,b:number|null,lower=false)=>{
    if(a===null||b===null)return '';
    if(b===0)return a===0?'<span style="color:#606060">Sem alteração</span>':'<span style="color:#606060">Anterior: 0</span>';
    const change=(a-b)/Math.abs(b)*100;
    const color=change===0?'#606060':(change>0)!==lower?'#166534':'#b42318';
    return '<span style="color:'+color+';font-size:11px">'+(change>0?'↑ +':change<0?'↓ ':'– ')+change.toLocaleString('pt-BR',{maximumFractionDigits:1})+'% vs. anterior</span>';
  };
  const row=(label:string,a:number|null,b:number|null=null,currency=false)=>{
    return '<tr><td style="padding:11px 0;border-bottom:1px solid #ededed;color:#444">'+esc(label)+'</td><td align="right" style="padding:11px 0;border-bottom:1px solid #ededed;font-weight:bold">'+fmt(a,currency)+(b!==null?'<br>'+delta(a,b):'')+'</td></tr>';
  };
  const section=(title:string,rows:string)=>'<h2 style="font-size:19px;letter-spacing:-.4px;margin:30px 0 10px;border-top:2px solid #151810;padding-top:15px">'+esc(title)+'</h2><table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px">'+rows+'</table>';
  const tile=(label:string,a:number|null,b:number|null=null,currency=false,lower=false)=>'<td width="50%" style="padding:4px;vertical-align:top"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e4dc;background:#f7f8f2;border-radius:10px"><tr><td style="padding:14px"><div style="font-size:12px;color:#555">'+esc(label)+'</div><div style="font-size:23px;font-weight:bold;line-height:1.5;color:#151810">'+fmt(a,currency)+'</div>'+delta(a,b,lower)+'</td></tr></table></td>';
  const tiles=(items:string[])=>'<table role="presentation" width="100%" cellspacing="0" cellpadding="0">'+Array.from({length:Math.ceil(items.length/2)},(_,i)=>'<tr>'+items.slice(i*2,i*2+2).join('')+'</tr>').join('')+'</table>';
  const link=(url:string,label:string)=>'<p style="font-size:12px"><a style="color:#455500;font-weight:bold" href="https://muvens-os.vercel.app'+url+'">'+esc(label)+' →</a></p>';
  const bars=(items:{name:string;value:number|null}[])=>{
    const max=Math.max(1,...items.map(i=>i.value??0));
    return items.map(i=>'<div style="margin:12px 0"><div style="font-size:13px">'+esc(i.name)+' · <strong>'+fmt(i.value)+'</strong></div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:5px;background:#ededed"><tr>'+((i.value??0)>0?'<td width="'+Math.round((i.value??0)/max*100)+'%" height="9" bgcolor="#a9c900"></td>':'')+'<td height="9"></td></tr></table></div>').join('');
  };
  const financial=['contracted','issued','received','mrr','receivable_open'] as const;
  const labels=['Contratado','Emitido','Recebido','Receita recorrente (atual)','Contas a receber (atual)'];
  const goalTarget=goal.data?.revenue_target==null?null:Number(goal.data.revenue_target);
  const basis=goal.data?.basis==='contratado'?'contracted':goal.data?.basis==='emitido'?'issued':'received';
  const goalActual=val(m,basis);
  const goalPct=goalTarget!==null&&goalTarget>0&&goalActual!==null?goalActual/goalTarget*100:null;
  const summary=tiles([tile('Novos leads',leads,oldLeads),tile('Propostas enviadas',val(m,'proposals_sent'),val(prev,'proposals_sent')),tile('Contratado',val(m,'contracted'),val(prev,'contracted'),true),tile('Tarefas atrasadas',late)]);
  const priorities=[...(late!==null&&late>0?[{text:late+' tarefa(s) com prazo vencido. Revise as entregas prioritárias.',href:'/projetos?view=lista'}]:[]),...(leads!==null&&leads>0?[{text:leads+' novo(s) lead(s) no período. Defina o próximo contato.',href:'/crm'}]:[]),...(val(m,'negotiations_open')!==null&&val(m,'negotiations_open')!>0?[{text:'Revise as negociações abertas e os próximos follow-ups.',href:'/crm'}]:[]),...(ad?.spend!==undefined&&ad.spend>0&&ad.leads===undefined?[{text:'Meta Ads registrou investimento, mas a métrica de leads está indisponível. Confira a mensuração.',href:'/trafego?brand=muvens'}]:[])].slice(0,3);
  const priorityHtml='<h2 style="font-size:19px;margin:20px 0 10px">Prioridades da agência</h2>'+ (priorities.length?priorities.map((n,i)=>'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0;background:#f5f6ed"><tr><td style="padding:12px;font-size:13px"><strong>'+String(i+1).padStart(2,'0')+' · </strong>'+esc(n.text)+link(n.href,'Ver no painel')+'</td></tr></table>').join(''):'<p style="font-size:14px;color:#555">Nenhuma prioridade automática identificada nos indicadores disponíveis.</p>');
  const funnelHtml='<h2 style="font-size:19px;margin:28px 0 10px">Movimentação comercial</h2>'+bars([{name:'Leads recebidos',value:leads},{name:'Propostas enviadas',value:val(m,'proposals_sent')},{name:'Contratos fechados',value:val(m,'contracts_closed')}])+'<p style="font-size:11px;color:#666">Volumes de eventos do período, não conversão de uma mesma coorte.</p>'+link('/crm','Abrir CRM');
  const campaignHtml=traffic?.state==='connected'&&traffic.campaigns.some(c=>c.metrics)?'<h2 style="font-size:18px;margin:24px 0 8px">Campanhas Meta Ads</h2>'+traffic.campaigns.filter(c=>c.metrics).sort((a,b)=>(b.metrics?.spend??0)-(a.metrics?.spend??0)).slice(0,8).map(c=>'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0;border:1px solid #e4e4e4"><tr><td style="padding:12px"><strong style="font-size:14px">'+esc(c.name)+'</strong><p style="font-size:12px;color:#555;margin:8px 0 0">Investimento: '+fmt(traffic.account?.currency==='BRL'?c.metrics?.spend??null:null,true)+' · Leads Meta: '+fmt(c.metrics?.leads??null)+' · Cliques: '+fmt(c.metrics?.clicks??null)+'</p></td></tr></table>').join('')+link('/trafego?brand=muvens','Abrir campanhas'):'';
  const goalBar=goalPct===null?'':'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ededed;margin:10px 0"><tr>'+(goalPct>0?'<td bgcolor="#a9c900" height="12" width="'+Math.min(100,Math.max(0,goalPct))+'%"></td>':'')+'<td height="12"></td></tr></table>';
  const subject='MUVENS OS | '+titles[kind]+' | '+br(p.from)+' a '+br(p.to);
  const html='<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f4f4;font-family:Arial,sans-serif;color:#171717"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fff"><tr><td style="background:#11170f;padding:28px;color:white"><div style="color:#dcea1e;font-size:30px;font-weight:bold">muvens.</div><h1 style="font-size:24px">'+titles[kind]+'</h1><p>'+br(p.from)+' a '+br(p.to)+'</p></td></tr><tr><td style="padding:24px"><p>Confira os indicadores da agência no período. Comparação: '+br(p.prevFrom)+' a '+br(p.prevTo)+'.</p>'+summary+priorityHtml+funnelHtml+section('Comercial',row('Novos leads',leads,oldLeads)+row('Propostas enviadas',val(m,'proposals_sent'),val(prev,'proposals_sent'))+row('Contratos fechados',val(m,'contracts_closed'),val(prev,'contracts_closed'))+row('Negociações abertas (atual)',val(m,'negotiations_open')))+section('Operação',row('Tarefas criadas',created)+row('Tarefas atrasadas (atual)',late)+row('Projetos ativos (atual)',active))+section('Radar e prospecção',row('Empresas identificadas',prospects)+row('Novas empresas com nota acima de 60 (atual)',qualified)+row('E-mails enviados',emails)+row('Contatos WhatsApp registrados',whats)+row('Diagnósticos visualizados pela primeira vez',views))+section('Meta Ads',row('Investimento (BRL)',traffic?.account?.currency==='BRL'?ad?.spend??null:null,null,true)+row('Leads atribuídos pela Meta',ad?.leads??null)+row('Custo por lead (BRL)',traffic?.account?.currency==='BRL'?ad?.cpl??null:null,null,true)+row('Alcance',ad?.reach??null)+row('Cliques',ad?.clicks??null)+row('Custo por clique (BRL)',traffic?.account?.currency==='BRL'?ad?.cpc??null:null,null,true))+campaignHtml+googleAdsHtml+section('Marketing',row('Atividades planejadas',plans))+section('Financeiro',financial.map((k,i)=>row(labels[i],val(m,k),i<3?val(prev,k):null,true)).join(''))+(kind==='monthly'?section('Meta mensal',row('Meta',goalTarget,null,true)+row('Realizado na base da meta',goalActual,null,true)+'<tr><td colspan="2" style="padding:12px">Atingimento: '+(goalPct===null?'Indisponível':fmt(goalPct)+'%')+goalBar+'</td></tr>'):'')+'<p style="color:#666;font-size:12px">Métricas orgânicas de redes sociais ainda não incluídas. Dados de Meta Ads seguem o fuso da conta de anúncios. Indicadores indisponíveis não são tratados como zero.</p><p style="margin-top:28px"><a href="https://muvens-os.vercel.app" style="background:#dcea1e;color:#111;padding:14px 22px;text-decoration:none;font-weight:bold">Acessar Muvens OS</a></p></td></tr><tr><td style="padding:20px;background:#eee;color:#666;font-size:12px">Relatório interno · MUVENS OS</td></tr></table></td></tr></table></body></html>';
  return {subject,html,period:p};
}

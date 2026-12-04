import { requireModule, flash } from '@/lib/session';
import { PageHeader } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { buildReport } from '@/lib/email-reports';
export const dynamic='force-dynamic';
const back='/configuracoes/relatorios';
async function sendTest(){
  'use server';
  const {profile}=await requireModule('configuracoes');
  if(profile.role!=='admin')flash('/dashboard','err','Acesso restrito.');
  const key=process.env.RESEND_API_KEY,from=process.env.REPORTS_FROM_EMAIL,to=process.env.REPORTS_TO_EMAIL;
  if(process.env.VERCEL_ENV!=='production'||!key||!from||!to)flash(back,'err','Configure o serviço de e-mail em produção.');
  let ok=false;
  try{
    const report=await buildReport('daily');
    const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'muvens-report/test/'+report.period.today},body:JSON.stringify({from,to:[to],subject:'[TESTE] '+report.subject,html:report.html})});
    ok=res.ok;
  }catch{}
  if(!ok)flash(back,'err','O provedor não confirmou o envio.');
  flash(back,'ok','Envio de teste aceito pelo provedor.');
}
export default async function Reports(){
  const {profile}=await requireModule('configuracoes');
  if(profile.role!=='admin')flash('/dashboard','err','Acesso restrito.');
  const ready=!!(process.env.RESEND_API_KEY&&process.env.REPORTS_FROM_EMAIL&&process.env.REPORTS_TO_EMAIL);
  return <><PageHeader title="Relatórios automáticos" subtitle="Resumo da operação por e-mail"/><section className="card space-y-4"><h2 className="font-semibold">Preferências de envio</h2><p className="text-sm">Destinatário: {process.env.REPORTS_TO_EMAIL||'Não configurado'}</p><p className="text-sm">Horário: 8h (Brasília)</p><ul className="space-y-2 text-sm"><li>Diário · todos os dias</li><li>Semanal · segunda-feira</li><li>Mensal · dia 1</li></ul><p className="text-sm">Serviço de e-mail: {ready?'Variáveis presentes (entrega não verificada)':'Configuração pendente'}</p><p className="text-sm">Agendamento: {process.env.REPORTS_ENABLED==='true'?'Habilitado na configuração':'Desabilitado'}</p><p className="text-xs text-muted">Nesta versão, o destinatário e a ativação são definidos nas variáveis de ambiente da Vercel.</p><form action={sendTest}><SubmitButton className="btn btn-primary" pendingText="Enviando…">Enviar relatório de teste</SubmitButton></form></section></>;
}

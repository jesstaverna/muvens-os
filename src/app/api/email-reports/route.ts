import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { buildReport, reportPeriod, type ReportKind } from '@/lib/email-reports';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest) {
  const secret=process.env.CRON_SECRET;
  const got=req.headers.get('authorization')??'';
  const a=Buffer.from(got),b=Buffer.from('Bearer '+(secret??''));
  if(!secret||a.length!==b.length||!timingSafeEqual(a,b))return NextResponse.json({error:'unauthorized'},{status:401});
  if(process.env.VERCEL_ENV!=='production'||process.env.REPORTS_ENABLED!=='true')return NextResponse.json({ok:false,reason:'disabled'});
  const apiKey=process.env.RESEND_API_KEY,from=process.env.REPORTS_FROM_EMAIL,to=process.env.REPORTS_TO_EMAIL;
  if(!apiKey||!from||!to)return NextResponse.json({error:'email_configuration_missing'},{status:503});
  const now=new Date(), today=reportPeriod('daily',now).today;
  const kinds:ReportKind[]=['daily'];
  if(new Date(today+'T12:00:00Z').getUTCDay()===1)kinds.push('weekly');
  if(today.endsWith('-01'))kinds.push('monthly');
  const results=[];
  for(const kind of kinds){
    try{
      const report=await buildReport(kind,now);
      const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':'muvens-report/'+kind+'/'+report.period.today},body:JSON.stringify({from,to:[to],subject:report.subject,html:report.html})});
      results.push({kind,ok:res.ok,status:res.status});
    }catch{results.push({kind,ok:false,status:500});}
  }
  return NextResponse.json({results},{status:results.every(x=>x.ok)?200:502});
}

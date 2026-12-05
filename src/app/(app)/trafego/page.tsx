import Link from 'next/link';
import {PageHeader,Tabs} from '@/components/ui';
import {requireModule} from '@/lib/session';
import {adsPeriod,campaignState} from '@/lib/meta-ads/period';
import {getTrafficReport} from '@/lib/meta-ads/traffic-report';
import {TrafficDashboard} from './TrafficDashboard';
import {GoogleAdsDashboard,type GoogleAdsParams} from '../marketing/GoogleAdsDashboard';
import {MetaGmnPanel} from '../marketing/MetaGmnPanel';
import {analyticsDays} from '@/lib/instagram/analytics-period';
export const dynamic='force-dynamic';
export const metadata={title:'Tráfego Pago'};
type Params=GoogleAdsParams&{brand?:string;platform?:string;period?:string;since?:string;until?:string;status?:string};
export default async function Traffic({searchParams}:{searchParams:Promise<Params>}){
 const {supabase,profile}=await requireModule('trafego');
 // Preserve the existing admin-only account boundary.
 if(profile.role!=='admin')return <><PageHeader title="Tráfego Pago" subtitle="Contas autorizadas"/><div className="card">Nenhuma conta de anúncios atribuída ao seu perfil.</div></>;
 const p=await searchParams,brand=p.brand==='guria'?'guria':'muvens',platform=p.platform==='google'?'google':'meta';
 const href=(channel:string,b:string=brand)=>'/trafego?brand='+b+'&platform='+channel;
 const period=adsPeriod(p.period),status=campaignState(p.status);
 return <>
  <PageHeader title="Tráfego Pago" subtitle="Campanhas, investimento e resultados · somente leitura"/>
  <div className="mb-3 flex flex-wrap gap-2" aria-label="Marca">{(['muvens','guria'] as const).map(x=><Link key={x} href={href(platform,x)} aria-current={brand===x?'true':undefined} className={'btn btn-sm '+(brand===x?'!bg-lime !text-black':'')}>{x==='muvens'?'Muvens Agência':'Guria do Design'}</Link>)}</div>
  <Tabs current={platform} items={[{key:'meta',label:'Meta Ads',href:href('meta')},{key:'google',label:'Google Ads',href:href('google')}]}/>
  {platform==='google'?<GoogleAdsDashboard supabase={supabase} brand={brand} sp={p} role={profile.role}/>:<>
    <TrafficDashboard brand={brand} period={period} status={status} report={await getTrafficReport(brand,period,p.since,p.until,p.campaign)} customSince={p.since} customUntil={p.until}/>
    {brand==='muvens'&&<div className="mt-4"><p className="mb-2 text-xs text-muted">Funil do formulário instantâneo · últimos {analyticsDays(['7','14','28'].includes(period)?period:'7')} dias completos (período próprio).</p><MetaGmnPanel supabase={supabase} days={analyticsDays(['7','14','28'].includes(period)?period:'7')}/></div>}
  </>}
 </>;
}

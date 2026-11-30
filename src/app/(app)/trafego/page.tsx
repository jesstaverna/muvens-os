import Link from 'next/link';
import { PageHeader,Stat } from '@/components/ui';
import { requireModule } from '@/lib/session';
import { adsPeriod,campaignState } from '@/lib/meta-ads/period';
import { getTrafficReport } from '@/lib/meta-ads/traffic-report';
import { TrafficDashboard } from './TrafficDashboard';
export const dynamic='force-dynamic';
export const metadata={title:'Tráfego Pago'};
export default async function Traffic({searchParams}:{searchParams:Promise<{brand?:string;period?:string;since?:string;until?:string;status?:string;campaign?:string}>}){
 const {profile}=await requireModule('trafego');
 // Internal brand credentials were previously restricted to marketing admins.
 // Do not expose them to client/staff accounts until account assignment exists.
 if(profile.role!=='admin')return <><PageHeader title="Tráfego Pago" subtitle="Contas autorizadas"/><div className="card">Nenhuma conta de anúncios atribuída ao seu perfil.</div></>;
 const p=await searchParams;
 const brand=p.brand==='guria'?'guria':'muvens',period=adsPeriod(p.period),status=campaignState(p.status);
 const report=await getTrafficReport(brand,period,p.since,p.until,p.campaign);
 return <><PageHeader title="Tráfego Pago" subtitle="Desempenho das campanhas · Meta Ads" actions={<Link className="btn btn-sm" href={'/marketing?brand='+brand+'&tab=ads'}>Central de Marketing</Link>}/><TrafficDashboard brand={brand} period={period} status={status} report={report} customSince={p.since} customUntil={p.until}/></>;
}

import {NextResponse} from 'next/server';
import {requireModule} from '@/lib/session';
import {INDUSTRIAL_PREFIX} from '@/lib/prospecting/industrial';
import {industrialCsv} from '@/lib/prospecting/industrial-export';
import {isSuppressed,type RadarRow,type Suppression} from '@/lib/prospecting/consultative';
import {industrialReviewResult,readIndustrialReview} from '@/lib/prospecting/industrial-review';
export const dynamic='force-dynamic';
export async function GET(){
 const {supabase,profile}=await requireModule('prospeccao');
 if(!['admin','comercial'].includes(profile.role))return NextResponse.json({error:'forbidden'},{status:403});
 const [c,b]=await Promise.all([supabase.from('prospect_campaigns').select('id,city,niche').like('name',INDUSTRIAL_PREFIX+'%').limit(1000),supabase.from('suppression_list').select('email,domain,phone').limit(1000)]);
 if(c.error||b.error||(c.data??[]).length>=1000||(b.data??[]).length>=1000)return NextResponse.json({error:'dados_indisponiveis'},{status:503});
 const campaigns=new Map((c.data??[]).map(x=>[x.id,x]));
 const p=campaigns.size?await supabase.from('prospects').select('*,prospect_qualifications(score_evidence,fit,interest,next_action)').in('campaign_id',[...campaigns.keys()]).order('score',{ascending:false,nullsFirst:false}).limit(300):{data:[],error:null};
 if(p.error)return NextResponse.json({error:'dados_indisponiveis'},{status:503});
 const rows=(p.data??[]).map(x=>{const q=Array.isArray(x.prospect_qualifications)?x.prospect_qualifications[0]:x.prospect_qualifications;const campaign=campaigns.get(x.campaign_id);
 return {name:x.name,city:campaign?.city,segment:campaign?.niche,website:x.website,phone:x.phone,email:x.email,status:x.status,scoreEvidence:q?.score_evidence,blocked:!!x.lead_id||!['novo','analisado','aprovado','contatado'].includes(x.status)||q?.fit==='poor'||['interested','not_now','not_interested'].includes(q?.interest??'')||q?.next_action==='none'||isSuppressed(x as RadarRow,(b.data??[]) as Suppression[])};});
 rows.sort((a,b)=>{const x=industrialReviewResult(readIndustrialReview(a.scoreEvidence)),y=industrialReviewResult(readIndustrialReview(b.scoreEvidence));return Number(y.status==='qualificado')-Number(x.status==='qualificado')||y.score-x.score;});
 return new NextResponse(industrialCsv(rows),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="muvens-radar-industrial.csv"','Cache-Control':'private, no-store'}});
}

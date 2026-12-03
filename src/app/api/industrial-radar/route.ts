import {timingSafeEqual} from 'node:crypto';
import {NextResponse,type NextRequest} from 'next/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {runIndustrialWeek} from '@/lib/prospecting/industrial-run';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;const got=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'')??'';
 if(!secret||Buffer.byteLength(got)!==Buffer.byteLength(secret)||!timingSafeEqual(Buffer.from(got),Buffer.from(secret)))return NextResponse.json({error:'unauthorized'},{status:401});
 try{const result=await runIndustrialWeek(createAdminClient());return NextResponse.json(result,{status:'partial' in result&&result.partial?500:200});}catch{return NextResponse.json({error:'industrial_radar_failed'},{status:500});}
}

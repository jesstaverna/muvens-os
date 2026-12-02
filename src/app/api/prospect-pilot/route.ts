import {timingSafeEqual} from 'node:crypto';
import {NextResponse,type NextRequest} from 'next/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {runProspectPilot} from '@/lib/prospecting/pilot';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;const got=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'')??'';
 if(!secret||Buffer.byteLength(got)!==Buffer.byteLength(secret)||!timingSafeEqual(Buffer.from(got),Buffer.from(secret)))return NextResponse.json({error:'unauthorized'},{status:401});
 try{return NextResponse.json(await runProspectPilot(createAdminClient()));}catch{return NextResponse.json({error:'pilot_failed'},{status:500});}
}

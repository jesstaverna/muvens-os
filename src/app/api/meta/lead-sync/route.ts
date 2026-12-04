import {timingSafeEqual} from 'node:crypto';
import {NextResponse,type NextRequest} from 'next/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {appUrl} from '@/lib/app-url';
import {syncMetaLeads} from '@/lib/meta/lead-sync';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;
 const a=Buffer.from(req.headers.get('authorization')??''),b=Buffer.from('Bearer '+(secret??''));
 if(!secret||a.length!==b.length||!timingSafeEqual(a,b))return NextResponse.json({error:'unauthorized'},{status:401});
 const r=await syncMetaLeads(createAdminClient(),appUrl()||new URL(req.url).origin);
 if(!r.ok)console.warn('[meta lead sync]',r.errors,r.incomplete?'partial':'');
 return NextResponse.json(r,{status:r.ok?200:503});
}

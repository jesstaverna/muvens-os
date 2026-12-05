import {NextResponse,type NextRequest} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {createAdminClient} from '@/lib/supabase/admin';
export const dynamic='force-dynamic';
export const maxDuration=60;
async function handle(req:NextRequest){
 const secret=process.env.CRON_SECRET;
 const got=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'')??'';
 if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(got)||!timingSafeEqual(Buffer.from(secret),Buffer.from(got)))return NextResponse.json({error:'unauthorized'},{status:401});
 const {data,error}=await createAdminClient().rpc('li_generate_actions');
 if(error){console.error('[linkedin queue]',error.message);return NextResponse.json({error:'queue_failed'},{status:500});}
 return NextResponse.json({generated:data});
}
export const GET=handle;
export const POST=handle;

import { timingSafeEqual } from 'node:crypto';
import { NextResponse,type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { processDuePublications } from '@/lib/instagram/automatic-publisher';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function POST(req:NextRequest){
 const secret=process.env.INSTAGRAM_CRON_SECRET;
 const token=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'')??'';
 if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(token)||!timingSafeEqual(Buffer.from(secret),Buffer.from(token)))return NextResponse.json({error:'unauthorized'},{status:401});
 if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true'||process.env.INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED!=='true')return NextResponse.json({enabled:false,processed:0});
 try {return NextResponse.json(await processDuePublications(createAdminClient()));}
 catch {return NextResponse.json({error:'publication_worker_failed'},{status:500});}
}

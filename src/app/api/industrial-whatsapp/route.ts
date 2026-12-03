import {NextResponse,type NextRequest} from 'next/server';
import {safeEqual} from '@/lib/instagram/webhook-security';
import {createAdminClient} from '@/lib/supabase/admin';
import {runIndustrialWhatsapp} from '@/lib/prospecting/industrial-whatsapp-run';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;const got=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'')??'';
 if(!secret||!safeEqual(got,secret))return NextResponse.json({error:'unauthorized'},{status:401});
 try{return NextResponse.json(await runIndustrialWhatsapp(createAdminClient()));}catch{return NextResponse.json({error:'industrial_whatsapp_failed'},{status:503});}
}

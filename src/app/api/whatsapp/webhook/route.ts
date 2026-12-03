import {NextResponse,type NextRequest} from 'next/server';
import {verifyChallenge,verifySignature} from '@/lib/instagram/webhook-security';
import {inboundPhones} from '@/lib/prospecting/industrial-whatsapp';
import {stopWhatsappReply} from '@/lib/prospecting/industrial-whatsapp-run';
import {createAdminClient} from '@/lib/supabase/admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){const c=verifyChallenge(req.nextUrl.searchParams,process.env.INDUSTRIAL_WA_VERIFY_TOKEN);return c===null?new NextResponse('Forbidden',{status:403}):new NextResponse(c,{headers:{'Content-Type':'text/plain'}});}
export async function POST(req:NextRequest){
 const secret=process.env.INDUSTRIAL_WA_APP_SECRET,phone=process.env.INDUSTRIAL_WA_PHONE_ID;
 if(!secret||!phone)return new NextResponse('Unavailable',{status:503});
 const reader=req.body?.getReader();if(!reader)return new NextResponse('Bad request',{status:400});
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512*1024){await reader.cancel();return new NextResponse('Too large',{status:413});}chunks.push(value);}}catch{return new NextResponse('Bad request',{status:400});}finally{reader.releaseLock();}
 const raw=Buffer.concat(chunks);if(!verifySignature(raw,req.headers.get('x-hub-signature-256'),secret))return new NextResponse('Forbidden',{status:403});
 let payload:unknown;try{payload=JSON.parse(raw.toString('utf8'));}catch{return new NextResponse('Bad request',{status:400});}
 try{const db=createAdminClient();for(const event of inboundPhones(payload,phone))await stopWhatsappReply(db,event);return new NextResponse('OK');}catch{return new NextResponse('Unavailable',{status:503});}
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireModule } from '@/lib/session';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';
import { PageHeader } from '@/components/ui';
import { EditorialMedia } from '../../EditorialMedia';

export const dynamic = 'force-dynamic';
export default async function MediaPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success) notFound();
  const {data,error}=await supabase.from('marketing_activities').select('id,title,planned_on').eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').maybeSingle();
  if(error||!data) notFound();
  return <><PageHeader title="Mídias do conteúdo" subtitle={data.title} actions={<Link className="btn btn-sm" href={'/marketing?brand=muvens&tab=calendar'+(data.planned_on?'&month='+data.planned_on.slice(0,7):'')}>Voltar ao calendário</Link>}/><EditorialMedia id={id}/></>;
}

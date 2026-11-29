'use server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';
import { EDITORIAL_MEDIA_BUCKET, safeMediaName, validEditorialMedia } from '@/lib/editorial-media';

export async function requestEditorialUpload(id: string, name: string, mime: string, size: number) {
  const { supabase, profile } = await requireModule('marketing');
  if (profile.role !== 'admin' || !z.string().uuid().safeParse(id).success || typeof name !== 'string' || typeof mime !== 'string' || !validEditorialMedia(name, mime, size)) return { error: 'Arquivo ou conteúdo inválido.' } as const;
  const { data, error } = await supabase.from('marketing_activities').select('id').eq('id', id).eq('plan_id', EDITORIAL_PLAN_IDS.muvens).eq('kind', 'conteudo').maybeSingle();
  if (error || !data) return { error: 'Conteúdo não encontrado neste plano.' } as const;
  const path = 'muvens/' + data.id + '/' + randomUUID() + '-' + safeMediaName(name);
  try {
    const signed = await createAdminClient().storage.from(EDITORIAL_MEDIA_BUCKET).createSignedUploadUrl(path, { upsert: false });
    if (signed.error || !signed.data) return { error: 'Armazenamento de mídias ainda indisponível.' } as const;
    return { path, token: signed.data.token } as const;
  } catch { return { error: 'Não foi possível preparar o upload.' } as const; }
}

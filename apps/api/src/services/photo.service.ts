import { supabase } from '../lib/supabase';
import type { PhotoAngle } from '../types/kicksvault.types';
import type { AppError } from '../middleware/error';

const BUCKET = 'pair-photos';
const MAX_PHOTOS_PER_PAIR = 10;

function appError(message: string, statusCode: number, code: string): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function storagePath(tenantId: string, pairId: string, filename: string): string {
  return `${tenantId}/${pairId}/${filename}`;
}

function pathFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const marker = `/object/public/${BUCKET}/`;
    const idx = parsed.pathname.indexOf(marker);
    return idx !== -1 ? parsed.pathname.slice(idx + marker.length) : null;
  } catch { return null; }
}

export const photoService = {
  async upload(tenantId: string, pairId: string, files: Express.Multer.File[], angles: PhotoAngle[], isAuthPhotos: boolean[]) {
    const { data: pair } = await supabase.from('pair').select('id').eq('id', pairId).eq('tenantId', tenantId).maybeSingle();
    if (!pair) throw appError('Pair not found', 404, 'NOT_FOUND');

    const { count: existingCount } = await supabase
      .from('photo')
      .select('id', { count: 'exact', head: true })
      .eq('pairId', pairId);

    const existing = existingCount ?? 0;
    if (existing + files.length > MAX_PHOTOS_PER_PAIR) {
      throw appError(`Adding these photos would exceed the ${MAX_PHOTOS_PER_PAIR}-photo limit (${existing} already uploaded)`, 422, 'VALIDATION_ERROR');
    }

    const created = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      const angle = angles[i] ?? angles[0]!;
      const isAuthPhoto = isAuthPhotos[i] ?? false;
      const ext = file.originalname.split('.').pop() ?? 'jpg';
      const filename = `${Date.now()}-${i}.${ext}`;
      const path = storagePath(tenantId, pairId, filename);

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, file.buffer, { contentType: file.mimetype, upsert: false });

      if (uploadError) throw appError(`Failed to upload photo ${i + 1}: ${uploadError.message}`, 500, 'INTERNAL_ERROR');

      const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(path);

      const { data: photo, error: insertError } = await supabase
        .from('photo')
        .insert({ pairId, angle, url: publicUrl, isAuthPhoto, sortOrder: existing + i })
        .select()
        .single();

      if (insertError || !photo) throw appError('Failed to save photo record', 500, 'INTERNAL_ERROR');

      const p = photo as Record<string, unknown>;
      created.push({
        id: p['id'], pairId: p['pairId'], angle: p['angle'], url: p['url'],
        thumbnailUrl: p['thumbnailUrl'] ?? null, isAuthPhoto: p['isAuthPhoto'],
        sortOrder: p['sortOrder'], uploadedAt: p['uploadedAt'],
      });
    }
    return created;
  },

  async delete(tenantId: string, pairId: string, photoId: string) {
    const { data: pair } = await supabase.from('pair').select('id').eq('id', pairId).eq('tenantId', tenantId).maybeSingle();
    if (!pair) throw appError('Pair not found', 404, 'NOT_FOUND');

    const { data: photo } = await supabase.from('photo').select('id, url').eq('id', photoId).eq('pairId', pairId).maybeSingle();
    if (!photo) throw appError('Photo not found', 404, 'NOT_FOUND');

    const p = photo as { id: string; url: string };
    const path = pathFromUrl(p.url);
    if (path) await supabase.storage.from(BUCKET).remove([path]);

    await supabase.from('photo').delete().eq('id', photoId);
  },
};

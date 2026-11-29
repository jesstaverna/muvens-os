export const EDITORIAL_MEDIA_BUCKET = 'editorial-media';
export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'] as const;
export function validEditorialMedia(name: string, mime: string, size: number) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_MEDIA_BYTES || name.length < 1 || name.length > 180) return false;
  const extensions: Record<string, RegExp> = { 'image/jpeg': /\.jpe?g$/i, 'image/png': /\.png$/i, 'image/webp': /\.webp$/i, 'video/mp4': /\.mp4$/i, 'video/quicktime': /\.mov$/i };
  return !!extensions[mime]?.test(name);
}
export function safeMediaName(name: string) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '-').replace(/^\.+/, '').slice(0, 120) || 'arquivo';
}

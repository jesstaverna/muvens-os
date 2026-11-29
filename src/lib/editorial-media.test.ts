import { describe,it,expect } from 'vitest';
import { validEditorialMedia,safeMediaName,MAX_MEDIA_BYTES } from './editorial-media';
describe('editorial media',()=>{
 it('accepts permitted types and enforces size and extension',()=>{
  expect(validEditorialMedia('arte.jpg','image/jpeg',100)).toBe(true);
  expect(validEditorialMedia('reels.mp4','video/mp4',MAX_MEDIA_BYTES)).toBe(true);
  expect(validEditorialMedia('reels.mp4','video/mp4',MAX_MEDIA_BYTES+1)).toBe(false);
  expect(validEditorialMedia('x.svg','image/svg+xml',100)).toBe(false);
  expect(validEditorialMedia('x.exe','image/png',100)).toBe(false);
  expect(validEditorialMedia('x.png','image/png',0)).toBe(false);
 });
 it('removes path separators and unsafe characters',()=>{
  expect(safeMediaName('../ação.png')).not.toContain('/');
  expect(safeMediaName('...')).toBe('arquivo');
 });
});

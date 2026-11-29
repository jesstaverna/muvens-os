import { describe,it,expect } from 'vitest';
import { publicationKind,validPublicationNames,validPublicationPaths } from './publication-formats';
describe('Publication media formats',()=>{
 it('matches existing editorial formats',()=>{expect(publicationKind('Estático')).toBe('image');expect(publicationKind('Carrossel')).toBe('carousel');expect(publicationKind('Reels')).toBe('reel');expect(publicationKind('Story')).toBeNull();});
 it('accepts only one JPG for static posts and one MP4 for Reels',()=>{expect(validPublicationNames('image',['a.jpg'])).toBe(true);expect(validPublicationNames('image',['a.jpg','b.jpg'])).toBe(false);expect(validPublicationNames('reel',['a.mp4'])).toBe(true);expect(validPublicationNames('reel',['a.jpg'])).toBe(false);});
 it('requires 2 to 10 distinct ordered JPG files for carousels',()=>{expect(validPublicationNames('carousel',['b.jpg','a.jpeg'])).toBe(true);expect(validPublicationNames('carousel',['a.jpg','a.jpg'])).toBe(false);expect(validPublicationNames('carousel',['a.jpg'])).toBe(false);expect(validPublicationNames('carousel',Array.from({length:11},(_,i)=>i+'.jpg'))).toBe(false);});
 it('rejects other folders and traversal',()=>{expect(validPublicationPaths('image','abc',['guria/abc/a.jpg'])).toBe(false);expect(validPublicationPaths('image','abc',['muvens/abc/../a.jpg'])).toBe(false);expect(validPublicationPaths('image','abc',['muvens/abc/a.jpg'])).toBe(true);});
});

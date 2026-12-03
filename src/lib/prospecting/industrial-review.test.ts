import {describe,it,expect} from 'vitest';
import {emptyIndustrialReview,industrialReviewSchema,industrialReviewResult,readIndustrialReview,savedIndustrialDrafts} from './industrial-review';
describe('industrial evidence persistence',()=>{
 it('defaults to pending and does not create messages',()=>{expect(industrialReviewResult(null).status).toBe('pendente');expect(savedIndustrialDrafts('Empresa',null,false)).toEqual([]);});
 it('requires evidence and source per confirmed criterion',()=>{const r=emptyIndustrialReview();r.criteria.ads.value='yes';expect(industrialReviewSchema.safeParse(r).success).toBe(false);});
 it('rejects follower count outside ICP and non-LinkedIn decisor URLs',()=>{const r=emptyIndustrialReview();r.criteria.followers={value:'yes',source:'https://instagram.com/teste',note:'Contagem pública'};r.followers='1000';expect(industrialReviewSchema.safeParse(r).success).toBe(false);r.followers='5000';r.deciders[0]={name:'A',role:'CEO',linkedin:'https://example.com/a'};expect(industrialReviewSchema.safeParse(r).success).toBe(false);});
 it('round trips a pending review and fails closed on blocked contacts',()=>{const r=emptyIndustrialReview();expect(readIndustrialReview({industrial:r})).toEqual(r);expect(savedIndustrialDrafts('Empresa',r,true)).toEqual([]);expect(readIndustrialReview({industrial:{}})).toBeNull();r.instagram='not-a-url';expect(industrialReviewSchema.safeParse(r).success).toBe(false);});
});

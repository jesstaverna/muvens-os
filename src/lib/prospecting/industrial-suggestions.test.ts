import {describe,it,expect} from 'vitest';
import {analyzeHtml,unreachable} from './analysis';
import {industrialSuggestions} from './industrial-suggestions';
import {emptyIndustrialReview} from './industrial-review';
describe('industrial site suggestions',()=>{
 it('suggests published links but never confirms profile, followers, landing page or ads',()=>{const s=analyzeHtml('<a href="https://instagram.com/empresa">Instagram</a><a href="https://linkedin.com/company/empresa">LinkedIn</a>','https://empresa.com.br');const r=industrialSuggestions(null,s).review;expect(r.instagram).toContain('instagram.com/empresa');expect(r.linkedin).toContain('/company/empresa');for(const key of ['instagram','followers','landing','ads'] as const)expect(r.criteria[key].value).toBe('unknown');});
 it('does not overwrite a reviewed value or infer from failed requests',()=>{const r=emptyIndustrialReview();r.instagram='https://instagram.com/confirmado';const s=analyzeHtml('<a href="https://instagram.com/outro">Instagram</a>','https://empresa.com.br');expect(industrialSuggestions(r,s).review.instagram).toBe(r.instagram);expect(industrialSuggestions(null,unreachable('timeout')).added).toEqual([]);});
});

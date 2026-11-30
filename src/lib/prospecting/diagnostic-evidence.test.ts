import {describe,it,expect} from 'vitest';
import {analyzeHtml,unreachable} from './analysis';
import {diagnosticEvidence} from './diagnostic-evidence';
describe('Evidência diagnóstica',()=>{
 it('distinguishes inaccessible site from missing SEO',()=>expect(diagnosticEvidence('https://x.test',unreachable('timeout'),true).every(f=>f.level==='unknown')).toBe(true));
 it('extracts new HTML signals',()=>{const s=analyzeHtml('<title>Teste</title><h1>Serviços</h1><link rel="canonical" href="https://x.test"><meta content="noindex,follow" name="robots">','https://x.test');expect(s.seoSignals).toEqual({hasTitle:true,hasH1:true,hasCanonical:true,noindexMeta:true});expect(diagnosticEvidence('https://x.test',s,true).some(f=>f.area==='Indexação')).toBe(true);});
 it('old analyses do not imply absent SEO or slow website',()=>{const s=analyzeHtml('','https://x.test');delete s.seoSignals;expect(diagnosticEvidence('https://x.test',s,true).filter(f=>f.evidence==='Não medido nesta análise.')).toHaveLength(2);expect(diagnosticEvidence('https://x.test',s,true).find(f=>f.area==='Desempenho mobile')?.level).toBe('unknown');});
});

import {describe,it,expect} from 'vitest';
import {industrialDiagnostic} from './industrial-diagnostic';
import {analyzeHtml,scoreProspect,unreachable} from './analysis';
const website='https://empresa.com.br/';
describe('industrial diagnostic',()=>{
 it('reuses the standard score and strips transient page text',()=>{
 const p={website,email:'comercial@empresa.com.br',phone:'4133334444'};
 const s=analyzeHtml('<title>Empresa</title>',website);s.industrialPages=[{url:website,text:'transient'}];
 const result=industrialDiagnostic(p,s)!;
 expect(result.score).toBe(scoreProspect({hasWebsite:true,site:s,contact:{email:p.email,phone:p.phone}}).score);
 expect(result.analysis.site).not.toHaveProperty('industrialPages');
 expect(result.recommended_service).toBeTruthy();
 });
 it('does not score inaccessible or unrelated sites',()=>{
 expect(industrialDiagnostic({website},unreachable('timeout'))).toBeNull();
 expect(industrialDiagnostic({website},analyzeHtml('', 'https://another.com/'))).toBeNull();
 });
});

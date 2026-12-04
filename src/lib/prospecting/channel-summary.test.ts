import {describe,it,expect} from 'vitest';
import {channelSummary} from './channel-summary';
import {analyzeHtml,unreachable} from './analysis';
describe('resumo de canais',()=>{
 it('não deduz ausência de perfil ou campanhas',()=>{const r=channelSummary({name:'A',site:analyzeHtml('<title>A</title>','http://a.test'),website:'http://a.test',observations:[],analyzed:true,fromGoogle:false});expect(r.find(x=>x.key==='google')?.status).toBe('Não verificado');expect(r.find(x=>x.key==='ads')?.detail).toContain('Campanhas ativas ainda não verificadas');});
 it('não atribui falhas técnicas a site inacessível',()=>{const r=channelSummary({name:'A',website:'https://a.test',site:unreachable('timeout'),observations:[],analyzed:true});expect(r[0].detail).not.toContain('viewport');});
 it('mostra dados observados do perfil',()=>{const r=channelSummary({name:'A',site:null,observations:[],analyzed:true,rating:4.8,reviews:20,googleDetails:{photos_count:5,has_hours:true}});expect(r[1].detail).toContain('20 avaliações');});
});

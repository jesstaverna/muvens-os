import type { SiteFindings } from './analysis';
export type Finding={area:string;level:'review'|'positive'|'unknown';evidence:string;action:string};
export function diagnosticEvidence(website:string|null|undefined,s:SiteFindings|null|undefined,analyzed:boolean,error?:string|null):Finding[]{
 if(!analyzed||error)return [{area:'Disponibilidade',level:'unknown',evidence:'Análise ainda não concluída ou com erro.',action:'Executar novamente antes de abordar.'}];
 if(!website)return [{area:'Presença digital',level:'review',evidence:'Nenhum endereço de site consta no cadastro da empresa.',action:'Confirmar se existe site próprio antes de oferecer criação.'}];
 if(!s?.reachable)return [{area:'Disponibilidade',level:'unknown',evidence:'Não foi possível acessar o site na consulta.',action:'Verificar manualmente em outro momento; não concluir que o site está fora do ar.'}];
 const out:Finding[]=[];
 const check=(area:string,v:boolean|undefined,yes:string,no:string,action:string)=>out.push({area,level:v===undefined?'unknown':v?'positive':'review',evidence:v===undefined?'Não medido nesta análise.':v?yes:no,action:v===true?'Preservar e validar na experiência real.':action});
 check('Segurança',s.https,'A URL consultada usa HTTPS.','A URL consultada não usa HTTPS.','Verificar certificado e redirecionamento seguro.');
 check('Mobile',s.hasViewport,'Meta viewport encontrado.','Meta viewport não encontrado no HTML.','Testar layout, navegação e legibilidade em telas pequenas.');
 check('SEO on-page',s.seoSignals?.hasTitle,'Title encontrado no HTML.','Title não encontrado no HTML.','Revisar título com serviço, marca e localização quando pertinente.');
 check('SEO on-page',s.seoSignals?.hasH1,'Elemento H1 encontrado.','Elemento H1 não encontrado no HTML.','Verificar a hierarquia de títulos da página renderizada.');
 check('SEO on-page',s.hasMetaDescription,'Meta description encontrada.','Meta description não encontrada no HTML.','Revisar descrição de busca alinhada ao serviço.');
 if(s.seoSignals?.noindexMeta===true)out.push({area:'Indexação',level:'review',evidence:'Diretiva noindex encontrada em meta tag de robots ou Googlebot.',action:'Confirmar se esta página deveria ser indexada e revisar a diretiva.'});
 if(s.seoSignals?.hasCanonical===false)out.push({area:'SEO on-page',level:'review',evidence:'Link canonical não encontrado no HTML consultado.',action:'Verificar URLs duplicadas e necessidade de canonical; sua ausência não prova erro.'});
 const speed=s.pageSpeedScore;
 if(typeof speed==='number'&&Number.isFinite(speed)&&speed>=0&&speed<=100)out.push({area:'Desempenho mobile',level:speed<90?'review':'positive',evidence:'PageSpeed móvel: '+speed+'/100 (teste de laboratório).',action:speed<90?'Revisar relatório de desempenho; priorizar causas identificadas.':'Monitorar desempenho real e preservar boas práticas.'});
 else out.push({area:'Desempenho mobile',level:'unknown',evidence:'PageSpeed não retornado.',action:'Executar teste móvel antes de afirmar lentidão.'});
 if(s.hasContactForm===true||s.hasWhatsappLink===true||!!s.whatsappNumbers?.length)out.push({area:'Conversão',level:'positive',evidence:'Formulário ou link de WhatsApp detectado.',action:'Testar funcionamento, clareza da oferta e caminho até o contato.'});
 else out.push({area:'Conversão',level:s.hasContactForm===false&&s.hasWhatsappLink===false?'review':'unknown',evidence:'Formulário e link de WhatsApp não foram identificados na página inicial consultada ou não foram medidos.',action:'Verificar outros meios de contato e avaliar uma rota clara de conversão.'});
 check('Mensuração',s.hasAdsPixel,'Sinal de tag ou pixel identificado no HTML.','Nenhuma tag compatível identificada no HTML.','Validar mensuração com acesso autorizado; a ausência no HTML não comprova ausência de rastreamento.');
 return out;
}

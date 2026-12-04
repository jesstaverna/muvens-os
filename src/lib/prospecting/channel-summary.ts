import type {ReportInput} from './report';
import {readChannelEvidence,type ChannelKey} from './channel-evidence';
export type ChannelSummary={key:string;title:string;status:'Revisar'|'Verificado em parte'|'Não verificado';detail:string;source?:string;checkedAt?:string};
export function channelSummary(i:ReportInput):ChannelSummary[]{
 const s=i.site,reachable=!!s?.reachable&&i.analyzed;
 const issues=reachable?[s?.https===false?'HTTPS não identificado':null,s?.hasViewport===false?'viewport não identificado':null,s?.hasMetaDescription===false?'descrição SEO não identificada':null,typeof s?.pageSpeedScore==='number'&&s.pageSpeedScore<50?'PageSpeed móvel '+s.pageSpeedScore+'/100':null].filter(Boolean):[];
 const google=i.fromGoogle===true||typeof i.rating==='number'||typeof i.reviews==='number';
 const googleDetail=[typeof i.rating==='number'?'Nota '+i.rating.toLocaleString('pt-BR'):null,typeof i.reviews==='number'?i.reviews+' avaliações':null,typeof i.googleDetails?.photos_count==='number'?i.googleDetails.photos_count+' fotos na coleta':null,i.googleDetails?.has_hours===true?'horário cadastrado':i.googleDetails?.has_hours===false?'horário não identificado':null].filter(Boolean);
 const socials=reachable?Object.keys(s?.socials??{}):[];
 const conversion=reachable?[s?.hasContactForm===true?'formulário identificado':s?.hasContactForm===false?'formulário não identificado':null,s?.hasWhatsappLink===true?'WhatsApp identificado':s?.hasWhatsappLink===false?'WhatsApp não identificado':null].filter(Boolean):[];
 const base:ChannelSummary[]=[
 {key:'site',title:'Site institucional',status:issues.length||i.analyzed&&(!i.website||!reachable)?'Revisar':reachable?'Verificado em parte':'Não verificado',detail:reachable?(issues.length?issues.slice(0,3).join(' · ')+'.':'Site acessível; sinais técnicos consultados.')+' Design exige revisão visual.':!i.analyzed?'Análise pendente.':!i.website?'Site não localizado no cadastro; confirmar existência.':'Endereço não abriu na coleta; confirmar disponibilidade.'},
 {key:'google',title:'Google Meu Negócio',status:google?(typeof i.reviews==='number'&&i.reviews<15||typeof i.rating==='number'&&i.rating<4?'Revisar':'Verificado em parte'):'Não verificado',detail:google?(googleDetail.join(' · ')||'Perfil registrado na coleta')+'. Atualização e respostas às avaliações a verificar.':s?.googleMapsLinks?.length?'Link do Google Maps identificado no site; perfil e reputação ainda não verificados.':'Perfil e reputação ainda não verificados.'},
 {key:'social',title:'Redes sociais',status:reachable?(socials.length?'Verificado em parte':'Revisar'):'Não verificado',detail:reachable?(socials.length?'Links no site: '+socials.join(', ')+'.':'Links sociais não identificados no site.')+' Conteúdo, frequência e identidade a verificar.':'Perfis e conteúdo ainda não verificados.'},
 {key:'presence',title:'Presença digital e conversão',status:reachable?(s?.hasContactForm===false&&s?.hasWhatsappLink===false?'Revisar':'Verificado em parte'):'Não verificado',detail:reachable?(conversion.join(' · ')||'Canais de contato a verificar')+'. Posicionamento e jornada ainda não auditados.':'Clareza da marca e canais de conversão a verificar.'},
 {key:'ads',title:'Publicidade digital',status:reachable?(s?.hasAdsPixel===false?'Revisar':'Verificado em parte'):'Não verificado',detail:reachable?(s?.hasAdsPixel===true?'Tags de rastreamento identificadas.':s?.hasAdsPixel===false?'Tags não identificadas no site.':'Tags a verificar.')+' Campanhas ativas ainda não verificadas.':'Rastreamento e campanhas ainda não verificados.'}
 ];
 const evidence=readChannelEvidence(i.channelEvidence);
 return base.map(row=>{const e=evidence[row.key as ChannelKey];return e?{...row,...e}:row;});
}

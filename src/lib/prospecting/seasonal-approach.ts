/** Abordagem manual após resposta à saudação. */
export const APPROACH_OPT_OUT = 'Caso não tenha interesse, sem problema! É só me avisar por aqui que não entrarei em contato novamente. 😊';
export function seasonalApproach(name:string, now=new Date()){
 const company=name.replace(/\s+/g,' ').trim();
 const planning=now.getMonth()===11?'Pensando em '+(now.getFullYear()+1)+', preparei uma breve análise da presença digital da '+company+', com algumas oportunidades de melhoria para o próximo ano.':'Preparei uma breve análise da presença digital da '+company+', com algumas oportunidades de melhoria.';
 return ['Tudo bem, obrigada!','Sou da Muvens Agência. '+planning,'Posso compartilhar esse diagnóstico gratuitamente?'].join('\n\n');
}

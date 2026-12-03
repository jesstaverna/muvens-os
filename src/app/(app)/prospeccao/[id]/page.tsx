import {ProspectDetailContent} from '../ProspectDetailContent';

export const maxDuration=60;

/** URL direta conserva o detalhe tradicional em página própria. */
export default async function ProspectoPage({params}:{params:Promise<{id:string}>}){
  return <ProspectDetailContent params={params}/>;
}

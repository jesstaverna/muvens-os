import {ProspectDetailContent} from '../ProspectDetailContent';

export const maxDuration=60;

/** A URL direta mantém ficha completa; navegação interna abre o modal. */
export default async function ProspectoPage({params}:{params:Promise<{id:string}>}){
 return <ProspectDetailContent params={params}/>;
}

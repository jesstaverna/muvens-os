import {LeadDetailContent} from '../LeadDetailContent';

/** O endereço direto mantém a ficha em página completa. */
export default async function LeadPage({params}:{params:Promise<{id:string}>}){
  return <LeadDetailContent params={params}/>;
}

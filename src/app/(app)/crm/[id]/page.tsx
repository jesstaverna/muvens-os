import {LeadDetailContent} from '../LeadDetailContent';

/** Endereço direto continua com a ficha em página própria. */
export default async function LeadPage({params}:{params:Promise<{id:string}>}){
  return <LeadDetailContent params={params}/>;
}

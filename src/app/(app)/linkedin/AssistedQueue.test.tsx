import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {AssistedQueue,type AssistedAction} from './AssistedQueue';
vi.mock('./actions',()=>({reserveAction:vi.fn(),recordAction:vi.fn()}));
const action:AssistedAction={
 id:'48a6a29b-d021-497f-83b1-d34d4573ca7a',kind:'message',body:'Olá, Ana!',status:'executando',scheduled_for:null,
 li_leads:{full_name:'Ana',company:'Empresa',linkedin_url:'https://www.linkedin.com/in/ana',stage:'conectado'}
};
const options={admin:true,approvedCount:0,requireApproval:true};
describe('Fila de operação assistida',()=>{
 it('does not expose sending controls when disabled',()=>{
  const html=renderToStaticMarkup(<AssistedQueue {...options} actions={[]} enabled={false}/>);
  expect(html).toContain('Operação desativada');expect(html).toContain('disabled');expect(html).not.toContain('Abrir perfil no LinkedIn');
 });
 it('shows only manual links and confirmation when a compatible action is reserved',()=>{
  const html=renderToStaticMarkup(<AssistedQueue {...options} actions={[action]} enabled/>);
  expect(html).toContain('https://www.linkedin.com/in/ana');
  expect(html).toContain('Copiar texto');expect(html).toContain('Confirmo que realizei esta ação');
 });
 it('hides the message and profile when connection is not confirmed',()=>{
  const html=renderToStaticMarkup(<AssistedQueue {...options} actions={[{...action,li_leads:{...action.li_leads!,stage:'conexao_enviada'}}]} enabled/>);
  expect(html).toContain('A execução está bloqueada');expect(html).not.toContain('Olá, Ana!');expect(html).not.toContain('Abrir perfil no LinkedIn');
 });
});

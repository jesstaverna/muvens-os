import { redirect } from 'next/navigation';

/** Legacy URL: a agência agora tem uma única tela executiva. */
export default function Inicio() { redirect('/dashboard'); }

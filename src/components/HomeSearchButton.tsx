'use client';

import { Search } from 'lucide-react';

/** Opens the existing Ctrl+K search from the feed's mobile header. */
export function HomeSearchButton() {
  return <button type="button" aria-label="Buscar no MUVENS OS"
    onClick={()=>window.dispatchEvent(new Event('muvens:open-search'))}
    className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#DCEA1E]">
    <Search className="h-[19px] w-[19px]"/>
  </button>;
}

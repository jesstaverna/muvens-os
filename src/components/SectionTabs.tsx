'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { v2ActiveSection, v2ActiveTab, v2Sections, type V2Item } from '@/lib/navigation-v2';

/** Abas da área atual (ex.: Comercial → Funil, Prospecção, LinkedIn…). Some quando a área tem uma tela só. */
export function SectionTabs({ items }: { items: V2Item[] }) {
  const pathname = usePathname();
  const section = v2ActiveSection(v2Sections(items), pathname);
  if (!section || section.tabs.length < 2) return null;
  const active = v2ActiveTab(section, pathname);
  return (
    <nav aria-label={'Telas de ' + section.label} className="-mx-1 mb-5 overflow-x-auto px-1 [scrollbar-width:none]">
      <div className="inline-flex min-w-max gap-1 rounded-xl border border-line bg-surface p-1">
        {section.tabs.map((tab) => {
          const on = active?.key === tab.key;
          return (
            <Link key={tab.key} href={tab.href} aria-current={on ? 'page' : undefined}
              className={'rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime ' +
                (on ? 'bg-fg text-bg' : 'text-muted hover:bg-subtle hover:text-fg')}>
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

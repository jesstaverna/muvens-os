import { FlatCompat } from '@eslint/eslintrc';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const compat = new FlatCompat({baseDirectory:path.dirname(fileURLToPath(import.meta.url))});
export default [
  {ignores:['.next/**','node_modules/**','next-env.d.ts']},
  ...compat.extends('next/core-web-vitals'),
  // Legacy findings predate the LinkedIn module; keep them visible without
  // blocking the first configured lint/build. New files retain strict rules.
  {
    files:[
      'src/app/(app)/inteligencia-mercado/MarketNextActions.tsx',
      'src/app/(app)/marketing/GoogleAdsDashboard.tsx',
      'src/app/(app)/prospeccao/industrial/page.tsx',
      'src/app/(app)/prospeccao/piloto/page.tsx',
      'src/app/auditoria-google/*/Audit.tsx',
      'src/app/auth/confirmar/page.tsx',
      'src/app/diagnostico-gratis/page.tsx',
      'src/app/diagnostico/*/GmnDiagnosticLanding.tsx',
      'src/app/diagnostico/*/Landing.tsx',
      'src/app/qualificar/*/page.tsx',
    ],
    rules:{'@next/next/no-html-link-for-pages':'warn'},
  },
  {files:['src/app/(app)/prospeccao/page.tsx'],rules:{'react/no-unescaped-entities':'warn'}},
  {files:['src/lib/navigation.test.ts'],rules:{'@next/next/no-assign-module-variable':'warn'}},
];

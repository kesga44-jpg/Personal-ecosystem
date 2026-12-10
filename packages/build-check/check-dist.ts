import { fileURLToPath } from 'node:url';
import { assertNoSharpInDist } from './no-sharp.ts';
import { checkSizeBudget } from './size-budget.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
await assertNoSharpInDist(root);
console.log('Geen Sharp/libvips-bestanden gevonden in de app-builds (hub, sportapp, sidequest, ecosystem).');
const problems = await checkSizeBudget(fileURLToPath(new URL('../../apps/ecosystem/dist', import.meta.url)));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Bundelgrootte binnen de drempels (docs/PROJECT_FASE5_PLAN.md, 5.6).');

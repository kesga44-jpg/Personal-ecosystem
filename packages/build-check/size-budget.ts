import { readdir, stat, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Drempels Fase 5.6: een meting plus ruime marge; overschrijding is een bewuste keuze die in de PR wordt toegelicht.
export const BUDGET = { totalBytes: 5_000_000, largestScriptBytes: 400_000, precacheEntries: 130 } as const;

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])));
  return nested.flat();
}

export async function checkSizeBudget(dist: string): Promise<string[]> {
  const files = await walk(dist);
  const sizes = await Promise.all(files.map(async (file) => ({ file, size: (await stat(file)).size })));
  const problems: string[] = [];
  const total = sizes.reduce((sum, item) => sum + item.size, 0);
  if (total > BUDGET.totalBytes) problems.push(`Build is ${total} bytes (grens ${BUDGET.totalBytes}).`);
  for (const item of sizes.filter((entry) => entry.file.endsWith('.js') && !entry.file.includes('workbox'))) {
    if (item.size > BUDGET.largestScriptBytes) problems.push(`${item.file} is ${item.size} bytes (grens ${BUDGET.largestScriptBytes}).`);
  }
  const sw = await readFile(join(dist, 'sw.js'), 'utf8');
  const entries = (sw.match(/url:"/g) ?? []).length;
  if (entries > BUDGET.precacheEntries) problems.push(`Service worker precachet ${entries} bestanden (grens ${BUDGET.precacheEntries}).`);
  return problems;
}

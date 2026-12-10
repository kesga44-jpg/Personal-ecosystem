import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const modulesDir = resolve(__dirname, 'modules');
const appsDir = resolve(__dirname, '../..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function importsOf(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((match) => match[1]!);
}

/** Bestaande, gedocumenteerde leesrelaties tussen modules (ADR 0020 § 2, 0023 § 3, 0024, 0027). Nieuwe kruisimports vragen een besluit. */
const ALLOWED = new Set([
  'groei/goalConnections.ts -> financien',
  'groei/goalConnections.ts -> voeding',
  'groei/financeIncome.ts -> financien',
  'kennis/KennisApp.tsx -> groei'
]);

describe('architectuur: grenzen tussen apps (ADR 0033 § 4–5)', () => {
  it('een module importeert alleen uit een andere module via de toegestane lijst', () => {
    const found = new Set<string>();
    for (const file of sourceFiles(modulesDir)) {
      const rel = relative(modulesDir, file).split(sep);
      if (rel.length < 2) continue;
      const owner = rel[0]!;
      for (const spec of importsOf(file)) {
        if (!spec.startsWith('.')) continue;
        const target = relative(modulesDir, resolve(file, '..', spec)).split(sep)[0]!;
        if (target && target !== '..' && target !== owner && !target.includes('.') && readdirSync(modulesDir).includes(target)) {
          found.add(`${rel.join('/')} -> ${target}`);
        }
      }
    }
    expect([...found].sort()).toEqual([...ALLOWED].sort());
  });

  it('geen enkele app importeert uit de src van een andere workspace-app via een relatief pad', () => {
    const violations: string[] = [];
    for (const app of readdirSync(appsDir)) {
      const src = join(appsDir, app, 'src');
      if (!statSync(join(appsDir, app)).isDirectory() || !readdirSync(join(appsDir, app)).includes('src')) continue;
      for (const file of sourceFiles(src)) {
        for (const spec of importsOf(file)) {
          if (!spec.startsWith('.')) continue;
          const resolved = resolve(file, '..', spec);
          const other = relative(appsDir, resolved).split(sep);
          if (other[0] && other[0] !== '..' && other[0] !== app && other[1] === 'src') violations.push(`${relative(appsDir, file)} -> ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('productiecode gebruikt de geheugen-testadapter niet', () => {
    const roots = [resolve(__dirname, '..'), resolve(__dirname, '../../../packages')];
    const offenders = roots.flatMap((root) => sourceFiles(root)).filter((file) => importsOf(file).some((spec) => spec.includes('storage/testing')));
    expect(offenders).toEqual([]);
  });
});

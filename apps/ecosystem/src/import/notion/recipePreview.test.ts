import { describe, expect, it } from 'vitest';
import { analyzeExport, RECIPE_MAPPER, type DryRunContext } from './analysis';
import { scanExport, type ExportEntry } from './exportScan';
import { emptyProfiles } from './profile';

const databaseId = 'c'.repeat(32);
const pageId = 'd'.repeat(32);
const entry = (path: string, text: string): ExportEntry => ({ path, size: text.length, text: async () => text });

async function preview(amount: string, productId: string, ingredients = '') {
  const scan = await scanExport([
    entry(`E/Sample ${databaseId}_all.csv`, `Naam,Porties,Hoeveelheid,Onbekend\nProefrecept,2,"${amount}",\n`),
    entry(`E/Sample/Proefrecept ${pageId}.md`, `# Proefrecept\n\nPorties: 2\nHoeveelheid: ${amount}\n\n${ingredients}## Bereiding\n- Mengen\n`)
  ]);
  const context: DryRunContext = {
    products: [{ id: 'existing', name: 'Testproduct', brand: '', barcode: null, per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, servingGrams: null, source: 'eigen', updatedAt: '2026-11-30T12:00:00Z' }],
    recipes: [], recipeLines: [],
    stores: {}, lookups: { exercises: [], habits: [] }, excludedKeys: new Set(), tombstoneKeys: new Set()
  };
  const [result] = await analyzeExport(scan, '2026-11-30', { [databaseId]: RECIPE_MAPPER }, emptyProfiles(), context, {
    [databaseId]: [{ column: 'Hoeveelheid', productId, unit: 'ml' }]
  });
  return result!;
}

describe('ingrediëntkolommen in de importdroogloop', () => {
  it('gebruikt de gekozen eenheid en het bestaande product en toont niet-gekoppelde kolommen', async () => {
    const result = await preview('12,5', 'existing');
    expect(result.knownColumns).toContain('Hoeveelheid');
    expect(result.unknownColumns).toContain('Onbekend');
    expect(result.rows).toMatchObject([{ status: 'nieuw', ingredients: ['12.5 ml Testproduct'] }]);
  });

  it('blokkeert een onleesbare hoeveelheid, een verdwenen product en dubbele ingrediëntbronnen', async () => {
    expect((await preview('ongeveer vijf', 'existing')).rows[0]).toMatchObject({
      status: 'overgeslagen', reason: expect.stringContaining('Onleesbare hoeveelheid')
    });
    expect((await preview('5', 'gone')).rows[0]).toMatchObject({
      status: 'overgeslagen', reason: expect.stringContaining('Controleer hoeveelheid, ingrediënt en eenheid')
    });
    expect((await preview('5', 'existing', '## Ingrediënten\n- 5 ml Testproduct\n\n')).rows[0]).toMatchObject({
      status: 'overgeslagen', reason: expect.stringContaining('Kies één bron')
    });
  });
});

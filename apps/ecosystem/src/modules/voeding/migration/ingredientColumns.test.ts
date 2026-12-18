import { describe, expect, it } from 'vitest';
import { previewIngredientColumns } from './ingredientColumns';
const mappings = [{ column: 'Rijst', productId: 'p1', unit: 'g' as const }];
describe('ingredient columns', () => {
  it('maps explicit quantities and units', () => {
    expect(previewIngredientColumns({ Rijst: '125,5' }, mappings, new Set(['p1'])).lines).toEqual([{ column: 'Rijst', productId: 'p1', amount: 125.5, unit: 'g' }]);
  });
  it('does not create lines for zero or blank cells', () => {
    for (const value of ['0', '']) expect(previewIngredientColumns({ Rijst: value }, mappings, new Set(['p1'])).lines).toEqual([]);
  });
  it('flags missing products and invalid quantities', () => {
    expect(previewIngredientColumns({ Rijst: '125' }, mappings, new Set()).problems).toHaveLength(1);
    expect(previewIngredientColumns({ Rijst: 'een handje' }, mappings, new Set(['p1'])).problems).toHaveLength(1);
  });
  it('flags repeated column mappings', () => {
    expect(previewIngredientColumns({ Rijst: '125' }, [...mappings, ...mappings], new Set(['p1'])).problems).toHaveLength(1);
  });
});

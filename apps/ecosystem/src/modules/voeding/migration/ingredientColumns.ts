import { UNITS, type Unit } from '../schema2';

export interface IngredientColumnMapping {
  column: string;
  productId: string;
  unit: Unit;
}

export function previewIngredientColumns(cells: Readonly<Record<string, string>>, mappings: readonly IngredientColumnMapping[], existingProductIds: ReadonlySet<string>) {
  const lines: { productId: string; amount: number; unit: Unit; column: string }[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const mapping of mappings) {
    if (seen.has(mapping.column)) { problems.push('Kolom dubbel gekoppeld: ' + mapping.column); continue; }
    seen.add(mapping.column);
    if (!Object.prototype.hasOwnProperty.call(cells, mapping.column)) { problems.push('Kolom ontbreekt: ' + mapping.column); continue; }
    const raw = cells[mapping.column]!.trim();
    if (!raw) continue;
    if (!/^\d+(?:[.,]\d+)?$/.test(raw)) { problems.push('Onleesbare hoeveelheid: ' + mapping.column); continue; }
    const amount = Number(raw.replace(',', '.'));
    if (amount === 0) continue;
    if (!Number.isFinite(amount) || amount > 10000 || !existingProductIds.has(mapping.productId) || !UNITS.includes(mapping.unit)) {
      problems.push('Controleer hoeveelheid, ingrediënt en eenheid: ' + mapping.column); continue;
    }
    lines.push({ productId: mapping.productId, amount, unit: mapping.unit, column: mapping.column });
  }
  return { lines, problems };
}

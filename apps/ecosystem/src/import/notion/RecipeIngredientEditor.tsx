import { useState } from 'react';
import { Field } from '@ecosystem/ui';
import type { IngredientColumnMapping } from '../../modules/voeding/migration/ingredientColumns';
import type { Ingredient } from '../../modules/voeding/recipes';
import { UNITS, type Unit } from '../../modules/voeding/schema2';

interface Props {
  columns: readonly string[];
  products: readonly Ingredient[];
  mappings: readonly IngredientColumnMapping[];
  onChange(next: IngredientColumnMapping[]): void;
}

export function RecipeIngredientEditor({ columns, products, mappings, onChange }: Props) {
  const [units, setUnits] = useState<Record<string, Unit | undefined>>({});

  function update(column: string, productId: string, unit: Unit | undefined) {
    const next = mappings.filter(mapping => mapping.column !== column);
    if (productId && unit) next.push({ column, productId, unit });
    onChange(next);
  }

  return (
    <details>
      <summary>Ingrediëntkolommen koppelen</summary>
      <p>Kies per hoeveelheidskolom een bestaand product en de eenheid uit de export.</p>
      {!products.length && <p>Voeg eerst producten toe in Voeding.</p>}
      {columns.map(column => {
        const mapping = mappings.find(item => item.column === column);
        const unit = mapping?.unit ?? units[column];
        return (
          <div className="stack" key={column}>
            <Field label={`Eenheid voor ${column}`}>
              <select value={unit ?? ''} disabled={!products.length} onChange={event => {
                const selected = (event.target.value || undefined) as Unit | undefined;
                setUnits(current => ({ ...current, [column]: selected }));
                update(column, mapping?.productId ?? '', selected);
              }}>
                <option value="">Kies een eenheid</option>
                {UNITS.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </Field>
            <Field label={`Product voor ${column}`}>
              <select value={mapping?.productId ?? ''} disabled={!unit || !products.length}
                onChange={event => update(column, event.target.value, unit)}>
                <option value="">Kolom overslaan</option>
                {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </Field>
          </div>
        );
      })}
    </details>
  );
}

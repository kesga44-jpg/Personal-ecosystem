import { normalizeColumnName } from '@ecosystem/core';
import { Field } from '@ecosystem/ui';
import { parseCsv } from './database';
import type { DatabaseProfile } from './profile';
import { targetById, type Lookups } from './targets';

/** Distinct enum candidates are listed up to this number; more means the column is probably not a status. */
const MAX_VALUES = 40;

export interface CsvColumns {
  columns: string[];
  /** Distinct trimmed values per column; `''` is an empty cell. */
  values: string[][];
}

export function readColumns(csv: string): CsvColumns {
  try {
    const [header = [], ...rows] = parseCsv(csv);
    const columns = header.map(normalizeColumnName);
    return { columns, values: columns.map((_, index) => [...new Set(rows.map((row) => (row[index] ?? '').trim()))].sort((a, b) => a.localeCompare(b, 'nl'))) };
  } catch {
    return { columns: [], values: [] };
  }
}

const KIND_HINTS: Partial<Record<string, string>> = {
  date: 'Datum zoals Notion die exporteert; een bereik (→) wordt niet overgenomen.',
  percent: 'Heel getal of percentage, bijvoorbeeld 75%.',
  decimal: 'Getal met een punt als decimaalteken, bijvoorbeeld 12.5.',
  lookup: 'Per waarde kies je een bestaand record in de app.',
  checkbox: 'Notion-vinkje (Yes/No).',
  list: 'Meerdere waarden, gescheiden door komma’s.',
  relation: 'Relatiekolom; alleen pagina’s met een Notion-ID worden gekoppeld.',
  relations: 'Relatiekolom; alleen pagina’s met een Notion-ID worden gekoppeld.'
};

function describeDefault(value: unknown): string {
  if (value === null || value === '' || (Array.isArray(value) && !value.length)) return 'leeg';
  if (typeof value === 'boolean') return value ? 'ja' : 'nee';
  return String(value);
}

/** Owner's mapping for one database: column per field and, for status-like fields, value per value. */
export function ProfileEditor({ databaseName, csv, lookups, profile, onChange }: {
  databaseName: string;
  csv: CsvColumns;
  lookups: Lookups;
  profile: DatabaseProfile;
  onChange(next: DatabaseProfile): void;
}) {
  const target = targetById(profile.target)!;
  return (
    <fieldset className="stack" aria-label={`Velden voor ${databaseName}`}>
      <legend>Velden voor {databaseName} ({target.label})</legend>
      {target.id === 'strengthWorkouts' && (
        <p>Koppel de kolom met de sets in hun oorspronkelijke volgorde. Kies voor de aparte bron met setregels ‘Losse sets voor gekoppelde trainingen’.</p>
      )}
      {target.id === 'strengthSets' && (
        <p>Koppel de oefening via de Notion-relatie of kies per bronwaarde een bestaande oefening in Kracht.</p>
      )}
      {target.fields.map((field) => {
        if (field.kind === 'columns') {
          const options = lookups[field.lookup!];
          const taken = new Set(Object.values(profile.columns));
          return (
            <div key={field.key} className="stack">
              <strong>{field.label}</strong>
              {!options.length && <p className="item-subtitle">Er zijn nog geen gewoontes in Groei. Maak ze eerst aan; daarna koppel je hier elke vinkjeskolom aan een gewoonte.</p>}
              {options.length > 0 && csv.columns.filter((name) => !taken.has(name)).map((name) => (
                <Field key={name} label={`Kolom ${name}`}>
                  <select
                    value={profile.values[field.key]?.[name] ?? ''}
                    onChange={(event) => {
                      const map = { ...(profile.values[field.key] ?? {}) };
                      if (event.target.value) map[name] = event.target.value;
                      else delete map[name];
                      onChange({ ...profile, values: { ...profile.values, [field.key]: map } });
                    }}
                  >
                    <option value="">— geen gewoonte</option>
                    {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </Field>
              ))}
            </div>
          );
        }
        const column = profile.columns[field.key] ?? '';
        const columnIndex = csv.columns.indexOf(column);
        const values = columnIndex >= 0 ? csv.values[columnIndex]! : [];
        return (
          <div key={field.key} className="stack">
            <Field
              label={`${field.label}${field.required ? ' (verplicht)' : ''}`}
              {...(KIND_HINTS[field.kind] ? { hint: KIND_HINTS[field.kind]! } : {})}
            >
              <select
                value={column}
                onChange={(event) => {
                  const columns = { ...profile.columns };
                  const valuesByField = { ...profile.values };
                  if (event.target.value) columns[field.key] = event.target.value;
                  else delete columns[field.key];
                  delete valuesByField[field.key];
                  onChange({ ...profile, columns, values: valuesByField });
                }}
              >
                <option value="">{field.required ? '— kies een kolom' : `— niet gekoppeld (standaard: ${describeDefault(target.defaults[field.key])})`}</option>
                {csv.columns.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </Field>
            {(field.kind === 'enum' || field.kind === 'lookup') && column && (
              values.length > MAX_VALUES ? <p className="item-subtitle">Deze kolom heeft meer dan {MAX_VALUES} verschillende waarden; kies een andere kolom.</p> : (
                <div className="stack" style={{ paddingLeft: 16 }}>
                  {values.map((value) => (
                    <Field key={value} label={`${field.label}: ${value || '(leeg)'}`}>
                      <select
                        value={profile.values[field.key]?.[value] ?? ''}
                        onChange={(event) => {
                          const map = { ...(profile.values[field.key] ?? {}) };
                          if (event.target.value) map[value] = event.target.value;
                          else delete map[value];
                          onChange({ ...profile, values: { ...profile.values, [field.key]: map } });
                        }}
                      >
                        <option value="">{target.id === 'strengthSets' ? '— niet koppelen' : '— niet koppelen (rij wordt overgeslagen)'}</option>
                        {field.kind === 'enum'
                          ? field.options!.map((option) => <option key={option} value={option}>{option}</option>)
                          : lookups[field.lookup!].map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                      </select>
                    </Field>
                  ))}
                </div>
              )
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

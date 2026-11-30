import { normalizeColumnName } from '@ecosystem/core';
import { Field } from '@ecosystem/ui';
import { parseCsv } from './database';
import type { DatabaseProfile } from './profile';
import { targetById } from './targets';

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
export function ProfileEditor({ databaseName, csv, profile, onChange }: {
  databaseName: string;
  csv: CsvColumns;
  profile: DatabaseProfile;
  onChange(next: DatabaseProfile): void;
}) {
  const target = targetById(profile.target)!;
  return (
    <fieldset className="stack" aria-label={`Velden voor ${databaseName}`}>
      <legend>Velden voor {databaseName} ({target.label})</legend>
      {target.fields.map((field) => {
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
            {field.kind === 'enum' && column && (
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
                        <option value="">— niet koppelen (rij wordt overgeslagen)</option>
                        {field.options!.map((option) => <option key={option} value={option}>{option}</option>)}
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

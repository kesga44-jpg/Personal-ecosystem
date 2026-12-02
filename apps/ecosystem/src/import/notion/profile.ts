import { readLocalValue, writeLocalValue } from '../../localValues';
import { targetById, type TargetId } from './targets';

/**
 * The owner's mapping per Notion database: which column feeds which app field and which source value means
 * which app value. Contains Notion column names and values, so it stays on the device (in the vault build
 * encrypted) and in the owner's own files; never in the repository (ADR 0025 § 3).
 */
export interface DatabaseProfile {
  target: TargetId;
  /** App field → Notion column (normalized name). */
  columns: Record<string, string>;
  /**
   * App field → (source value → app value). The key `''` stands for an empty cell. For a `lookup` field the app
   * value is the ID of an existing record; for a `columns` field the source key is a column name.
   */
  values: Record<string, Record<string, string>>;
}

export interface ImportProfiles {
  format: 'personal-ecosystem-notion-profiles';
  version: 1;
  databases: Record<string, DatabaseProfile>;
}

export const PROFILES_KEY = 'personal-ecosystem.notion-import.profiles';

export function emptyProfiles(): ImportProfiles {
  return { format: 'personal-ecosystem-notion-profiles', version: 1, databases: {} };
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isStringMap = (value: unknown): value is Record<string, string> => isRecord(value) && Object.values(value).every((item) => typeof item === 'string');

/** Validate a profile file; app fields and app values must exist, Notion names are free text. */
export function parseProfiles(input: unknown): ImportProfiles {
  if (!isRecord(input) || input.format !== 'personal-ecosystem-notion-profiles' || input.version !== 1 || !isRecord(input.databases)) {
    throw new Error('Dit is geen geldig importprofiel.');
  }
  const databases: Record<string, DatabaseProfile> = {};
  for (const [databaseId, value] of Object.entries(input.databases)) {
    if (!/^[0-9a-f]{32}$/u.test(databaseId) || !isRecord(value) || typeof value.target !== 'string') throw new Error('Ongeldig importprofiel.');
    const target = targetById(value.target);
    if (!target || !isStringMap(value.columns) || !isRecord(value.values) || !Object.values(value.values).every(isStringMap)) {
      throw new Error('Ongeldig importprofiel.');
    }
    for (const field of Object.keys(value.columns)) {
      if (!target.fields.some((candidate) => candidate.key === field)) throw new Error('Importprofiel noemt een onbekend veld.');
    }
    for (const [field, map] of Object.entries(value.values as Record<string, Record<string, string>>)) {
      const definition = target.fields.find((candidate) => candidate.key === field);
      if (!definition || !['enum', 'lookup', 'columns'].includes(definition.kind) ||
          (definition.kind === 'enum' && !Object.values(map).every((option) => definition.options!.includes(option)))) {
        throw new Error('Importprofiel noemt een onbekende waarde.');
      }
    }
    databases[databaseId] = { target: target.id, columns: { ...value.columns }, values: Object.fromEntries(Object.entries(value.values as Record<string, Record<string, string>>).map(([field, map]) => [field, { ...map }])) };
  }
  return { format: 'personal-ecosystem-notion-profiles', version: 1, databases };
}

export function loadProfiles(): ImportProfiles {
  try {
    const raw = readLocalValue(PROFILES_KEY);
    return raw ? parseProfiles(JSON.parse(raw)) : emptyProfiles();
  } catch {
    return emptyProfiles();
  }
}

export function saveProfiles(profiles: ImportProfiles): void {
  try {
    writeLocalValue(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Only a convenience: the owner can also export the profile as a file.
  }
}

/** A fresh profile: only the title field is preset, to the column Notion uses for the title. */
export function newProfile(target: TargetId, titleColumn: string | undefined): DatabaseProfile {
  const definition = targetById(target)!;
  const titleField = definition.fields.find((field) => field.kind === 'title');
  return { target, columns: titleField && titleColumn ? { [titleField.key]: titleColumn } : {}, values: {} };
}

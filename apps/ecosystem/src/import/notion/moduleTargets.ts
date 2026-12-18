import { QUEST_CATEGORIES, validateQuest, type Quest } from '@ecosystem/sidequest/domain';
import { TAGS, validateEntry } from '../../modules/dagboek/domain';
import { SPORTS, validateWorkout } from '../../modules/duur/domain';
import { validateExercise } from '../../modules/kracht/domain';
import { CATEGORIES, EQUIPMENT, KINDS } from '../../modules/kracht/exercises';
import { fieldRules, MEASURE_FIELDS, validateBodyDay } from '../../modules/lichaam/domain';
import { validateProduct } from '../../modules/voeding/domain';
import type { FieldDefinition, TargetDefinition } from './targets';

const date: FieldDefinition = { key: 'date', label: 'Datum', kind: 'date', required: true };
const points: FieldDefinition = { key: 'rewardPoints', label: 'Beloningspunten', kind: 'integer', min: 0, max: 10_000 };

export const MODULE_TARGETS: readonly TargetDefinition[] = [
  {
    id: 'products', label: 'Producten en ingrediënten', module: 'Voeding', mapper: 'notion-voeding-products@1',
    fields: [
      { key: 'name', label: 'Naam', kind: 'title', required: true },
      { key: 'brand', label: 'Merk', kind: 'text' },
      { key: 'barcode', label: 'Barcode', kind: 'text' },
      { key: 'category', label: 'Categorie', kind: 'text' },
      { key: 'servingGrams', label: 'Portie (g of ml)', kind: 'decimal', min: 0.01, max: 2000 },
      { key: 'basis', label: 'Basis voedingswaarden', kind: 'enum', options: ['100g', '100ml'], required: true },
      { key: 'kcal', label: 'Energie (kcal)', kind: 'decimal', min: 0, max: 1000, required: true },
      { key: 'protein', label: 'Eiwit (g)', kind: 'decimal', min: 0, max: 100, required: true },
      { key: 'carbs', label: 'Koolhydraten (g)', kind: 'decimal', min: 0, max: 100, required: true },
      { key: 'fat', label: 'Vet (g)', kind: 'decimal', min: 0, max: 100, required: true },
      { key: 'allergens', label: 'Allergenen', kind: 'list' }
    ],
    defaults: { brand: '', barcode: null, category: '', servingGrams: null, allergens: [] },
    finish: ({ kcal, protein, carbs, fat, barcode, basis, ...product }, _lookups, updatedAt) => {
      if (!basis) throw new Error('Basis voedingswaarden ontbreekt.');
      return { ...product, basis, barcode: barcode || null, per100: { kcal, protein, carbs, fat }, source: 'eigen', updatedAt };
    },
    validate: validateProduct
  },
  {
    id: 'exercises', label: 'Oefeningen', module: 'Kracht', mapper: 'notion-kracht-exercises@1',
    fields: [
      { key: 'name', label: 'Naam', kind: 'title', required: true },
      { key: 'category', label: 'Spiergroep', kind: 'enum', options: CATEGORIES, required: true },
      { key: 'equipment', label: 'Materiaal', kind: 'enum', options: EQUIPMENT, required: true },
      { key: 'kind', label: 'Meetwijze', kind: 'enum', options: KINDS, required: true }
    ],
    defaults: { source: 'eigen', wger: null },
    validate: validateExercise
  },
  {
    id: 'workouts', label: 'Duurtrainingen', module: 'Duur', mapper: 'notion-duur-workouts@1',
    fields: [
      { key: 'title', label: 'Naam', kind: 'title', required: true },
      date,
      { key: 'startedAt', label: 'Start (ISO 8601 met tijdzone)', kind: 'timestamp', required: true },
      { key: 'sport', label: 'Sport', kind: 'enum', options: SPORTS, required: true },
      { key: 'durationSec', label: 'Duur (s)', kind: 'integer', min: 1, max: 604800, required: true },
      { key: 'movingSec', label: 'Tijd in beweging (s)', kind: 'integer', min: 0, max: 604800 },
      { key: 'distanceM', label: 'Afstand (m)', kind: 'decimal', min: 0, max: 2_000_000 },
      { key: 'ascentM', label: 'Hoogtemeters', kind: 'decimal', min: 0, max: 50_000 },
      { key: 'avgHr', label: 'Gemiddelde hartslag', kind: 'integer', min: 20, max: 250 },
      { key: 'maxHr', label: 'Maximale hartslag', kind: 'integer', min: 20, max: 250 },
      { key: 'calories', label: 'Energie (kcal)', kind: 'decimal', min: 0, max: 50_000 },
      { key: 'notes', label: 'Notities', kind: 'text' }
    ],
    defaults: {
      movingSec: null, distanceM: null, ascentM: null, avgHr: null, maxHr: null, calories: null,
      notes: '', source: 'handmatig', fileName: null, fingerprint: null, hasTrack: false
    },
    validate: validateWorkout
  },
  {
    id: 'quests', label: 'Uitdagingen', module: 'SIDEQUEST', mapper: 'notion-sidequest-quests@1',
    fields: [
      { key: 'title', label: 'Naam', kind: 'title', required: true },
      { key: 'description', label: 'Omschrijving', kind: 'text' },
      { key: 'target', label: 'Doelaantal', kind: 'integer', min: 1, max: 10_000, required: true },
      { key: 'progress', label: 'Voortgang', kind: 'integer', min: 0, max: 10_000, required: true },
      { key: 'category', label: 'Categorie', kind: 'enum', options: QUEST_CATEGORIES },
      { key: 'createdAt', label: 'Aangemaakt (ISO 8601 met tijdzone)', kind: 'timestamp', required: true },
      { key: 'completedAt', label: 'Afgerond (ISO 8601 met tijdzone)', kind: 'timestamp' },
      { key: 'deadline', label: 'Deadline', kind: 'date' },
      points
    ],
    defaults: { description: '', category: 'Overig', completedAt: null, deadline: null, rewardPoints: 0 },
    finish: values => ({ ...values, status: values.progress === values.target ? 'completed' : 'active' }),
    validate: value => validateQuest(value as Quest)
  },
  {
    id: 'entries', label: 'Dagboeknotities', module: 'Lichaam & Dagboek', mapper: 'notion-dagboek-entries@1',
    naturalDateId: true,
    fields: [
      date,
      { key: 'mood', label: 'Stemming (1–5)', kind: 'integer', min: 1, max: 5, required: true },
      { key: 'energy', label: 'Energie (1–5)', kind: 'integer', min: 1, max: 5 },
      { key: 'text', label: 'Reflectie', kind: 'text' },
      { key: 'tags', label: `Labels (${TAGS.join(', ')})`, kind: 'list' },
      { key: 'gratitude', label: 'Dankbaarheid (één per regel)', kind: 'lines' }
    ],
    defaults: { energy: null, text: '', tags: [], gratitude: [] },
    validate: validateEntry
  },
  {
    id: 'days', label: 'Lichaamsregistraties', module: 'Lichaam & Dagboek', mapper: 'notion-lichaam-days@1',
    naturalDateId: true,
    fields: [
      date,
      ...MEASURE_FIELDS.map((key): FieldDefinition => {
        const rule = fieldRules[key];
        return { key, label: rule.unit ? `${rule.label} (${rule.unit})` : rule.label,
          kind: rule.decimals ? 'decimal' : 'integer', min: rule.min, max: rule.max };
      }),
      { key: 'note', label: 'Notitie', kind: 'text' }
    ],
    defaults: { ...Object.fromEntries(MEASURE_FIELDS.map(field => [field, null])), note: '' },
    validate: validateBodyDay
  }
];

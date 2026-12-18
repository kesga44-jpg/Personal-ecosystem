import {
  ACTION_STATUSES, EVALUATION_PERIODS, GOAL_STATUSES, HABIT_FREQUENCIES,
  validateAction, validateEvaluation, validateGoal, validateHabit, validateSkill
} from '../../modules/groei/domain';
import {
  CATEGORIES, SOURCE_STATUSES, SOURCE_TYPES, CREATOR_ROLES,
  validateHighlight, validateInsight, validateSource, validateCreator, validateStudyProgram, STUDY_STEPS, LOG_KINDS, validateLearningLog
} from '../../modules/kennis/domain';
import { DIRECTIONS, TRANSACTION_KINDS, INCOME_ALLOCATION_KINDS, MAX_CENTS, parseEuros, validateTransaction, validateInvestmentPlan, PLAN_STATUSES, RISK_PROFILES, FREQUENCIES } from '../../modules/financien/domain';
import { validateSession } from '../../modules/kracht/domain';
import { sportLabels, validateSportActivity } from '@ecosystem/sportapp/domain';

import { MODULE_TARGETS } from './moduleTargets';

/**
 * Import targets: Groei and Kennis (A9), Sport, Kracht and habit checks (A15). Only the app fields are
 * defined here. Which Notion column feeds which field, and which source value means which status, is chosen
 * by the owner in the app and kept in a local profile: Notion names never enter the repository (ADR 0025 § 3).
 */
export type TargetId =
  | 'goals' | 'skills' | 'habits' | 'actions' | 'evaluations' | 'sources' | 'highlights' | 'insights'
  | 'products' | 'exercises' | 'workouts' | 'quests' | 'entries' | 'days'
  | 'activities' | 'sessions' | 'strengthWorkouts' | 'strengthSets' | 'habitChecks' | 'creators' | 'studyPrograms' | 'learningLog' | 'transactions' | 'investmentPlans';

export type FieldKind =
  | 'title' | 'text' | 'date' | 'timestamp' | 'lines' | 'integer' | 'decimal' | 'percent' | 'enum' | 'checkbox' | 'list' | 'url' | 'relation' | 'relations'
  /** A source value is matched by the owner to an existing app record (an exercise, a habit). */
  | 'lookup'
  /** Several source columns, each matched by the owner to an existing app record (habit checkbox columns). */
  | 'columns';

export type LookupId = 'exercises' | 'habits';

export interface LookupOption {
  id: string;
  label: string;
  /** Exercise kind (Kracht): `gewicht`, `lichaam` or `tijd`. */
  kind?: string;
}

/** Existing app records the owner can match source values to. Read only. */
export type Lookups = Readonly<Record<LookupId, readonly LookupOption[]>>;

export interface FieldDefinition {
  key: string;
  label: string;
  kind: FieldKind;
  /** Allowed app values for `enum`. */
  options?: readonly string[];
  /** Bounds for `integer`. */
  min?: number;
  max?: number;
  /** Target of `relation` and `relations`. */
  target?: TargetId;
  /** Record list for `lookup` and `columns`. */
  lookup?: LookupId;
  /** Must be mapped to a column; there is no sensible default. */
  required?: boolean;
}

export interface TargetDefinition {
  id: TargetId;
  label: string;
  module: 'Groei' | 'Kennis' | 'Sport' | 'Kracht' | 'Financiën' | 'Voeding' | 'Duur' | 'SIDEQUEST' | 'Lichaam & Dagboek';
  mapper: string;
  naturalDateId?: boolean;
  fields: readonly FieldDefinition[];
  /** Values of a new record in the app, used for fields that are not mapped. */
  defaults: Readonly<Record<string, unknown>>;
  /** Turns field values into the record shape of the module, when that differs from the fields. May throw. */
  finish?(values: Record<string, unknown>, lookups: Lookups, importedAt: string): Record<string, unknown>;
  validate(record: unknown): void;
}

/** Without a time column, a date-only start is stored at noon UTC, so it stays on the same calendar day. */
const NOON = 'T12:00:00.000Z';

const relation = (key: string, label: string, target: TargetId): FieldDefinition => ({ key, label, kind: 'relation', target });
const relations = (key: string, label: string, target: TargetId): FieldDefinition => ({ key, label, kind: 'relations', target });

export const TARGETS: readonly TargetDefinition[] = [
  {
    id: 'goals', label: 'Doelen', module: 'Groei', mapper: 'notion-groei-goals@1',
    fields: [
      { key: 'title', label: 'Titel', kind: 'title', required: true },
      { key: 'description', label: 'Omschrijving', kind: 'text' },
      { key: 'area', label: 'Levensgebied', kind: 'text' },
      { key: 'status', label: 'Status', kind: 'enum', options: GOAL_STATUSES },
      { key: 'targetDate', label: 'Streefdatum', kind: 'date' },
      { key: 'measure', label: 'Meetbaar resultaat', kind: 'text' },
      { key: 'progress', label: 'Voortgang (%)', kind: 'percent' },
      relation('parentId', 'Hoofddoel', 'goals')
    ],
    defaults: { description: '', area: '', status: 'actief', targetDate: null, measure: '', progress: 0, parentId: null },
    validate: validateGoal
  },
  {
    id: 'skills', label: 'Vaardigheden', module: 'Groei', mapper: 'notion-groei-skills@1',
    fields: [
      { key: 'title', label: 'Titel', kind: 'title', required: true },
      { key: 'description', label: 'Omschrijving', kind: 'text' },
      { key: 'level', label: 'Niveau (1–10)', kind: 'integer', min: 1, max: 10 },
      { key: 'targetLevel', label: 'Doelniveau (1–10)', kind: 'integer', min: 1, max: 10 },
      relations('goalIds', 'Doelen', 'goals')
    ],
    defaults: { description: '', level: 1, targetLevel: 5, goalIds: [] },
    validate: validateSkill
  },
  {
    id: 'habits', label: 'Gewoontes', module: 'Groei', mapper: 'notion-groei-habits@1',
    fields: [
      { key: 'title', label: 'Titel', kind: 'title', required: true },
      { key: 'frequency', label: 'Frequentie', kind: 'enum', options: HABIT_FREQUENCIES },
      { key: 'weeklyTarget', label: 'Keer per week (1–7)', kind: 'integer', min: 1, max: 7 },
      relation('goalId', 'Doel', 'goals'),
      { key: 'archived', label: 'Gearchiveerd', kind: 'checkbox' }
    ],
    defaults: { frequency: 'dagelijks', weeklyTarget: 3, goalId: null, archived: false },
    validate: validateHabit
  },
  {
    id: 'actions', label: 'Acties', module: 'Groei', mapper: 'notion-groei-actions@1',
    fields: [
      { key: 'title', label: 'Titel', kind: 'title', required: true },
      { key: 'notes', label: 'Notities', kind: 'text' },
      { key: 'status', label: 'Status', kind: 'enum', options: ACTION_STATUSES },
      { key: 'dueDate', label: 'Deadline', kind: 'date' },
      { key: 'doneAt', label: 'Afgerond op', kind: 'date' },
      relation('goalId', 'Doel', 'goals'),
      relation('skillId', 'Vaardigheid', 'skills'),
      relation('insightId', 'Inzicht', 'insights')
    ],
    defaults: { notes: '', status: 'open', dueDate: null, doneAt: null, goalId: null, skillId: null, insightId: null },
    validate: validateAction
  },
  {
    id: 'evaluations', label: 'Evaluaties', module: 'Groei', mapper: 'notion-groei-evaluations@1',
    fields: [
      { key: 'periodStart', label: 'Begin van de periode', kind: 'date', required: true },
      { key: 'period', label: 'Periode', kind: 'enum', options: EVALUATION_PERIODS, required: true },
      { key: 'wentWell', label: 'Wat ging goed', kind: 'text' },
      { key: 'toImprove', label: 'Wat kan beter', kind: 'text' },
      { key: 'nextSteps', label: 'Volgende stappen', kind: 'text' },
      { key: 'score', label: 'Score (1–10)', kind: 'integer', min: 1, max: 10 },
      relations('goalIds', 'Doelen', 'goals')
    ],
    defaults: { wentWell: '', toImprove: '', nextSteps: '', score: null, goalIds: [] },
    validate: validateEvaluation
  },
  {
    id: 'creators', label: 'Makers', module: 'Kennis', mapper: 'notion-kennis-creators@1',
    fields: [
      { key: 'name', label: 'Naam', kind: 'title', required: true },
      { key: 'role', label: 'Rol', kind: 'enum', options: CREATOR_ROLES, required: true }
    ],
    defaults: {},
    validate: validateCreator
  },
  {
    id: 'sources', label: 'Bronnen', module: 'Kennis', mapper: 'notion-kennis-sources@1',
    fields: [
      { key: 'title', label: 'Titel', kind: 'title', required: true },
      { key: 'type', label: 'Soort', kind: 'enum', options: SOURCE_TYPES },
      { key: 'category', label: 'Categorie', kind: 'enum', options: CATEGORIES },
      { key: 'status', label: 'Status', kind: 'enum', options: SOURCE_STATUSES },
      { key: 'labels', label: 'Labels', kind: 'list' },
      { key: 'platform', label: 'Platform', kind: 'text' },
      { key: 'url', label: 'Link', kind: 'url' },
      { key: 'progress', label: 'Voortgang (%)', kind: 'percent' },
      { key: 'startedAt', label: 'Begonnen', kind: 'date' },
      { key: 'finishedAt', label: 'Afgerond', kind: 'date' },
      { key: 'rating', label: 'Waardering (1–5)', kind: 'integer', min: 1, max: 5 },
      { key: 'favorite', label: 'Favoriet', kind: 'checkbox' },
      { key: 'summary', label: 'Samenvatting', kind: 'text' },
      { key: 'notes', label: 'Notities', kind: 'text' },
      relations('goalIds', 'Doelen', 'goals'),
      relations('skillIds', 'Vaardigheden', 'skills'),
      relations('creatorIds', 'Makers', 'creators')
    ],
    defaults: {
      type: 'overig', category: 'algemeen', status: 'wil ik', labels: [], platform: '', url: '', progress: 0,
      startedAt: null, finishedAt: null, rating: null, favorite: false, summary: '', notes: '', goalIds: [], skillIds: [], creatorIds: []
    },
    validate: validateSource
  },
  {
    id: 'investmentPlans', label: 'Investeringsstrategie', module: 'Financiën', mapper: 'notion-financien-investment-plans@1',
    fields: [
      { key: 'name', label: 'Naam', kind: 'title', required: true },
      { key: 'status', label: 'Status', kind: 'enum', options: PLAN_STATUSES },
      { key: 'strategy', label: 'Strategie', kind: 'text' },
      { key: 'principles', label: 'Principes', kind: 'text' },
      { key: 'goal', label: 'Doel', kind: 'text' },
      { key: 'target', label: 'Doelbedrag EUR', kind: 'text' },
      { key: 'horizonYear', label: 'Horizonjaar', kind: 'integer', min: 2000, max: 2200, required: true },
      { key: 'riskProfile', label: 'Risicoprofiel', kind: 'enum', options: RISK_PROFILES, required: true },
      { key: 'contribution', label: 'Geplande periodieke inleg EUR', kind: 'text', required: true },
      { key: 'frequency', label: 'Frequentie', kind: 'enum', options: FREQUENCIES, required: true },
      { key: 'startDate', label: 'Startdatum', kind: 'date', required: true }
    ],
    defaults: { status: 'concept', strategy: '', principles: '', goal: '', target: '' },
    finish: ({ target, contribution, ...values }) => ({
      ...values, targetCents: target ? parseEuros(String(target)) : null,
      contributionCents: parseEuros(String(contribution)), allocation: []
    }),
    validate: validateInvestmentPlan
  },
  {
    id: 'transactions', label: 'Persoonlijke transacties', module: 'Financiën', mapper: 'notion-financien-transactions@1',
    fields: [
      { key: 'date', label: 'Datum', kind: 'date', required: true },
      { key: 'amount', label: 'Bedrag in EUR (positief)', kind: 'text', required: true },
      { key: 'direction', label: 'Richting', kind: 'enum', options: DIRECTIONS, required: true },
      { key: 'kind', label: 'Werkelijk of gepland', kind: 'enum', options: TRANSACTION_KINDS, required: true },
      { key: 'incomeAllocationKind', label: 'Inkomensclassificatie', kind: 'enum', options: INCOME_ALLOCATION_KINDS },
      { key: 'category', label: 'Categorie', kind: 'text' },
      { key: 'counterparty', label: 'Tegenpartij', kind: 'text' },
      { key: 'description', label: 'Omschrijving', kind: 'text' }
    ],
    defaults: { category: '', counterparty: '', description: '', incomeAllocationKind: null },
    finish: (values) => {
      const amountCents = parseEuros(String(values.amount));
      if (amountCents <= 0 || amountCents > MAX_CENTS) throw new Error('Ongeldig bedrag.');
      return { date: values.date, amountCents, direction: values.direction, kind: values.kind,
        category: values.category, counterparty: values.counterparty, description: values.description,
        incomeAllocationKind: values.incomeAllocationKind, categoryId: null, sourceId: null, potId: null };
    },
    validate: validateTransaction
  },
  {
    id: 'learningLog', label: 'Leerregistraties', module: 'Kennis', mapper: 'notion-kennis-learning-log@1',
    fields: [
      { key: 'date', label: 'Datum', kind: 'date', required: true },
      { key: 'kind', label: 'Activiteit', kind: 'enum', options: LOG_KINDS, required: true },
      { key: 'minutes', label: 'Minuten', kind: 'integer', min: 1, max: 1440, required: true },
      { key: 'note', label: 'Notitie', kind: 'text' },
      relation('sourceId', 'Bron', 'sources')
    ],
    defaults: { note: '', sourceId: null },
    validate: validateLearningLog
  },
  {
    id: 'studyPrograms', label: 'Studieprogramma’s', module: 'Kennis', mapper: 'notion-kennis-study-programs@1',
    fields: [
      { ...relation('sourceId', 'Bron', 'sources'), required: true },
      ...STUDY_STEPS.flatMap((step, index): FieldDefinition[] => [
        { key: 'note' + index, label: step + ' — notitie', kind: 'text' },
        { key: 'doneAt' + index, label: step + ' — afgerond op', kind: 'date' }
      ]),
      { key: 'measureStart', label: 'Begin meting', kind: 'date' },
      { key: 'measureResult', label: 'Meetresultaat', kind: 'text' }
    ],
    defaults: { sourceId: null, measureStart: null, measureResult: '' },
    finish: (values) => ({
      sourceId: values.sourceId,
      steps: STUDY_STEPS.map((_, index) => ({
        note: values['note' + index] ?? '',
        doneAt: values['doneAt' + index] ?? null,
        done: values['doneAt' + index] != null
      })),
      measureStart: values.measureStart,
      measureResult: values.measureResult
    }),
    validate: validateStudyProgram
  },
  {
    id: 'highlights', label: 'Highlights', module: 'Kennis', mapper: 'notion-kennis-highlights@1',
    fields: [
      { key: 'text', label: 'Tekst', kind: 'title', required: true },
      { key: 'location', label: 'Plaats (pagina, hoofdstuk, tijd)', kind: 'text' },
      { key: 'note', label: 'Notitie', kind: 'text' },
      relation('sourceId', 'Bron', 'sources')
    ],
    defaults: { location: '', note: '', sourceId: null },
    validate: validateHighlight
  },
  {
    id: 'insights', label: 'Inzichten', module: 'Kennis', mapper: 'notion-kennis-insights@1',
    fields: [
      { key: 'title', label: 'Titel', kind: 'title', required: true },
      { key: 'text', label: 'Tekst', kind: 'text' },
      { key: 'category', label: 'Categorie', kind: 'enum', options: CATEGORIES },
      relation('sourceId', 'Bron', 'sources'),
      relations('highlightIds', 'Highlights', 'highlights'),
      relations('goalIds', 'Doelen', 'goals'),
      relations('skillIds', 'Vaardigheden', 'skills')
    ],
    defaults: { text: '', category: 'algemeen', sourceId: null, highlightIds: [], goalIds: [], skillIds: [] },
    validate: validateInsight
  },
  {
    id: 'activities', label: 'Activiteiten', module: 'Sport', mapper: 'notion-sport-activities@1',
    fields: [
      { key: 'date', label: 'Datum', kind: 'date', required: true },
      { key: 'type', label: 'Soort', kind: 'enum', options: Object.keys(sportLabels) },
      { key: 'durationMinutes', label: 'Duur (minuten)', kind: 'integer', min: 1, max: 1440, required: true },
      { key: 'distanceKm', label: 'Afstand (km)', kind: 'decimal', min: 0.01, max: 1000 },
      { key: 'notes', label: 'Notities', kind: 'text' }
    ],
    defaults: { type: 'other', distanceKm: null, notes: '' },
    finish: (values) => ({
      startedAt: `${String(values.date)}${NOON}`, type: values.type, durationMinutes: values.durationMinutes,
      distanceKm: values.distanceKm, notes: values.notes
    }),
    validate: validateSportActivity
  },
  {
    id: 'sessions', label: 'Krachttrainingen', module: 'Kracht', mapper: 'notion-kracht-sessions@1',
    fields: [
      { key: 'name', label: 'Naam', kind: 'title', required: true },
      { key: 'date', label: 'Datum', kind: 'date', required: true },
      { key: 'exercise', label: 'Oefening', kind: 'lookup', lookup: 'exercises', required: true },
      { key: 'sets', label: 'Aantal sets (1–30)', kind: 'integer', min: 1, max: 30 },
      { key: 'reps', label: 'Herhalingen per set', kind: 'integer', min: 1, max: 500 },
      { key: 'weightKg', label: 'Gewicht per set (kg)', kind: 'decimal', min: 0, max: 500 },
      { key: 'seconds', label: 'Seconden per set', kind: 'integer', min: 1, max: 7200 }
    ],
    defaults: { sets: 1, reps: null, weightKg: null, seconds: null },
    finish: (values, lookups) => {
      const exercise = lookups.exercises.find((option) => option.id === values.exercise);
      if (!exercise) throw new Error('Oefening: niet gevonden in Kracht.');
      const set = exercise.kind === 'tijd'
        ? { reps: null, weightKg: values.weightKg ?? null, seconds: values.seconds ?? null }
        : { reps: values.reps ?? null, weightKg: values.weightKg ?? null, seconds: null };
      const at = `${String(values.date)}${NOON}`;
      return {
        date: values.date, startedAt: at, finishedAt: at, templateId: null, name: values.name,
        exercises: [{ exerciseId: exercise.id, name: exercise.label, kind: exercise.kind, sets: Array.from({ length: Number(values.sets) }, () => ({ ...set })) }]
      };
    },
    validate: (record) => validateSession(record)
  },
  {
    id: 'strengthWorkouts', label: 'Krachttrainingen met gekoppelde sets', module: 'Kracht', mapper: 'notion-kracht-linked-sessions@1',
    fields: [
      { key: 'name', label: 'Naam', kind: 'title', required: true },
      { key: 'date', label: 'Datum', kind: 'date', required: true },
      { key: 'startedAt', label: 'Start (ISO 8601 met tijdzone)', kind: 'timestamp' },
      { key: 'finishedAt', label: 'Einde (ISO 8601 met tijdzone)', kind: 'timestamp' },
      { ...relations('setIds', 'Gekoppelde sets', 'strengthSets'), required: true }
    ],
    defaults: { startedAt: null, finishedAt: null },
    validate: value => {
      const row = value as { setIds?: unknown[] };
      if (!row.setIds?.length) throw new Error('Koppel minstens één set uit de export.');
    }
  },
  {
    id: 'strengthSets', label: 'Losse sets voor gekoppelde trainingen', module: 'Kracht', mapper: 'notion-kracht-set-rows@1',
    fields: [
      relation('exerciseId', 'Relatie naar oefening', 'exercises'),
      { key: 'exerciseLookup', label: 'Oefening uit Kracht kiezen', kind: 'lookup', lookup: 'exercises' },
      { key: 'reps', label: 'Herhalingen', kind: 'integer', min: 1, max: 500 },
      { key: 'weightKg', label: 'Gewicht (kg)', kind: 'decimal', min: 0, max: 500 },
      { key: 'seconds', label: 'Duur (seconden)', kind: 'integer', min: 1, max: 7200 }
    ],
    defaults: { exerciseId: null, exerciseLookup: null, reps: null, weightKg: null, seconds: null },
    validate: value => {
      const row = value as { exerciseId: string | null; exerciseLookup: string | null };
      if (Boolean(row.exerciseId) === Boolean(row.exerciseLookup)) throw new Error('Kies precies één manier om de oefening te koppelen.');
    }
  },
  {
    id: 'habitChecks', label: 'Afvinkingen van gewoontes', module: 'Groei', mapper: 'notion-groei-habit-checks@1',
    fields: [
      { key: 'date', label: 'Datum', kind: 'date', required: true },
      { key: 'habits', label: 'Vinkjeskolommen', kind: 'columns', lookup: 'habits' }
    ],
    defaults: {},
    validate: () => undefined
  },
  ...MODULE_TARGETS
];

export function targetById(id: string): TargetDefinition | undefined {
  return TARGETS.find((target) => target.id === id);
}

export function targetByMapper(mapper: string): TargetDefinition | undefined {
  return TARGETS.find((target) => target.mapper === mapper);
}

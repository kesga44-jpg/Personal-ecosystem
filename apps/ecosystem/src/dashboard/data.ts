/** Gegevens voor het dashboard en de herinneringen: alleen samenvattingen (ADR 0020 § 2). */
import { openLocalDatabase } from '@ecosystem/storage';
import { openResources } from './openResources';
import { databaseConfig as hubConfig } from '@ecosystem/hub/App';
import { databaseConfig as sportConfig } from '@ecosystem/sportapp/App';
import { databaseConfig as questConfig } from '@ecosystem/sidequest/App';
import type { Shortcut } from '@ecosystem/hub/domain';
import type { Activity } from '@ecosystem/sportapp/domain';
import type { Habit, HabitCheck, Quest, SportLink } from '@ecosystem/sidequest/domain';
import { databaseConfig as lichaamConfig } from '../modules/lichaam/storage';
import type { BodyDay } from '../modules/lichaam/domain';
import { databaseConfig as dagboekConfig } from '../modules/dagboek/storage';
import type { JournalEntry } from '../modules/dagboek/domain';
import { databaseConfig as voedingConfig } from '../modules/voeding/storage';
import type { FoodEntry } from '../modules/voeding/domain';
import { databaseConfig as krachtConfig } from '../modules/kracht/storage';
import type { Session as StrengthSession } from '../modules/kracht/domain';
import { databaseConfig as duurConfig } from '../modules/duur/storage';
import type { Workout as EnduranceWorkout } from '../modules/duur/domain';
import { databaseConfig as groeiConfig } from '../modules/groei/storage';
import { groeiSummary, sortActions, type Action, type Goal, type Habit as GrowthHabit, type HabitCheck as GrowthCheck } from '../modules/groei/domain';
import { insightsThisWeek, kennisSummary, type Insight, type LearningLog, type Source } from '../modules/kennis/domain';
import { databaseConfig as financienConfig } from '../modules/financien/storage';
import { financienSummary, type Budget, type Category, type InvestmentPlan, type Transaction } from '../modules/financien/domain';
import type { NutritionPlan, PlannedMeal } from '../modules/voeding/planner';
import { plannedTodaySummary } from '../modules/voeding/mealplan';
import { datesOnly, enduranceTotalsOnly } from './projections';
import { readLocalValue } from '../localValues';

export interface DashboardData {
  dayPlan?: {
    due: number;
    stale: number;
    upcoming: number;
    inbox: { id: string; title: string }[];
    nextAction?: { id: string; title: string; goal: string | undefined; dueDate: string | null };
    plans: { id: string; title: string; date: string; minutes: number; trainingId: string | null }[];
    milestones: { date: string; source: string; href: string }[];
  };
  activities: Activity[];
  habits: Habit[];
  checks: HabitCheck[];
  quests: Quest[];
  /** Instelling van de koppeling Sport → SIDEQUEST (aan/uit en vanaf welke dag), voor dezelfde punten als in SIDEQUEST. */
  sportLink: SportLink | undefined;
  shortcuts: Shortcut[];
  /** Alleen datums van Lichaam-registraties; geen waarden (ADR 0020 § 2). */
  lichaamDates: { date: string }[];
  /** Alleen datums van Dagboek-notities; geen stemming of tekst. */
  dagboekDates: { date: string }[];
  /** Alleen datums van Voeding-registraties; geen producten of hoeveelheden. */
  voedingDates: { date: string }[];
  /** Alleen datums van Kracht-trainingen; geen oefeningen of gewichten. */
  krachtDates: { date: string }[];
  /** Alleen datum, afstand en duur van Duur-trainingen; geen routes of hartslag. */
  duurTotals: { date: string; distanceM: number | null; durationSec: number }[];
  /** Groei: alleen tellers (A16, DATA_OWNERSHIP.md). */
  groei: ReturnType<typeof groeiSummary> | null;
  /** Kennis: alleen tellers. */
  kennis: (ReturnType<typeof kennisSummary> & { insightsThisWeek: number }) | null;
  /** Financiën: alleen maandtotalen en tellers, geen omschrijvingen of tegenpartijen. */
  financien: ReturnType<typeof financienSummary> | null;
  /** Voeding-planning: alleen tellers voor vandaag. */
  maaltijden: ReturnType<typeof plannedTodaySummary> | null;
}

function todayKey(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export const emptyData: DashboardData = { activities: [], habits: [], checks: [], quests: [], sportLink: undefined, shortcuts: [], lichaamDates: [], dagboekDates: [], voedingDates: [], krachtDates: [], duurTotals: [], groei: null, kennis: null, financien: null, maaltijden: null };

export function lastBackup(): string {
  try {
    return readLocalValue('personal-ecosystem.backup.last-export') ?? '';
  } catch {
    return '';
  }
}

/** Leest alleen samenvattingen uit de modules (ADR 0020 § 2); het dashboard schrijft nooit in andere modules. */
export async function loadData(): Promise<DashboardData> {
  const [hub, sport, quest, lichaam, dagboek, voeding, kracht, duur, groei, financien] = await openResources([
    () => openLocalDatabase(hubConfig),
    () => openLocalDatabase(sportConfig),
    () => openLocalDatabase(questConfig),
    () => openLocalDatabase(lichaamConfig),
    () => openLocalDatabase(dagboekConfig),
    () => openLocalDatabase(voedingConfig),
    () => openLocalDatabase(krachtConfig),
    () => openLocalDatabase(duurConfig),
    () => openLocalDatabase(groeiConfig),
    () => openLocalDatabase(financienConfig)
  ]);
  try {
    const today = todayKey();
    const [shortcuts, activities, quests, sportLink, bodyDays, journal, food, strength, endurance, goals, actions, growthHabits, growthChecks, sources, insights, learningLog, transactions, budgets, categories, investmentPlans, nutritionPlans, plannedMeals, planning] = await Promise.all([
      hub.list<Shortcut>('shortcuts'),
      sport.list<Activity>('activities'),
      quest.list<Quest>('quests'),
      quest.get<SportLink>('settings', 'sport-link'),
      lichaam.list<BodyDay>('days'),
      dagboek.list<JournalEntry>('entries'),
      voeding.list<FoodEntry>('entries'),
      kracht.list<StrengthSession>('sessions'),
      duur.list<EnduranceWorkout>('workouts'),
      groei.list<Goal>('goals'),
      groei.list<Action>('actions'),
      groei.list<GrowthHabit>('habits'),
      groei.list<GrowthCheck>('habitChecks'),
      groei.list<Source>('sources'),
      groei.list<Insight>('insights'),
      groei.list<LearningLog>('learningLog'),
      financien.list<Transaction>('transactions'),
      financien.list<Budget>('budgets'),
      financien.list<Category>('categories'),
      financien.list<InvestmentPlan>('investmentPlans'),
      voeding.list<NutritionPlan>('nutritionPlans'),
      voeding.list<PlannedMeal>('plannedMeals'),
      sport.list<{ id: string; kind: string; title: string; date: string; minutes: number; trainingId: string | null }>('planning')
    ]);
    const habits: Habit[] = growthHabits.map((habit) => ({
      id: habit.id,
      title: habit.title,
      frequency: habit.frequency === 'dagelijks' ? 'daily' : 'weekly',
      weeklyTarget: habit.frequency === 'dagelijks' ? 1 : habit.weeklyTarget,
      archived: habit.archived,
      createdAt: habit.createdAt
    }));
    const summaries = {
      groei: groeiSummary({ goals, actions, habits: growthHabits, checks: growthChecks }, today),
      kennis: { ...kennisSummary({ sources, insights, log: learningLog }, today), insightsThisWeek: insightsThisWeek(insights, today) },
      financien: financienSummary({ transactions, budgets, categories, plans: investmentPlans }, today),
      maaltijden: plannedTodaySummary(nutritionPlans, plannedMeals, food as { plannedMealId?: string }[], today)
    };
    const cutoff = new Date(today+'T12:00:00');
    cutoff.setDate(cutoff.getDate()-14);
    const soon = new Date(today+'T12:00:00');
    soon.setDate(soon.getDate()+7);
    const open = actions.filter(action => action.status !== 'klaar');
    const next = sortActions(open.filter(action => !action.inbox), today)[0];
    const goalTitles = new Map(goals.map(goal => [goal.id, goal.title]));
    const recentGoalWork = new Set(actions.filter(action =>
      action.goalId && action.status === 'klaar' && action.doneAt && Date.parse(action.doneAt+'T23:59:59') >= cutoff.getTime()
    ).map(action => action.goalId));
    const dayPlan = {
      due: open.filter(a=>a.dueDate===today).length,
      inbox: open.filter(action => action.inbox).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(({ id, title }) => ({ id, title })),
      ...(next ? { nextAction: { id: next.id, title: next.title, goal: goalTitles.get(next.goalId ?? ''), dueDate: next.dueDate } } : {}),
      stale: goals.filter(g=>g.status==='actief' && !recentGoalWork.has(g.id) && Date.parse(g.updatedAt)<cutoff.getTime()).length,
      upcoming: goals.filter(g=>g.status==='actief' && g.targetDate && Date.parse(g.targetDate+'T00:00:00')<=soon.getTime()).length,
      plans: planning.filter(p=>p.kind==='plan' && p.date>=today && Date.parse(p.date+'T00:00:00')<=soon.getTime()).map(({ id, title, date, minutes, trainingId }) => ({ id, title, date, minutes, trainingId })),
      milestones: [
        ...actions.filter(a=>a.status==='klaar' && a.doneAt).map(a=>({date:a.doneAt!,source:'Actie afgerond',href:'/groei/acties'})),
        ...sources.filter(s=>s.finishedAt).map(s=>({date:s.finishedAt!.slice(0,10),source:'Bron afgerond',href:'/kennis'}))
      ]
    };
    return { dayPlan, activities, habits, checks: growthChecks, quests, sportLink, shortcuts, lichaamDates: datesOnly(bodyDays), dagboekDates: datesOnly(journal), voedingDates: datesOnly(food), krachtDates: datesOnly(strength), duurTotals: enduranceTotalsOnly(endurance), ...summaries };
  } finally {
    hub.close();
    sport.close();
    quest.close();
    lichaam.close();
    dagboek.close();
    voeding.close();
    kracht.close();
    duur.close();
    groei.close();
    financien.close();
  }
}

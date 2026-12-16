import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { BrowserRouter, Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { newId } from '@ecosystem/core';
import { openLocalDatabase, runStorageAction as performStorageAction, type LocalDatabase } from '@ecosystem/storage';
import { AppFrame, Button, Card, ConfirmAction, EmptyState, ErrorBanner, Field, LoadingState, PageHeader, StatusPill, type ModuleLink } from '@ecosystem/ui';
import {
  ACTION_STATUSES,
  INBOX_CATEGORIES,
  suggestInboxCategory,
  EVALUATION_PERIODS,
  FIVE_STEPS,
  GOAL_STATUSES,
  GROWTH_SYSTEM_LABEL,
  checkId,
  filterGoals,
  findGoalCycle,
  formatEuros,
  goalOverview,
  habitStreak,
  habitWeek,
  isOverdue,
  parseEuros,
  sortActions,
  tenTenIncome,
  tenTenResult,
  validateAction,
  validateEvaluation,
  validateGoal,
  validateHabit,
  validateSettings,
  validateSkill,
  validateTenTen,
  withActionStatus,
  type Action,
  type ActionStatus,
  type InboxCategory,
  type Evaluation,
  type EvaluationPeriod,
  type Goal,
  type GoalStatus,
  type GrowthSettings,
  type Habit,
  type HabitCheck,
  type Skill,
  type SortKey,
  type TenTenMonth
} from './domain';
import { databaseConfig } from './storage';
import { loadGoalConnections, type GoalConnection } from './goalConnections';
import { loadIncomeByMonth } from './financeIncome';
import { ConceptNotice, useFormConcept } from '../../formConcept';

const navigation = [
  { to: '/', label: 'Vandaag', icon: '⌂' },
  { to: '/doelen', label: 'Doelen', icon: '◎' },
  { to: '/gewoontes', label: 'Gewoontes', icon: '↻' },
  { to: '/vaardigheden', label: 'Vaardigheden', icon: '★' },
  { to: '/evaluaties', label: 'Evaluaties', icon: '✎' }
];

/** Acties en het Groeisysteem staan niet in de hoofdnavigatie (ontwerp § 6) maar blijven bereikbaar vanuit Vandaag en Doelen. */
function SecondaryLinks() {
  return (
    <div className="chip-row">
      <Link className="chip" to="/visie">◎ Vision Board</Link>
      <Link className="chip" to="/acties">☑ Alle acties</Link>
      <Link className="chip" to="/systeem">∞ Groeisysteem</Link>
    </div>
  );
}

const UNAVAILABLE = 'Niet meer beschikbaar';

interface Data {
  goals: Goal[];
  skills: Skill[];
  habits: Habit[];
  checks: HabitCheck[];
  actions: Action[];
  evaluations: Evaluation[];
  tenTen: TenTenMonth[];
  settings: GrowthSettings | null;
  /** Inzichten uit Kennis (zelfde database): alleen ID, titel en doelen, voor herkomst en relaties. */
  insights: KennisRef[];
  /** Bronnen uit Kennis (zelfde database): alleen ID, titel en doelen. */
  sources: KennisRef[];
}

interface KennisRef {
  id: string;
  title: string;
  goalIds: string[];
}

function kennisRefs(records: readonly { id: string; title: string; goalIds?: unknown }[]): KennisRef[] {
  return records
    .map(({ id, title, goalIds }) => ({ id, title, goalIds: Array.isArray(goalIds) ? goalIds.filter((item): item is string => typeof item === 'string') : [] }))
    .sort((a, b) => a.title.localeCompare(b.title, 'nl-NL'));
}

const empty: Data = { goals: [], skills: [], habits: [], checks: [], actions: [], evaluations: [], tenTen: [], settings: null, insights: [], sources: [] };

type Run = (action: (db: LocalDatabase) => Promise<void>) => Promise<boolean>;

function todayKey(): string {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function formatDate(date: string | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
}

function nowIso(): string {
  return new Date().toISOString();
}

export default function GroeiApp({ links }: { links: ModuleLink[] }) {
  return (
    <BrowserRouter basename="/groei">
      <GroeiRoutes links={links} />
    </BrowserRouter>
  );
}

function GroeiRoutes({ links }: { links: ModuleLink[] }) {
  const [database, setDatabase] = useState<LocalDatabase | null>(null);
  const [data, setData] = useState<Data>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh(db: LocalDatabase) {
    const [goals, skills, habits, checks, actions, evaluations, tenTen, settings, insights, sources] = await Promise.all([
      db.list<Goal>('goals'),
      db.list<Skill>('skills'),
      db.list<Habit>('habits'),
      db.list<HabitCheck>('habitChecks'),
      db.list<Action>('actions'),
      db.list<Evaluation>('evaluations'),
      db.list<TenTenMonth>('tenTen'),
      db.get<GrowthSettings>('settings', 'ugs'),
      db.list<{ id: string; title: string; goalIds?: unknown }>('insights'),
      db.list<{ id: string; title: string; goalIds?: unknown }>('sources')
    ]);
    setData({
      goals,
      skills: skills.sort((a, b) => a.title.localeCompare(b.title, 'nl-NL')),
      habits: habits.sort((a, b) => a.title.localeCompare(b.title, 'nl-NL')),
      checks,
      actions,
      evaluations: evaluations.sort((a, b) => b.periodStart.localeCompare(a.periodStart)),
      tenTen: tenTen.sort((a, b) => b.id.localeCompare(a.id)),
      settings: settings ?? null,
      insights: kennisRefs(insights),
      sources: kennisRefs(sources)
    });
  }

  useEffect(() => {
    let active = true;
    let opened: LocalDatabase | null = null;
    void openLocalDatabase(databaseConfig)
      .then(async (db) => {
        opened = db;
        await refresh(db);
        if (active) setDatabase(db);
      })
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : 'Lokale gegevens konden niet worden geopend.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      opened?.close();
    };
  }, []);

  useEffect(()=>{
    if(!database) return;
    const captured=()=>void refresh(database).catch(()=>setError('Acties laden mislukt.'));
    window.addEventListener('pe-captured',captured);
    return ()=>window.removeEventListener('pe-captured',captured);
  },[database]);

  const run: Run = async (action) => {
    if (!database) {
      setError('Lokale opslag is niet beschikbaar.');
      return false;
    }
    return performStorageAction(() => action(database), () => refresh(database), setError, 'De wijziging kon niet worden opgeslagen.');
  };

  return (
    <AppFrame appName="Groei" appMark="◎" navigation={navigation} moduleLinks={links}>
      {loading ? (
        <LoadingState />
      ) : (
        <>
          {error && <ErrorBanner message={error} />}
          <Routes>
            <Route path="/" element={<OverviewPage data={data} run={run} />} />
            <Route path="/doelen" element={<GoalsPage data={data} run={run} />} />
            <Route path="/doelen/:id" element={<GoalDetailPage data={data} run={run} />} />
            <Route path="/visie" element={<VisionPage goals={data.goals} actions={data.actions} />} />
            <Route path="/acties" element={<ActionsPage data={data} run={run} />} />
            <Route path="/gewoontes" element={<HabitsPage data={data} run={run} />} />
            <Route path="/vaardigheden" element={<SkillsPage data={data} run={run} />} />
            <Route path="/evaluaties" element={<EvaluationsPage data={data} run={run} />} />
            <Route path="/systeem" element={<SystemPage data={data} run={run} />} />
            <Route path="*" element={<OverviewPage data={data} run={run} />} />
          </Routes>
        </>
      )}
    </AppFrame>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card className="metric">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-note">{note}</p>
    </Card>
  );
}

function titleOf(list: readonly { id: string; title: string }[], id: string | null): string {
  if (!id) return '—';
  return list.find((item) => item.id === id)?.title ?? UNAVAILABLE;
}

function GoalRef({ goals, id }: { goals: Goal[]; id: string | null }) {
  if (!id) return <>—</>;
  const goal = goals.find((item) => item.id === id);
  return goal ? <Link to={`/doelen/${goal.id}`}>{goal.title}</Link> : <span className="item-subtitle">{UNAVAILABLE}</span>;
}

function toggleCheck(run: Run, habit: Habit, date: string, checked: boolean) {
  const id = checkId(habit.id, date);
  return run((db) => (checked ? db.remove('habitChecks', id) : db.put('habitChecks', { id, habitId: habit.id, date })));
}

// ——— Overzicht ———

function OverviewPage({ data, run }: { data: Data; run: Run }) {
  const today = todayKey();
  const active = data.goals.filter((goal) => goal.status === 'actief');
  const open = sortActions(data.actions.filter((action) => action.status !== 'klaar'), today);
  const overdue = open.filter((action) => isOverdue(action, today));
  const withoutAction = active.filter((goal) => !open.some((action) => action.goalId === goal.id));
  const pastTarget = active.filter((goal) => goal.targetDate && goal.targetDate < today && goal.progress < 100);
  const habits = data.habits.filter((habit) => !habit.archived);
  const doneToday = habits.filter((habit) => data.checks.some((check) => check.id === checkId(habit.id, today)));

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Vandaag" description="Je gewoontes en acties van vandaag." action={<Link className="button button-primary" to="/doelen?nieuw=1">＋ Doel</Link>} />
      <SecondaryLinks />
      <div className="grid grid-4">
        <Metric label="Actieve doelen" value={String(active.length)} note={`${data.goals.length} in totaal`} />
        <Metric label="Open acties" value={String(open.length)} note={overdue.length ? `${overdue.length} te laat` : 'Niets te laat'} />
        <Metric label="Gewoontes vandaag" value={`${doneToday.length}/${habits.length}`} note="Afgevinkt" />
        <Metric label="Evaluaties" value={String(data.evaluations.length)} note={data.evaluations[0] ? `Laatste: ${formatDate(data.evaluations[0].periodStart)}` : 'Nog geen'} />
      </div>
      <Card title="Aandacht voor je doelen">
        <p className="item-subtitle">Gebaseerd op actieve doelen, hun streefdatum en rechtstreeks gekoppelde open acties, op {formatDate(today)}.</p>
        <p>{withoutAction.length} actieve doelen zonder rechtstreeks gekoppelde open actie · {pastTarget.length} doelen voorbij hun streefdatum met minder dan 100% voortgang.</p>
        {withoutAction.length > 0 && <div className="list">{withoutAction.slice(0, 5).map((goal) => <div className="list-item" key={goal.id}><Link to={`/doelen/${goal.id}`}>Aandachtspunt: {goal.title}</Link><span className="item-subtitle">Geen open actie</span></div>)}</div>}
        {pastTarget.length > 0 && <div className="list">{pastTarget.slice(0, 5).map((goal) => <div className="list-item" key={goal.id}><Link to={`/doelen/${goal.id}`}>Aandachtspunt: {goal.title}</Link><span className="item-subtitle">Streefdatum {formatDate(goal.targetDate)}</span></div>)}</div>}
        <p className="item-subtitle">Maximaal vijf doelen per aandachtspunt. Een ontbrekende actie betekent niet dat je geen voortgang maakt.</p>
      </Card>
      <div className="grid grid-2">
        <Card title="Gewoontes vandaag">
          {habits.length ? (
            <div className="list">
              {habits.map((habit) => {
                const checked = data.checks.some((check) => check.id === checkId(habit.id, today));
                const week = habitWeek(habit, data.checks, today);
                return (
                  <div className="list-item" key={habit.id}>
                    <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                      <input type="checkbox" checked={checked} onChange={() => void toggleCheck(run, habit, today, checked)} aria-label={`${habit.title} vandaag afgevinkt`} />
                      <span className="item-title">{habit.title}</span>
                    </label>
                    <StatusPill tone={week.reached ? 'good' : 'neutral'}>{week.done}/{week.target} deze week</StatusPill>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="Nog geen gewoontes">Voeg een gewoonte toe onder Gewoontes.</EmptyState>
          )}
        </Card>
        <Card title="Volgende acties" action={<Link className="text-button" to="/acties">Alle acties</Link>}>
          {open.length ? (
            <div className="list">
              {open.slice(0, 6).map((action) => (
                <div className="list-item" key={action.id}>
                  <div>
                    <p className="item-title">{action.title}</p>
                    <p className="item-subtitle">{titleOf(data.goals, action.goalId)} · {formatDate(action.dueDate)}</p>
                  </div>
                  {isOverdue(action, today) ? <StatusPill tone="warning">Te laat</StatusPill> : <StatusPill>{action.status}</StatusPill>}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="Geen open acties">Een actie is een concrete stap richting een doel.</EmptyState>
          )}
        </Card>
      </div>
      <Card title="Actieve doelen">
        {active.length ? (
          <div className="list">
            {active.map((goal) => (
              <div className="list-item" key={goal.id}>
                <div>
                  <p className="item-title"><Link to={`/doelen/${goal.id}`}>{goal.title}</Link></p>
                  <p className="item-subtitle">{goal.area || 'Geen gebied'} · streefdatum {formatDate(goal.targetDate)}</p>
                </div>
                <progress max={100} value={goal.progress} aria-label={`Voortgang ${goal.title}`} />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Nog geen actieve doelen">Begin met één doel dat je dit jaar wilt bereiken. Er worden geen voorbeeldgegevens getoond.</EmptyState>
        )}
      </Card>
    </div>
  );
}

// ——— Doelen ———

interface GoalForm {
  image: string;
  title: string;
  description: string;
  parentId: string;
  area: string;
  status: GoalStatus;
  targetDate: string;
  measure: string;
  progress: string;
}

function goalForm(goal?: Goal, parentId = ''): GoalForm {
  return {
    image: goal?.image ?? '',
    title: goal?.title ?? '',
    description: goal?.description ?? '',
    parentId: goal?.parentId ?? parentId,
    area: goal?.area ?? '',
    status: goal?.status ?? 'actief',
    targetDate: goal?.targetDate ?? '',
    measure: goal?.measure ?? '',
    progress: String(goal?.progress ?? 0)
  };
}

function GoalEditor({ data, run, goal, parentId, onDone }: { data: Data; run: Run; goal?: Goal; parentId?: string; onDone: () => void }) {
  const [form, setForm] = useState<GoalForm>(() => goalForm(goal, parentId));
  const [formError, setFormError] = useState('');
  const concept = useFormConcept('groei.doel', goal?.id ?? `nieuw:${parentId ?? ''}`, 'Doel', form, goalForm(goal, parentId), setForm);
  const set = <K extends keyof GoalForm>(key: K, value: GoalForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const parents = data.goals.filter((candidate) => candidate.id !== goal?.id);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const next: Goal = {
        ...(goal ?? {}),
        id: goal?.id ?? newId(),
        title: form.title.trim(),
        description: form.description.trim(),
        parentId: form.parentId || null,
        area: form.area.trim(),
        status: form.status,
        targetDate: form.targetDate || null,
        measure: form.measure.trim(),
        progress: Number(form.progress),
        createdAt: goal?.createdAt ?? now,
        updatedAt: now
      };
      if (form.image) next.image = form.image;
      else delete next.image;
      validateGoal(next);
      if (findGoalCycle([...data.goals.filter((item) => item.id !== next.id), next])) throw new Error('Dit subdoel zou naar zichzelf terugverwijzen.');
      if (await run((db) => db.put('goals', next))) {
        concept.clear();
        onDone();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Het doel bevat ongeldige gegevens.');
    }
  }

  return (
    <Card title={goal ? 'Doel aanpassen' : 'Nieuw doel'}>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        <Field label="Titel">
          <input value={form.title} maxLength={200} onChange={(event) => set('title', event.target.value)} required />
        </Field>
        <div className="form-grid">
          <Field label="Levensgebied" hint="Bijvoorbeeld Gezondheid, Werk of Relaties">
            <input value={form.area} maxLength={200} onChange={(event) => set('area', event.target.value)} />
          </Field>
          <Field label="Subdoel van">
            <select value={form.parentId} onChange={(event) => set('parentId', event.target.value)}>
              <option value="">Geen (hoofddoel)</option>
              {parents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={(event) => set('status', event.target.value as GoalStatus)}>
              {GOAL_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </Field>
          <Field label="Streefdatum">
            <input type="date" value={form.targetDate} onChange={(event) => set('targetDate', event.target.value)} />
          </Field>
          <Field label="Voortgang (%)">
            <input type="number" min={0} max={100} step={1} value={form.progress} onChange={(event) => set('progress', event.target.value)} />
          </Field>
        </div>
        <Field label="Hoe meet je het?">
          <input value={form.measure} onChange={(event) => set('measure', event.target.value)} />
        </Field>
        <Field label="Omschrijving">
          <textarea placeholder="Visie, waarden en gewenste ontwikkeling" value={form.description} onChange={(event) => set('description', event.target.value)} />
        </Field>
        <Field label="Visionboard · afbeelding tot 125 kB">
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>{
            const file=event.target.files?.[0];
            if (!file) return;
            if (file.size>125000) { setFormError('Kies een afbeelding tot 125 kB.'); return; }
            const reader=new FileReader();
            reader.onload=()=>set('image',String(reader.result));
            reader.onerror=()=>setFormError('Afbeelding lezen mislukt.');
            reader.readAsDataURL(file);
          }}/>
        </Field>
        {form.image && <Button type="button" variant="secondary" onClick={()=>set('image','')}>Afbeelding verwijderen</Button>}

        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={onDone}>Annuleren</Button>
          <Button type="submit">Doel opslaan</Button>
        </div>
      </form>
    </Card>
  );
}

function GoalsPage({ data, run }: { data: Data; run: Run }) {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<GoalStatus | ''>('');
  const [area, setArea] = useState('');
  const [sort, setSort] = useState<SortKey>('gewijzigd');
  const areas = useMemo(() => [...new Set(data.goals.map((goal) => goal.area).filter(Boolean))].sort(), [data.goals]);
  const overview = new Map(goalOverview(data.goals, data.actions).map((item) => [item.goal.id, item]));
  const results = filterGoals(data.goals, { query, status, area, sort });
  const creating = params.get('nieuw') === '1';

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Doelen" description="Hoofddoelen en subdoelen. Zoek, filter en sorteer." action={!creating && <Button onClick={() => setParams({ nieuw: '1' })}>＋ Doel</Button>} />
      <SecondaryLinks />
      {creating && <GoalEditor data={data} run={run} parentId={params.get('onder') ?? ''} onDone={() => setParams({})} />}
      <Card>
        <div className="form-grid">
          <Field label="Zoeken">
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Titel, omschrijving of meting" />
          </Field>
          <Field label="Filter op status">
            <select value={status} onChange={(event) => setStatus(event.target.value as GoalStatus | '')}>
              <option value="">Alle</option>
              {GOAL_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Filter op gebied">
            <select value={area} onChange={(event) => setArea(event.target.value)}>
              <option value="">Alle</option>
              {areas.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Sorteren">
            <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
              <option value="gewijzigd">Laatst gewijzigd</option>
              <option value="titel">Titel</option>
              <option value="streefdatum">Streefdatum</option>
              <option value="voortgang">Voortgang</option>
            </select>
          </Field>
        </div>
      </Card>
      {(query || status || area || sort !== 'gewijzigd') && <div className="chip-row"><span role="status">{results.length} van {data.goals.length} doelen</span><Button variant="secondary" onClick={() => { setQuery(''); setStatus(''); setArea(''); setSort('gewijzigd'); }}>Filters wissen</Button></div>}
      {results.length ? (
        <Card>
          <div className="list">
            {results.map((goal) => {
              const info = overview.get(goal.id);
              return (
                <div className="list-item" key={goal.id}>
                  <div>
                    <p className="item-title"><Link to={`/doelen/${goal.id}`}>{goal.title}</Link></p>
                    <p className="item-subtitle">
                      {goal.parentId ? <>Subdoel van {titleOf(data.goals, goal.parentId)} · </> : null}
                      {goal.area || 'Geen gebied'} · {goal.progress}% · {info?.actionsOpen ?? 0} open acties
                    </p>
                  </div>
                  <StatusPill tone={goal.status === 'behaald' ? 'good' : goal.status === 'actief' ? 'neutral' : 'warning'}>{goal.status}</StatusPill>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState title={data.goals.length ? 'Niets gevonden' : 'Nog geen doelen'}>{data.goals.length ? 'Pas je zoekterm of filters aan.' : 'Voeg je eerste doel toe.'}</EmptyState>
        </Card>
      )}
    </div>
  );
}

function GoalDetailPage({ data, run }: { data: Data; run: Run }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [connections, setConnections] = useState<GoalConnection[] | null>(null);
  useEffect(() => {
    let active = true;
    setConnections(null);
    void loadGoalConnections(id).then((items) => active && setConnections(items)).catch(() => active && setConnections([]));
    return () => { active = false; };
  }, [id]);
  const goal = data.goals.find((item) => item.id === id);
  if (!goal) {
    return (
      <Card>
        <EmptyState title={UNAVAILABLE}>Dit doel bestaat niet (meer). <Link to="/doelen">Terug naar doelen</Link></EmptyState>
      </Card>
    );
  }
  const today = todayKey();
  const subgoals = data.goals.filter((item) => item.parentId === goal.id);
  const actions = sortActions(data.actions.filter((action) => action.goalId === goal.id), today);
  const habits = data.habits.filter((habit) => habit.goalId === goal.id);
  const skills = data.skills.filter((skill) => skill.goalIds.includes(goal.id));
  const evaluations = data.evaluations.filter((evaluation) => evaluation.goalIds.includes(goal.id));

  return (
    <div className="stack">
      <PageHeader
        eyebrow={goal.parentId ? `Subdoel van ${titleOf(data.goals, goal.parentId)}` : 'Doel'}
        title={goal.title}
        {...(goal.description ? { description: goal.description } : {})}
        action={<Button variant="secondary" onClick={() => setEditing((value) => !value)}>{editing ? 'Sluiten' : 'Aanpassen'}</Button>}
      />
      {editing && <GoalEditor data={data} run={run} goal={goal} onDone={() => setEditing(false)} />}
      <div className="grid grid-4">
        <Metric label="Status" value={goal.status} note={goal.area || 'Geen gebied'} />
        <Metric label="Voortgang" value={`${goal.progress}%`} note={subgoals.length ? `Subdoelen gemiddeld ${Math.round(subgoals.reduce((s, g) => s + g.progress, 0) / subgoals.length)}%` : 'Zelf bijgehouden'} />
        <Metric label="Streefdatum" value={formatDate(goal.targetDate)} note={goal.measure || 'Geen meting'} />
        <Metric label="Acties" value={`${actions.filter((a) => a.status === 'klaar').length}/${actions.length}`} note="Afgerond" />
      </div>
      <div className="grid grid-2">
        <RelatedList title="Subdoelen" empty="Geen subdoelen." add={<Link className="text-button" to={`/doelen?nieuw=1&onder=${goal.id}`}>＋ Subdoel</Link>}>
          {subgoals.map((item) => <RelatedRow key={item.id} title={<Link to={`/doelen/${item.id}`}>{item.title}</Link>} note={`${item.progress}% · ${item.status}`} />)}
        </RelatedList>
        <RelatedList title="Acties" empty="Geen acties bij dit doel." add={<Link className="text-button" to={`/acties?nieuw=1&doel=${goal.id}`}>＋ Actie</Link>}>
          {actions.map((item) => <RelatedRow key={item.id} title={item.title} note={`${item.status} · ${formatDate(item.dueDate)}`} />)}
        </RelatedList>
        <RelatedList title="Gewoontes" empty="Geen gewoontes bij dit doel.">
          {habits.map((item) => <RelatedRow key={item.id} title={item.title} note={`${habitWeek(item, data.checks, today).done}/${item.weeklyTarget} deze week`} />)}
        </RelatedList>
        <RelatedList title="Vaardigheden" empty="Geen vaardigheden bij dit doel.">
          {skills.map((item) => <RelatedRow key={item.id} title={item.title} note={`Niveau ${item.level}/10, doel ${item.targetLevel}`} />)}
        </RelatedList>
        <RelatedList title="Uit Kennis" empty="Geen bronnen of inzichten bij dit doel.">
          {[
            ...data.sources.filter((item) => item.goalIds.includes(goal.id)).map((item) => <RelatedRow key={item.id} title={<a href={`/kennis/bibliotheek/${item.id}`}>{item.title}</a>} note="Bron" />),
            ...data.insights.filter((item) => item.goalIds.includes(goal.id)).map((item) => <RelatedRow key={item.id} title={<a href="/kennis/inzichten">{item.title}</a>} note="Inzicht" />)
          ]}
        </RelatedList>
        <RelatedList title="Uit Financiën en Voeding" empty={connections === null ? 'Laden…' : 'Geen spaarpotten of voedingsplannen bij dit doel.'}>
          {(connections ?? []).map((item) => <RelatedRow key={`${item.module}:${item.id}`} title={<a href={item.href}>{item.title}</a>} note={item.note} />)}
        </RelatedList>
        <RelatedList title="Evaluaties" empty="Geen evaluaties bij dit doel.">
          {evaluations.map((item) => <RelatedRow key={item.id} title={`${item.period} vanaf ${formatDate(item.periodStart)}`} note={item.score ? `Score ${item.score}/10` : 'Geen score'} />)}
        </RelatedList>
      </div>
      <Card>
        {subgoals.length ? (
          <p className="item-subtitle">Dit doel heeft subdoelen. Verplaats of verwijder die eerst voordat je dit doel verwijdert.</p>
        ) : (
          <ConfirmAction
            label={`Doel ${goal.title} verwijderen`}
            confirmMessage="Dit doel verwijderen? Acties, gewoontes en evaluaties blijven bestaan en tonen het doel daarna als 'Niet meer beschikbaar'. Dit kan niet ongedaan worden gemaakt."
            onConfirm={() => void run((db) => db.remove('goals', goal.id)).then((ok) => ok && navigate('/doelen'))}
          >
            Doel verwijderen
          </ConfirmAction>
        )}
      </Card>
    </div>
  );
}

function RelatedList({ title, empty: emptyText, add, children }: { title: string; empty: string; add?: ReactNode; children: ReactNode[] }) {
  return (
    <Card title={title} {...(add ? { action: add } : {})}>
      {children.length ? <div className="list">{children}</div> : <p className="item-subtitle">{emptyText}</p>}
    </Card>
  );
}

function RelatedRow({ title, note }: { title: ReactNode; note: string }) {
  return (
    <div className="list-item">
      <p className="item-title">{title}</p>
      <p className="item-subtitle">{note}</p>
    </div>
  );
}

// ——— Acties ———

function ActionEditor({ data, run, action, repeat, goalId, insightId, onDone }: { data: Data; run: Run; action?: Action; repeat?: Action; goalId?: string; insightId?: string; onDone: () => void }) {
  const [title, setTitle] = useState(action?.title ?? repeat?.title ?? '');
  const [notes, setNotes] = useState(action?.notes ?? repeat?.notes ?? '');
  const [goal, setGoal] = useState(action?.goalId ?? repeat?.goalId ?? goalId ?? '');
  const [skill, setSkill] = useState(action?.skillId ?? repeat?.skillId ?? '');
  const [dueDate, setDueDate] = useState(action?.dueDate ?? '');
  const [insight, setInsight] = useState(action?.insightId ?? repeat?.insightId ?? insightId ?? '');
  const [formError, setFormError] = useState('');
  const concept = useFormConcept(
    'groei.actie',
    action?.id ?? `nieuw:${goalId ?? ''}:${insightId ?? ''}:${repeat?.id ?? ''}`,
    'Actie',
    { title, notes, goal, skill, dueDate, insight },
    { title: action?.title ?? repeat?.title ?? '', notes: action?.notes ?? repeat?.notes ?? '', goal: action?.goalId ?? repeat?.goalId ?? goalId ?? '', skill: action?.skillId ?? repeat?.skillId ?? '', dueDate: action?.dueDate ?? '', insight: action?.insightId ?? repeat?.insightId ?? insightId ?? '' },
    (value) => {
      setTitle(value.title);
      setNotes(value.notes);
      setGoal(value.goal);
      setSkill(value.skill);
      setDueDate(value.dueDate);
      setInsight(value.insight);
    }
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const next: Action = {
        ...(action ?? {}),
        inbox: false,
        id: action?.id ?? newId(),
        title: title.trim(),
        notes: notes.trim(),
        status: action?.status ?? 'open',
        goalId: goal || null,
        skillId: skill || null,
        dueDate: dueDate || null,
        doneAt: action?.doneAt ?? null,
        insightId: insight || null,
        createdAt: action?.createdAt ?? now,
        updatedAt: now
      };
      validateAction(next);
      if (await run((db) => db.put('actions', next))) {
        concept.clear();
        onDone();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'De actie bevat ongeldige gegevens.');
    }
  }

  return (
    <Card title={action ? 'Actie aanpassen' : 'Nieuwe actie'}>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        {repeat && <p className="item-subtitle">Nieuwe actie op basis van een afgeronde actie. Kies zelf een nieuwe streefdatum en sla expliciet op. De oorspronkelijke actie blijft behouden.</p>}
        <Field label="Actie">
          <input value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} required />
        </Field>
        <div className="form-grid">
          <Field label="Doel">
            <select value={goal} onChange={(event) => setGoal(event.target.value)}>
              <option value="">Geen</option>
              {data.goals.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </Field>
          <Field label="Vaardigheid">
            <select value={skill} onChange={(event) => setSkill(event.target.value)}>
              <option value="">Geen</option>
              {data.skills.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </Field>
          <Field label="Streefdatum">
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </Field>
          <Field label="Ontstaan uit inzicht">
            <select value={insight} onChange={(event) => setInsight(event.target.value)}>
              <option value="">Geen</option>
              {insight && !data.insights.some((item) => item.id === insight) && <option value={insight}>{UNAVAILABLE}</option>}
              {data.insights.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Notities">
          {!notes && <button type="button" className="text-button" onClick={() => setNotes(['Hypothese','Meetpunt','Startdatum','Dagelijkse observaties (zie Dagboek)','Resultaat','Reflectie','Persoonlijke conclusie','Vervolgactie'].map(label => label + ' — ').join('\n'))}>Experiment voorbereiden</button>}
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={onDone}>Annuleren</Button>
          <Button type="submit">Actie opslaan</Button>
        </div>
      </form>
    </Card>
  );
}

const inboxDestinations: Partial<Record<InboxCategory, { href: string; label: string }>> = {
  doel: { href: '/groei/doelen?nieuw=1', label: 'Doel toevoegen' },
  boek: { href: '/kennis/bibliotheek?nieuw=1', label: 'Boek toevoegen' },
  leerpunt: { href: '/kennis/inzichten?nieuw=1', label: 'Inzicht toevoegen' },
  recept: { href: '/voeding/recepten/nieuw', label: 'Recept toevoegen' },
  reflectie: { href: '/lichaam/dagboek/schrijven', label: 'Reflectie schrijven' }
};

function ActionsPage({ data, run }: { data: Data; run: Run }) {
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<'open' | 'klaar' | 'alle' | 'inbox'>(() => params.get('filter') === 'inbox' ? 'inbox' : 'open');
  const [query, setQuery] = useState('');
  const today = todayKey();
  const editing = data.actions.find((action) => action.id === params.get('bewerk'));
  const repeat = !editing ? data.actions.find((action) => action.id === params.get('herhaal') && action.status === 'klaar') : undefined;
  const needle = query.trim().toLocaleLowerCase('nl-NL');
  const list = sortActions(
    data.actions.filter((action) => (filter === 'alle' ? true : filter === 'klaar' ? action.status === 'klaar' : action.status !== 'klaar' && (filter !== 'inbox' || action.inbox))).filter((action) => !needle || `${action.title} ${action.notes}`.toLocaleLowerCase('nl-NL').includes(needle)),
    today
  );

  function setInboxCategory(action: Action, category: string) {
    const { inboxCategory: _previous, ...fields } = action;
    const next = INBOX_CATEGORIES.find(item => item === category);
    return run(db => db.put('actions', { ...fields, ...(next ? { inboxCategory: next } : {}), updatedAt: nowIso() }));
  }

  function setStatus(action: Action, status: ActionStatus) {
    const next = withActionStatus(action, status, today);
    return run((db) => db.put('actions', next));
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Acties" description="Concrete stappen richting je doelen." action={!params.get('nieuw') && !editing && !repeat && <Button onClick={() => setParams({ nieuw: '1' })}>＋ Actie</Button>} />
      {(params.get('nieuw') === '1' || editing || repeat) && <ActionEditor key={editing?.id ?? repeat?.id ?? 'nieuw'} data={data} run={run} {...(editing ? { action: editing } : {})} {...(repeat ? { repeat } : {})} goalId={params.get('doel') ?? ''} insightId={params.get('inzicht') ?? ''} onDone={() => setParams({})} />}
      <Card>
        <div className="form-grid">
          <Field label="Zoeken">
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
          </Field>
          <Field label="Tonen">
            <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
              <option value="open">Open</option>
              <option value="inbox">Inbox</option>
              <option value="klaar">Afgerond</option>
              <option value="alle">Alle</option>
            </select>
          </Field>
        </div>
      </Card>
      {list.length ? (
        <Card>
          <div className="list">
            {list.map((action) => {
              const suggested = action.inbox ? suggestInboxCategory(action.title) : undefined;
              const destination = action.inboxCategory && inboxDestinations[action.inboxCategory];
              return <div className="list-item" key={action.id}>
                <div>
                  <p className="item-title">{action.title}</p>
                  <p className="item-subtitle">
                    <GoalRef goals={data.goals} id={action.goalId} /> · {action.skillId ? titleOf(data.skills, action.skillId) : 'geen vaardigheid'} · {formatDate(action.dueDate)}
                    {isOverdue(action, today) && <> · <strong>te laat</strong></>}
                  </p>
                </div>
                <div className="row">
                  {action.inbox && <>
                    <select aria-label={`Categorie van ${action.title}`} value={action.inboxCategory ?? ''} onChange={event => void setInboxCategory(action, event.target.value)}>
                      <option value="">Zonder categorie</option>
                      {INBOX_CATEGORIES.map(item => <option key={item} value={item}>{item}</option>)}
                    </select>
                    {!action.inboxCategory && suggested && <button type="button" className="text-button" onClick={() => void setInboxCategory(action, suggested)}>Suggestie · {suggested}</button>}
                    {destination && <a className="text-button" href={destination.href}>{destination.label}</a>}
                    <button type="button" className="text-button" onClick={() => void run(db => db.put('actions', { ...action, inbox: false, updatedAt: nowIso() }))}>Verwerkt</button>
                  </>}
                  <select value={action.status} aria-label={`Status van ${action.title}`} onChange={(event) => void setStatus(action, event.target.value as ActionStatus)}>
                    {ACTION_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                  <button type="button" className="text-button" onClick={() => setParams({ bewerk: action.id })}>Aanpassen</button>
                  {action.status === 'klaar' && <button type="button" className="text-button" onClick={() => setParams({ herhaal: action.id })}>Opnieuw plannen</button>}
                  <ConfirmAction label={`Actie ${action.title} verwijderen`} confirmMessage="Deze actie verwijderen? Dit kan niet ongedaan worden gemaakt." onConfirm={() => void run((db) => db.remove('actions', action.id))}>
                    Verwijderen
                  </ConfirmAction>
                </div>
              </div>;
            })}
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState title="Geen acties">Voeg een actie toe, eventueel bij een doel.</EmptyState>
        </Card>
      )}
    </div>
  );
}

// ——— Gewoontes ———

function HabitMonth({ checks, habits, today }: { checks: HabitCheck[]; habits: Habit[]; today: string }) {
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [year, month] = today.split('-').map(Number);
  const date = new Date(year!, month! - 1 + offset, 1, 12);
  const label = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' }).format(date);
  const prefix = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-';
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const names = new Map(habits.map(habit => [habit.id, habit.title]));
  const byDay = new Map<number, string[]>();
  for (const check of checks) {
    if (!check.date.startsWith(prefix)) continue;
    const name = names.get(check.habitId);
    if (!name) continue;
    const day = Number(check.date.slice(-2));
    byDay.set(day, [...(byDay.get(day) ?? []), name]);
  }
  function move(delta: number) {
    setOffset(value => value + delta);
    setSelected(undefined);
  }
  return <div className="stack">
    <div className="chip-row">
      <Button variant="secondary" onClick={() => move(-1)}>Vorige maand</Button>
      <strong aria-live="polite">{label}</strong>
      <Button variant="secondary" disabled={offset >= 0} onClick={() => move(1)}>Volgende maand</Button>
    </div>
    <div className="habit-month-grid">
      {['ma','di','wo','do','vr','za','zo'].map(day => <span key={day}>{day}</span>)}
      {Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const count = byDay.get(day)?.length ?? 0;
        return <button type="button" className="chip" key={day}
          style={index === 0 ? { gridColumnStart: (date.getDay() + 6) % 7 + 1 } : undefined}
          aria-label={day + ' ' + label + ', ' + count + ' afvinkingen'} aria-pressed={selected === day}
          onClick={() => setSelected(day)}>
          <span>{day}</span>{count > 0 && <small>{count}</small>}
        </button>;
      })}
    </div>
    <p>{byDay.size} dagen met een registratie in {label}.</p>
    {selected !== undefined && <div aria-live="polite">
      <strong>{selected} {label}</strong>
      {byDay.has(selected)
        ? <ul>{byDay.get(selected)!.map((name, index) => <li key={index}>{name}</li>)}</ul>
        : <p>Geen afvinkingen geregistreerd.</p>}
    </div>}
  </div>;
}

function HabitsPage({ data, run }: { data: Data; run: Run }) {
  const today = todayKey();
  const [params, setParams] = useSearchParams();
  const selectedHabit = params.get('gewoonte');
  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState<'dagelijks' | 'wekelijks'>('dagelijks');
  const [weeklyTarget, setWeeklyTarget] = useState('3');
  const [goalId, setGoalId] = useState('');
  const [formError, setFormError] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [routine, setRoutine] = useState<'alle' | 'open' | 'gedaan'>('alle');
  const concept = useFormConcept('groei.gewoonte', 'nieuw', 'Gewoonte', { title, frequency, weeklyTarget, goalId }, { title: '', frequency: 'dagelijks' as 'dagelijks' | 'wekelijks', weeklyTarget: '3', goalId: '' }, (value) => {
    setTitle(value.title);
    setFrequency(value.frequency === 'wekelijks' ? 'wekelijks' : 'dagelijks');
    setWeeklyTarget(value.weeklyTarget);
    setGoalId(value.goalId);
  });

  async function add(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const habit: Habit = { id: newId(), title: title.trim(), frequency, weeklyTarget: frequency === 'dagelijks' ? 7 : Number(weeklyTarget), goalId: goalId || null, archived: false, createdAt: now, updatedAt: now };
      validateHabit(habit);
      if (await run((db) => db.put('habits', habit))) {
        setTitle('');
        setFrequency('dagelijks');
        setWeeklyTarget('3');
        setGoalId('');
        concept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'De gewoonte bevat ongeldige gegevens.');
    }
  }

  const list = data.habits.filter((habit) => habit.archived === showArchived && (!selectedHabit || habit.id === selectedHabit) && (showArchived || routine === 'alle' || (habit.frequency === 'dagelijks' && data.checks.some((check) => check.id === checkId(habit.id, today)) === (routine === 'gedaan'))));

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Gewoontes" description="Vink af wat je vandaag deed. Groei is eigenaar van gewoontes (K-A)." />
      {selectedHabit && <Card title="Gewoonte uit SIDEQUEST"><p>{data.habits.find((habit) => habit.id === selectedHabit)?.title ?? "Deze gewoonte is niet meer beschikbaar."}</p><Button variant="secondary" onClick={() => setParams({})}>Alle gewoontes tonen</Button></Card>}
      <Card title="Dagelijkse routine">
        <p className="item-subtitle">Gebruik dezelfde dagelijkse gewoontes bij je ochtendstart en avondafsluiting. Er worden geen aparte tijdstippen of afvinkingen opgeslagen.</p>
        <div className="chip-row">
          <button type="button" className="chip chip-toggle" aria-pressed={routine === 'open' && !showArchived} onClick={() => { setShowArchived(false); setParams({}); setRoutine('open'); }}>Ochtend · nog open</button>
          <button type="button" className="chip chip-toggle" aria-pressed={routine === 'gedaan' && !showArchived} onClick={() => { setShowArchived(false); setParams({}); setRoutine('gedaan'); }}>Avond · gedaan</button>
          <button type="button" className="chip chip-toggle" aria-pressed={routine === 'alle' && !showArchived} onClick={() => { setShowArchived(false); setParams({}); setRoutine('alle'); }}>Alle gewoontes</button>
        </div>
        <p role="status">{list.length} gewoontes in de huidige selectie.</p>
      </Card>
      <details className="habit-month"><summary>Afgevinkte gewoontes per maand</summary>
        <HabitMonth checks={data.checks} habits={data.habits} today={today} />
      </details>
      <Card title="Nieuwe gewoonte">
        <form className="stack" noValidate onSubmit={(event) => void add(event)}>
          <ConceptNotice concept={concept} />
          <div className="form-grid">
            <Field label="Gewoonte">
              <input value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} required />
            </Field>
            <Field label="Hoe vaak">
              <select value={frequency} onChange={(event) => setFrequency(event.target.value as 'dagelijks' | 'wekelijks')}>
                <option value="dagelijks">Dagelijks</option>
                <option value="wekelijks">Aantal keer per week</option>
              </select>
            </Field>
            {frequency === 'wekelijks' && (
              <Field label="Keer per week">
                <input type="number" min={1} max={7} value={weeklyTarget} onChange={(event) => setWeeklyTarget(event.target.value)} />
              </Field>
            )}
            <Field label="Doel">
              <select value={goalId} onChange={(event) => setGoalId(event.target.value)}>
                <option value="">Geen</option>
                {data.goals.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </Field>
          </div>
          {formError && <ErrorBanner message={formError} />}
          <div className="form-actions">
            <Button type="submit">Gewoonte toevoegen</Button>
          </div>
        </form>
      </Card>
      <Card title={showArchived ? 'Gearchiveerd' : 'Actief'} action={<button type="button" className="text-button" onClick={() => setShowArchived((value) => !value)}>{showArchived ? 'Toon actieve' : 'Toon gearchiveerde'}</button>}>
        {list.length ? (
          <div className="list">
            {list.map((habit) => {
              const checked = data.checks.some((check) => check.id === checkId(habit.id, today));
              const week = habitWeek(habit, data.checks, today);
              return (
                <div className="list-item" key={habit.id}>
                  <div>
                    <p className="item-title">{habit.title}</p>
                    <p className="item-subtitle">
                      {week.done}/{week.target} deze week · reeks {habitStreak(habit.id, data.checks, today)} dagen · <GoalRef goals={data.goals} id={habit.goalId} />
                    </p>
                  </div>
                  <div className="row">
                    {!habit.archived && (
                      <Button variant={checked ? 'secondary' : 'primary'} onClick={() => void toggleCheck(run, habit, today, checked)} aria-pressed={checked}>
                        {checked ? '✓ Vandaag gedaan' : 'Vandaag afvinken'}
                      </Button>
                    )}
                    <button type="button" className="text-button" onClick={() => void run((db) => db.put('habits', { ...habit, archived: !habit.archived, updatedAt: nowIso() }))}>
                      {habit.archived ? 'Terugzetten' : 'Archiveren'}
                    </button>
                    <ConfirmAction label={`Gewoonte ${habit.title} verwijderen`} confirmMessage="Deze gewoonte verwijderen? De afvinkingen blijven in je back-up staan maar zijn niet meer zichtbaar. Archiveren bewaart alles." onConfirm={() => void run((db) => db.remove('habits', habit.id))}>
                      Verwijderen
                    </ConfirmAction>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title="Geen gewoontes">{showArchived ? 'Er zijn geen gearchiveerde gewoontes.' : routine !== 'alle' ? 'Geen dagelijkse gewoontes in deze selectie. Kies Alle gewoontes om alles te bekijken.' : 'Voeg hierboven een gewoonte toe.'}</EmptyState>
        )}
      </Card>
    </div>
  );
}

// ——— Vaardigheden ———

function SkillsPage({ data, run }: { data: Data; run: Run }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = data.skills.find((skill) => skill.id === editingId);

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Vaardigheden" description="Wat ontwikkel je, hoe goed ben je nu en waar wil je naartoe?" />
      <SkillEditor key={editing?.id ?? 'nieuw'} data={data} run={run} {...(editing ? { skill: editing } : {})} onDone={() => setEditingId(null)} />
      <Card>
        {data.skills.length ? (
          <div className="list">
            {data.skills.map((skill) => (
              <div className="list-item" key={skill.id}>
                <div>
                  <p className="item-title">{skill.title}</p>
                  <p className="item-subtitle">
                    Niveau {skill.level}/10 → {skill.targetLevel}/10 · {skill.goalIds.length ? skill.goalIds.map((id) => titleOf(data.goals, id)).join(', ') : 'geen doel'}
                  </p>
                </div>
                <div className="row">
                  <progress max={10} value={skill.level} aria-label={`Niveau ${skill.title}`} />
                  <button type="button" className="text-button" onClick={() => setEditingId(skill.id)}>Aanpassen</button>
                  <ConfirmAction label={`Vaardigheid ${skill.title} verwijderen`} confirmMessage="Deze vaardigheid verwijderen? Dit kan niet ongedaan worden gemaakt." onConfirm={() => void run((db) => db.remove('skills', skill.id))}>
                    Verwijderen
                  </ConfirmAction>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Nog geen vaardigheden">Voeg een vaardigheid toe die je wilt ontwikkelen.</EmptyState>
        )}
      </Card>
    </div>
  );
}

function SkillEditor({ data, run, skill, onDone }: { data: Data; run: Run; skill?: Skill; onDone: () => void }) {
  const [title, setTitle] = useState(skill?.title ?? '');
  const [description, setDescription] = useState(skill?.description ?? '');
  const [level, setLevel] = useState(String(skill?.level ?? 1));
  const [targetLevel, setTargetLevel] = useState(String(skill?.targetLevel ?? 5));
  const [goalIds, setGoalIds] = useState<string[]>(skill?.goalIds ?? []);
  const [formError, setFormError] = useState('');
  const concept = useFormConcept(
    'groei.vaardigheid',
    skill?.id ?? 'nieuw',
    'Vaardigheid',
    { title, description, level, targetLevel, goalIds },
    { title: skill?.title ?? '', description: skill?.description ?? '', level: String(skill?.level ?? 1), targetLevel: String(skill?.targetLevel ?? 5), goalIds: skill?.goalIds ?? [] },
    (value) => {
      setTitle(value.title);
      setDescription(value.description);
      setLevel(value.level);
      setTargetLevel(value.targetLevel);
      setGoalIds(value.goalIds);
    }
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const next: Skill = { ...(skill ?? {}), id: skill?.id ?? newId(), title: title.trim(), description: description.trim(), level: Number(level), targetLevel: Number(targetLevel), goalIds, createdAt: skill?.createdAt ?? now, updatedAt: now };
      validateSkill(next);
      if (await run((db) => db.put('skills', next))) {
        setTitle('');
        setDescription('');
        setLevel('1');
        setTargetLevel('5');
        setGoalIds([]);
        concept.clear();
        onDone();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'De vaardigheid bevat ongeldige gegevens.');
    }
  }

  return (
    <Card title={skill ? 'Vaardigheid aanpassen' : 'Nieuwe vaardigheid'}>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        <div className="form-grid">
          <Field label="Vaardigheid">
            <input value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} required />
          </Field>
          <Field label="Huidig niveau (1–10)">
            <input type="number" min={1} max={10} value={level} onChange={(event) => setLevel(event.target.value)} />
          </Field>
          <Field label="Gewenst niveau (1–10)">
            <input type="number" min={1} max={10} value={targetLevel} onChange={(event) => setTargetLevel(event.target.value)} />
          </Field>
        </div>
        <Field label="Omschrijving">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        {data.goals.length > 0 && (
          <fieldset className="plain-fieldset">
            <legend>Hoort bij doelen</legend>
            <div className="chip-row">
              {data.goals.map((goal) => (
                <button key={goal.id} type="button" className="chip chip-toggle" aria-pressed={goalIds.includes(goal.id)} onClick={() => setGoalIds((current) => (current.includes(goal.id) ? current.filter((id) => id !== goal.id) : [...current, goal.id]))}>
                  {goal.title}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          {skill && <Button type="button" variant="secondary" onClick={onDone}>Annuleren</Button>}
          <Button type="submit">Vaardigheid opslaan</Button>
        </div>
      </form>
    </Card>
  );
}

// ——— Evaluaties ———

function EvaluationsPage({ data, run }: { data: Data; run: Run }) {
  const [period, setPeriod] = useState<EvaluationPeriod>('week');
  const [params] = useSearchParams();
  const requestedWeek = params.get('week') ?? '';
  const [periodStart, setPeriodStart] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(requestedWeek) && Number.isFinite(Date.parse(requestedWeek)) && new Date(requestedWeek).toISOString().slice(0, 10) === requestedWeek && requestedWeek <= todayKey() ? requestedWeek : todayKey());
  const [wentWell, setWentWell] = useState('');
  const [toImprove, setToImprove] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [score, setScore] = useState('');
  const [goalIds, setGoalIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const concept = useFormConcept(
    'groei.evaluatie',
    'nieuw',
    'Evaluatie',
    { period, periodStart, wentWell, toImprove, nextSteps, score, goalIds },
    { period: 'week' as EvaluationPeriod, periodStart: todayKey(), wentWell: '', toImprove: '', nextSteps: '', score: '', goalIds: [] as string[] },
    (value) => {
      setPeriod(EVALUATION_PERIODS.includes(value.period) ? value.period : 'week');
      setPeriodStart(value.periodStart);
      setWentWell(value.wentWell);
      setToImprove(value.toImprove);
      setNextSteps(value.nextSteps);
      setScore(value.score);
      setGoalIds(value.goalIds);
    }
  );

  const previousMonday = new Date(todayKey() + 'T12:00:00Z');
  previousMonday.setUTCDate(previousMonday.getUTCDate() - ((previousMonday.getUTCDay() + 6) % 7) - 7);
  const previousWeek = previousMonday.toISOString().slice(0, 10);
  const existingWeek = data.evaluations.some((item) => item.period === 'week' && item.periodStart === previousWeek);
  const previousMonthDate = new Date(todayKey() + 'T12:00:00Z');
  previousMonthDate.setUTCDate(1);
  previousMonthDate.setUTCMonth(previousMonthDate.getUTCMonth() - 1);
  const previousMonth = previousMonthDate.toISOString().slice(0, 10);
  const existingMonth = data.evaluations.some((item) => item.period === 'maand' && item.periodStart === previousMonth);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const evaluation: Evaluation = { id: newId(), period, periodStart, wentWell: wentWell.trim(), toImprove: toImprove.trim(), nextSteps: nextSteps.trim(), score: score ? Number(score) : null, goalIds, createdAt: now, updatedAt: now };
      validateEvaluation(evaluation);
      if (await run((db) => db.put('evaluations', evaluation))) {
        setWentWell('');
        setToImprove('');
        setNextSteps('');
        setScore('');
        setGoalIds([]);
        setPeriod('week');
        setPeriodStart(todayKey());
        concept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'De evaluatie bevat ongeldige gegevens.');
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Evaluaties" description="Kijk terug per week, maand, kwartaal of jaar." />
      {requestedWeek && <p className="item-subtitle">Controleer de begindatum voordat je je weekevaluatie opslaat. Een eerder opgeslagen concept kan je invoer herstellen.</p>}
      <Card title="Week voorbereiden">
        <p className="item-subtitle">Vorige volledige week vanaf {formatDate(previousWeek)}. {existingWeek ? 'Er bestaat al een evaluatie met deze begindatum.' : 'Nog geen evaluatie met deze begindatum.'}</p>
        <div className="chip-row">
          <button type="button" className="chip" onClick={() => { setPeriod('week'); setPeriodStart(previousWeek); }}>Vorige week selecteren</button>
          <a className="chip" href="/sport/weekhistorie">Trainingen bekijken</a>
        </div>
        <p className="item-subtitle">Wat hielp je vooruit? Wat wil je aanpassen? Kies één concrete volgende stap. Je bestaande concepttekst blijft staan; er wordt niets automatisch opgeslagen.</p>
      </Card>
      <Card title="Maand voorbereiden">
        <p className="item-subtitle">Vorige volledige maand vanaf {formatDate(previousMonth)}. {existingMonth ? 'Er bestaat al een evaluatie met deze begindatum.' : 'Nog geen evaluatie met deze begindatum.'}</p>
        <div className="chip-row">
          <button type="button" className="chip" onClick={() => { setPeriod('maand'); setPeriodStart(previousMonth); }}>Vorige maand selecteren</button>
          <a className="chip" href="/groei/doelen">Doelen bekijken</a>
          <a className="chip" href="/financien/cashflow">Cashflow bekijken</a>
        </div>
        <p className="item-subtitle">Welke doelen kwamen dichterbij? Welke gewoontes hielpen? Wat krijgt volgende maand prioriteit? Je concepttekst blijft behouden.</p>
      </Card>
      <Card title="Nieuwe evaluatie">
        <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <ConceptNotice concept={concept} />
          <div className="form-grid">
            <Field label="Periode">
              <select aria-label="Periode" value={period} onChange={(event) => setPeriod(event.target.value as EvaluationPeriod)}>
                {EVALUATION_PERIODS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Field label="Begint op">
              <input type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} />
            </Field>
            <Field label="Score (1–10)">
              <input type="number" min={1} max={10} value={score} onChange={(event) => setScore(event.target.value)} />
            </Field>
          </div>
          <Field label="Wat ging goed?">
            <textarea value={wentWell} onChange={(event) => setWentWell(event.target.value)} />
          </Field>
          <Field label="Wat kan beter?">
            <textarea value={toImprove} onChange={(event) => setToImprove(event.target.value)} />
          </Field>
          <Field label="Volgende stappen">
            <textarea value={nextSteps} onChange={(event) => setNextSteps(event.target.value)} />
          </Field>
          {data.goals.length > 0 && (
            <fieldset className="plain-fieldset">
              <legend>Over doelen</legend>
              <div className="chip-row">
                {data.goals.map((goal) => (
                  <button key={goal.id} type="button" className="chip chip-toggle" aria-pressed={goalIds.includes(goal.id)} onClick={() => setGoalIds((current) => (current.includes(goal.id) ? current.filter((id) => id !== goal.id) : [...current, goal.id]))}>
                    {goal.title}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {formError && <ErrorBanner message={formError} />}
          <div className="form-actions">
            <Button type="submit">Evaluatie opslaan</Button>
          </div>
        </form>
      </Card>
      {data.evaluations.length ? (
        data.evaluations.map((evaluation) => (
          <Card key={evaluation.id} title={`${evaluation.period} vanaf ${formatDate(evaluation.periodStart)}`} action={evaluation.score ? <StatusPill>{evaluation.score}/10</StatusPill> : undefined}>
            {evaluation.wentWell && <p><strong>Ging goed:</strong> {evaluation.wentWell}</p>}
            {evaluation.toImprove && <p><strong>Kan beter:</strong> {evaluation.toImprove}</p>}
            {evaluation.nextSteps && <p><strong>Volgende stappen:</strong> {evaluation.nextSteps}</p>}
            {evaluation.goalIds.length > 0 && <p className="item-subtitle">Doelen: {evaluation.goalIds.map((id) => titleOf(data.goals, id)).join(', ')}</p>}
            <ConfirmAction label="Evaluatie verwijderen" confirmMessage="Deze evaluatie verwijderen? Dit kan niet ongedaan worden gemaakt." onConfirm={() => void run((db) => db.remove('evaluations', evaluation.id))}>
              Verwijderen
            </ConfirmAction>
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState title="Nog geen evaluaties">Je eerste evaluatie verschijnt hier.</EmptyState>
        </Card>
      )}
    </div>
  );
}

// ——— Groeisysteem en 10/10 ———

function SystemPage({ data, run }: { data: Data; run: Run }) {
  const [meaning, setMeaning] = useState(data.settings?.meaning35 ?? '');
  const [month, setMonth] = useState(todayKey().slice(0, 7));
  const existing = data.tenTen.find((item) => item.id === month);
  const [incomeByMonth, setIncomeByMonth] = useState<Record<string, number> | null>(null);
  const [incomeError, setIncomeError] = useState('');
  const [others, setOthers] = useState('');
  const [development, setDevelopment] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState('');

  const monthsKey = [...new Set([month, ...data.tenTen.map((item) => item.id)])].sort().join(',');
  useEffect(() => {
    let active = true;
    setIncomeError('');
    setIncomeByMonth(null);
    void loadIncomeByMonth(monthsKey.split(','))
      .then((result) => active && setIncomeByMonth(result))
      .catch(() => { if (active) { setIncomeByMonth(null); setIncomeError('Het inkomen uit Financiën kon niet worden gelezen.'); } });
    return () => { active = false; };
  }, [monthsKey, data.tenTen]);
  const income = tenTenIncome(existing?.incomeCents ?? 0, incomeByMonth?.[month] ?? 0);

  useEffect(() => {
    setOthers(existing ? (existing.othersCents / 100).toFixed(2).replace('.', ',') : '');
    setDevelopment(existing ? (existing.developmentCents / 100).toFixed(2).replace('.', ',') : '');
    setNote(existing?.note ?? '');
  }, [existing, month]);

  async function saveMeaning(event: FormEvent) {
    event.preventDefault();
    setSaved('');
    const settings: GrowthSettings = { ...data.settings, id: 'ugs', meaning35: meaning, updatedAt: nowIso() };
    validateSettings(settings);
    if (await run((db) => db.put('settings', settings))) setSaved('Betekenis opgeslagen.');
  }

  async function saveMonth(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      if (incomeError) throw new Error(incomeError);
      if (incomeByMonth === null) throw new Error('Het inkomen uit Financiën wordt nog geladen.');
      const record: TenTenMonth = { id: month, incomeCents: income.cents, othersCents: parseEuros(others), developmentCents: parseEuros(development), note: note.trim(), updatedAt: nowIso() };
      validateTenTen(record);
      await run((db) => db.put('tenTen', record));
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldige bedragen.');
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Groeisysteem" description="The Ultimate Growth System en de 10/10-regel." />
      <Card title="The Ultimate Growth System">
        <p className="metric-value">{GROWTH_SYSTEM_LABEL}</p>
        <h3>De vijf stappen</h3>
        <ol>
          {FIVE_STEPS.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <form className="stack" onSubmit={(event) => void saveMeaning(event)}>
          <Field label="Betekenis van 35" hint="Je eigen omschrijving. Er staat bewust geen uitleg vooraf ingevuld.">
            <textarea value={meaning} onChange={(event) => setMeaning(event.target.value)} />
          </Field>
          {saved && <p role="status" className="item-subtitle">{saved}</p>}
          <div className="form-actions">
            <Button type="submit">Betekenis opslaan</Button>
          </div>
        </form>
      </Card>
      <Card title="10/10-regel">
        <p className="item-subtitle">Gebruik het persoonlijke deel (25%) van je verdeelbare netto-inkomen als basis voor je 10/10-evaluatie. In Financiën beheer je de geplande verdeling over je potjes.</p>
        <form className="stack" noValidate onSubmit={(event) => void saveMonth(event)}>
          <div className="form-grid">
            <Field label="Maand">
              <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
            </Field>
            <div>
              <p className="item-title">Persoonlijk netto-inkomen uit Financiën</p>
              <p className="item-subtitle" role="status">
                {incomeError ? 'Inkomen niet beschikbaar.' : incomeByMonth === null
                  ? 'Laden…'
                  : income.source === 'financien'
                    ? formatEuros(income.cents)
                    : income.source === 'handmatig'
                      ? `Geen inkomsten in Financiën; eerder zelf ingevuld: ${formatEuros(income.cents)}`
                      : 'Geen geclassificeerd netto-inkomen in Financiën voor deze maand.'}
              </p>
              <a className="text-button" href={`/financien/transacties?nieuw=1&soort=inkomen&maand=${encodeURIComponent(month)}`}>Inkomsten boeken in Financiën</a>
            </div>
            <Field label="Anderen helpen (€)">
              <input inputMode="decimal" value={others} onChange={(event) => setOthers(event.target.value)} />
            </Field>
            <Field label="Ontwikkeling (€)">
              <input inputMode="decimal" value={development} onChange={(event) => setDevelopment(event.target.value)} />
            </Field>
          </div>
          <Field label="Notitie">
            <input value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          {incomeError && <ErrorBanner message={incomeError} />}
          {formError && <ErrorBanner message={formError} />}
          <div className="form-actions">
            <Button type="submit" disabled={incomeByMonth === null || !!incomeError}>Maand opslaan</Button>
          </div>
        </form>
        {data.tenTen.length > 0 && (
          <table className="data-table">
            <caption className="sr-only">10/10 per maand</caption>
            <thead>
              <tr>
                <th scope="col">Maand</th>
                <th scope="col">Inkomen</th>
                <th scope="col">Anderen</th>
                <th scope="col">Ontwikkeling</th>
              </tr>
            </thead>
            <tbody>
              {data.tenTen.map((item) => {
                const rowIncome = tenTenIncome(item.incomeCents, incomeByMonth?.[item.id] ?? 0);
                const result = tenTenResult({ ...item, incomeCents: rowIncome.cents });
                return (
                  <tr key={item.id}>
                    <th scope="row"><button type="button" className="text-button" onClick={() => setMonth(item.id)}>{item.id}</button></th>
                    <td>{formatEuros(rowIncome.cents)}{rowIncome.source === 'handmatig' ? ' (zelf ingevuld)' : ''}</td>
                    <td>{formatEuros(item.othersCents)} {result.othersPct !== null && <StatusPill tone={result.othersReached ? 'good' : 'warning'}>{result.othersPct.toLocaleString('nl-NL')}%</StatusPill>}</td>
                    <td>{formatEuros(item.developmentCents)} {result.developmentPct !== null && <StatusPill tone={result.developmentReached ? 'good' : 'warning'}>{result.developmentPct.toLocaleString('nl-NL')}%</StatusPill>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

/** Afgeleide weergave: doelen blijven de enige bron, zonder nieuwe opslag. */
function VisionPage({ goals, actions }: { goals: Goal[]; actions: Action[] }) {
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const active = goals.filter((goal) => goal.status === 'actief');
  const areas = [...new Set(active.map((goal) => goal.area.trim()))].sort((a, b) => a.localeCompare(b, 'nl-NL'));
  const overview = new Map(goalOverview(goals, actions).map((item) => [item.goal.id, item]));
  return (
    <div className="stack">
      <PageHeader eyebrow="Groei" title="Vision Board" description="Je actieve doelen per levensgebied. Pas je visie aan via je bestaande doelen." action={<Link className="button button-primary" to="/doelen?nieuw=1">＋ Doel</Link>} />
      <Link className="chip" to="/doelen">Alle doelen bekijken</Link>
      {active.length > 0 && <Card title="Je visie in één oogopslag"><div className="grid grid-2"><div><p className="item-title">{active.length} actieve doelen</p><p className="item-subtitle">{areas.length} levensgebieden</p></div><div><p className="item-title">{active.reduce((total, goal) => total + (overview.get(goal.id)?.actionsOpen ?? 0), 0)} open acties bij doelen</p><p className="item-subtitle">Bekijk per doel wat je volgende stap is.</p></div></div></Card>}
      {areas.length > 1 && <div className="chip-row" role="group" aria-label="Levensgebieden"><Button variant="secondary" aria-pressed={selectedArea === null} onClick={() => setSelectedArea(null)}>Alle gebieden</Button>{areas.map((area) => <Button key={area} variant="secondary" aria-pressed={selectedArea === area} onClick={() => setSelectedArea(area)}>{area || 'Zonder levensgebied'}</Button>)}</div>}
      {!active.length && <EmptyState title="Nog geen actieve doelen">Voeg een doel toe om je persoonlijke overzicht op te bouwen.</EmptyState>}
      {areas.filter((area) => selectedArea === null || !areas.includes(selectedArea) || area === selectedArea).map((area) => (
        <section className="stack" key={area}>
          <h2>{area || 'Zonder levensgebied'}</h2>
          <div className="grid grid-2">
            {filterGoals(active.filter((goal) => goal.area.trim() === area), { sort: 'streefdatum' }).map((goal) => (
              <Card key={goal.id} title={goal.title}>
                {goal.image && <img loading="lazy" src={goal.image} alt="" style={{width:'100%',maxHeight:220,objectFit:'cover',borderRadius:12}} />}
                {goal.parentId && <Link to={'/doelen/'+encodeURIComponent(goal.parentId)}>{goals.find(g=>g.id===goal.parentId)?.title}</Link>}
                {goal.description && <details><summary>Waarom dit doel?</summary><p style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{goal.description}</p></details>}
                {goal.parentId && <p className="item-subtitle">Subdoel van <GoalRef goals={goals} id={goal.parentId} /></p>}
                <p className="item-subtitle">Streefdatum: {formatDate(goal.targetDate)}</p>
                <progress max={100} value={goal.progress} aria-label={`Voortgang ${goal.title}`} />
                <p className="item-subtitle">{goal.progress}% · {overview.get(goal.id)?.actionsOpen ?? 0} open acties</p>
                <Link className="chip" to={`/doelen/${goal.id}`}>Doel bekijken</Link>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

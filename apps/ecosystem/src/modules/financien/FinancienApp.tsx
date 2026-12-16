import { allocationPotKey, historicalIncomeReport, isUnclassifiedIncome, rulesForDate, validateRuleVersion, type IncomeRuleVersion } from './incomeAllocation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BrowserRouter, Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { newId } from '@ecosystem/core';
import { openLocalDatabase, runStorageAction as performStorageAction, type LocalDatabase } from '@ecosystem/storage';
import { AppFrame, BarChart, Button, Card, ConfirmAction, EmptyState, ErrorBanner, Field, LineChart, LoadingState, PageHeader, StatusPill, type ModuleLink } from '@ecosystem/ui';
import {
  FREQUENCIES,
  INCOME_TYPES,
  INCOME_ALLOCATION_KINDS,
  MANUAL_SECTIONS,
  NOTE_KINDS,
  ON_TRACK,
  PLAN_STATUSES,
  RISK_PROFILES,
  allocationTotal,
  budgetReport,
  byCategory,
  centsToInput,
  filterTransactions,
  formatEuros,
  inMonth,
  latestEvaluation,
  monthOf,
  parseEuros,
  plannedYearlyContribution,
  possibleDuplicates,
  potProgress,
  projectScenario,
  scenarioOutcome,
  totals,
  transactionsCsv,
  validateBudget,
  validateBudgetScenario,
  validateCategory,
  validateIncomeSource,
  validateInvestmentPlan,
  validateInvestmentScenario,
  validateManualSection,
  validatePlanNote,
  validatePot,
  validateTransaction,
  yearReport,
  yearsToHorizon,
  type AllocationItem,
  type Budget,
  type BudgetScenario,
  type Category,
  type Direction,
  type Frequency,
  type IncomeSource,
  type IncomeAllocationKind,
  type IncomeType,
  type InvestmentPlan,
  type InvestmentScenario,
  type ManualSection,
  type ManualSectionId,
  type NoteKind,
  type OnTrack,
  type PlanNote,
  type PlanStatus,
  type Pot,
  type RiskProfile,
  type Transaction,
  type TransactionKind,
  type TransactionSort
} from './domain';
import { databaseConfig } from './storage';
import { GoalLinks } from '../GoalLinks';
import { ConceptNotice, useFormConcept } from '../../formConcept';

const navigation = [
  { to: '/', label: 'Overzicht', icon: '⌂' },
  { to: '/transacties', label: 'Transacties', icon: '⇅' },
  { to: '/budgetten', label: 'Budgetten', icon: '◫' },
  { to: '/spaarpotten', label: 'Spaarpotten', icon: '◎' },
  { to: '/beleggingsplan', label: 'Plan', icon: '↗' }
];

/** Rapportage, Money Manual en Categorieën staan niet in de hoofdnavigatie (ontwerp § 6) maar blijven bereikbaar vanuit het Overzicht. */
function SecondaryLinks() {
  return (
    <div className="chip-row">
      <Link className="chip" to="/cashflow">↗ Cashflow</Link>
      <Link className="chip" to="/rapportage">▤ Rapportage</Link>
      <Link className="chip" to="/money-manual">✎ Money Manual</Link>
      <Link className="chip" to="/instellingen">⚙ Instellingen</Link>
    </div>
  );
}

const UNAVAILABLE = 'Niet meer beschikbaar';
const SECTION_LABEL: Record<ManualSectionId, string> = {
  uitgangspunten: 'Uitgangspunten',
  strategie: 'Financiële strategie',
  spaarstrategie: 'Spaarstrategie',
  notities: 'Financiële kennis en notities'
};
const FREQ_LABEL: Record<Frequency, string> = { maand: 'per maand', kwartaal: 'per kwartaal', jaar: 'per jaar' };

interface Data {
  incomeRules: IncomeRuleVersion[];
  transactions: Transaction[];
  categories: Category[];
  sources: IncomeSource[];
  budgets: Budget[];
  pots: Pot[];
  manual: ManualSection[];
  budgetScenarios: BudgetScenario[];
  plans: InvestmentPlan[];
  scenarios: InvestmentScenario[];
  notes: PlanNote[];
}

const empty: Data = { incomeRules: [], transactions: [], categories: [], sources: [], budgets: [], pots: [], manual: [], budgetScenarios: [], plans: [], scenarios: [], notes: [] };

type Run = (action: (db: LocalDatabase) => Promise<void>) => Promise<boolean>;

function todayKey(): string {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function nowIso(): string {
  return new Date().toISOString();
}

function formatDate(date: string | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
}

function formatMonth(month: string): string {
  return new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' }).format(new Date(`${month}-15T12:00:00`));
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 15));
  return d.toISOString().slice(0, 7);
}

export default function FinancienApp({ links }: { links: ModuleLink[] }) {
  return (
    <BrowserRouter basename="/financien">
      <FinancienRoutes links={links} />
    </BrowserRouter>
  );
}

function FinancienRoutes({ links }: { links: ModuleLink[] }) {
  const [database, setDatabase] = useState<LocalDatabase | null>(null);
  const [data, setData] = useState<Data>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh(db: LocalDatabase) {
    const [transactions, categories, sources, budgets, pots, manual, budgetScenarios, plans, scenarios, notes, incomeRules] = await Promise.all([
      db.list<Transaction>('transactions'),
      db.list<Category>('categories'),
      db.list<IncomeSource>('incomeSources'),
      db.list<Budget>('budgets'),
      db.list<Pot>('pots'),
      db.list<ManualSection>('manual'),
      db.list<BudgetScenario>('budgetScenarios'),
      db.list<InvestmentPlan>('investmentPlans'),
      db.list<InvestmentScenario>('investmentScenarios'),
      db.list<PlanNote>('planNotes'),
      db.list<IncomeRuleVersion & { id: string }>('incomeRules')
    ]);
    const byName = <T extends { name: string }>(list: T[]) => list.sort((a, b) => a.name.localeCompare(b.name, 'nl-NL'));
    setData({
      incomeRules,
      transactions,
      categories: byName(categories),
      sources: byName(sources),
      budgets,
      pots: byName(pots),
      manual,
      budgetScenarios: byName(budgetScenarios),
      plans: byName(plans),
      scenarios: byName(scenarios),
      notes: notes.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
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

  const run: Run = async (action) => {
    if (!database) {
      setError('Lokale opslag is niet beschikbaar.');
      return false;
    }
    return performStorageAction(() => action(database), () => refresh(database), setError, 'De wijziging kon niet worden opgeslagen.');
  };

  return (
    <AppFrame appName="Financiën" appMark="€" navigation={navigation} moduleLinks={links}>
      {loading ? (
        <LoadingState />
      ) : (
        <>
          {error && <ErrorBanner message={error} />}
          <Routes>
            <Route path="/" element={<OverviewPage data={data} />} />
            <Route path="/transacties" element={<TransactionsPage data={data} run={run} />} />
            <Route path="/budgetten" element={<BudgetsPage data={data} run={run} />} />
            <Route path="/spaarpotten" element={<PotsPage data={data} run={run} database={database} />} />
            <Route path="/cashflow" element={<CashflowPage data={data} />} />
            <Route path="/rapportage" element={<ReportPage data={data} />} />
            <Route path="/money-manual" element={<ManualPage data={data} run={run} />} />
            <Route path="/beleggingsplan" element={<PlansPage data={data} run={run} />} />
            <Route path="/beleggingsplan/:id" element={<PlanDetailPage data={data} run={run} />} />
            <Route path="/instellingen" element={<SettingsPage data={data} run={run} />} />
            <Route path="*" element={<OverviewPage data={data} />} />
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

function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
      <Button variant="secondary" type="button" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Vorige maand">‹</Button>
      <Field label="Maand">
        <input type="month" value={month} onChange={(event) => event.target.value && onChange(event.target.value)} />
      </Field>
      <Button variant="secondary" type="button" onClick={() => onChange(shiftMonth(month, 1))} aria-label="Volgende maand">›</Button>
    </div>
  );
}

// ——— Overzicht ———

function OverviewPage({ data }: { data: Data }) {
  const today = todayKey();
  const month = monthOf(today);
  const monthly = inMonth(data.transactions, month);
  const t = totals(monthly);
  const allocation = historicalIncomeReport(monthly, data.incomeRules);
  const expected = historicalIncomeReport(monthly, data.incomeRules, 'planned');
  const unclassified = monthly.filter(isUnclassifiedIncome).length;
  const report = budgetReport(data.transactions, data.budgets, data.categories, month);
  const over = report.filter((row) => row.spentCents > row.budgetCents);
  const pots = data.pots.filter((pot) => !pot.archived);
  const activePlans = data.plans.filter((plan) => plan.status === 'actief');

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Financiën"
        title="Jouw geld, jouw strategie"
        description="Persoonlijke inkomsten, uitgaven, budgetten, spaarpotten, het Money Manual en je Investment Plan. Huishoudfinanciën en vermogensbeheer staan in Samen Thuis."
        action={<Link className="button button-primary" to="/transacties?nieuw=1">＋ Transactie</Link>}
      />
      <SecondaryLinks />
      <Card title="Automatische inkomensverdeling" action={<Link className="text-button" to="/instellingen">Verdeelsleutel</Link>}>
        <p>Geplande bijdragen op basis van geregistreerd netto-inkomen. Stortingen houd je bij in je spaarpotten.</p>
        <IncomeAllocationRows report={allocation} />
        {unclassified > 0 && <Link className="text-button" to={`/transacties?maand=${month}&verdeling=controleren`}>
          {unclassified} {unclassified === 1 ? 'bijschrijving controleren' : 'bijschrijvingen controleren'}
        </Link>}
        {expected.incomeCents > 0 && <details>
          <summary>Verwacht inkomen deze maand · {formatEuros(expected.incomeCents)}</summary>
          <IncomeAllocationRows report={expected} />
        </details>}
      </Card>
      <div className="grid grid-4">
        <Metric label="Inkomsten deze maand" value={formatEuros(t.inCents)} note={formatMonth(month)} />
        <Metric label="Uitgaven deze maand" value={formatEuros(t.outCents)} note={`${monthly.filter((x) => x.kind === 'planned').length} gepland, telt niet mee`} />
        <Metric label="Saldo" value={formatEuros(t.balanceCents)} note={t.balanceCents >= 0 ? 'Je houdt over' : 'Je komt tekort'} />
        <Metric label="Budgetten" value={`${report.length - over.length}/${report.length}`} note={over.length ? `${over.length} overschreden` : 'Binnen budget'} />
      </div>
      <div className="grid grid-2">
        <Card title="Spaarpotten" action={<Link className="text-button" to="/spaarpotten">Alle spaarpotten</Link>}>
          {pots.length ? (
            <div className="list">
              {pots.map((pot) => {
                const progress = potProgress(pot, data.transactions);
                return (
                  <div className="list-item" key={pot.id}>
                    <div>
                      <p className="item-title">{pot.name}</p>
                      <p className="item-subtitle">{formatEuros(progress.balanceCents)} van {formatEuros(pot.targetCents)}</p>
                    </div>
                    <progress max={100} value={progress.pct} aria-label={`Voortgang ${pot.name}`} />
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="Nog geen spaarpotten">Maak een spaarpot voor een buffer of een doel.</EmptyState>
          )}
        </Card>
        <Card title="Investment Plan" action={<Link className="text-button" to="/beleggingsplan">Naar het plan</Link>}>
          {activePlans.length ? (
            <div className="list">
              {activePlans.map((plan) => {
                const evaluation = latestEvaluation(data.notes, plan.id);
                return (
                  <div className="list-item" key={plan.id}>
                    <div>
                      <p className="item-title"><Link to={`/beleggingsplan/${plan.id}`}>{plan.name}</Link></p>
                      <p className="item-subtitle">Inleg {formatEuros(plan.contributionCents)} {FREQ_LABEL[plan.frequency]} · horizon {plan.horizonYear}</p>
                    </div>
                    <StatusPill tone={evaluation?.onTrack === 'achter' ? 'warning' : evaluation ? 'good' : 'neutral'}>{evaluation?.onTrack ?? 'nog niet geëvalueerd'}</StatusPill>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="Geen actief plan">Leg je beleggingsstrategie vast als plan. Er worden geen voorbeeldgegevens getoond.</EmptyState>
          )}
        </Card>
      </div>
      {over.length > 0 && (
        <Card title="Budget overschreden">
          <div className="list">
            {over.map((row) => (
              <div className="list-item" key={row.categoryId}>
                <p className="item-title">{row.name}</p>
                <StatusPill tone="warning">{formatEuros(row.spentCents)} / {formatEuros(row.budgetCents)}</StatusPill>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function IncomeAllocationRows({ report }: { report: ReturnType<typeof historicalIncomeReport> }) {
  return (
    <div className="list">
      <div className="list-item"><span>Gezamenlijk (75%)</span><strong>{formatEuros(report.jointCents)}</strong></div>
      <div className="list-item"><span>Persoonlijk (25%)</span><strong>{formatEuros(report.personalCents)}</strong></div>
      {report.pots.map(pot => <div className="list-item" key={allocationPotKey(pot)}><span>{pot.name}</span><strong>{formatEuros(pot.cents)}</strong></div>)}
    </div>
  );
}

const INCOME_ALLOCATION_LABELS: Record<IncomeAllocationKind, string> = {
  netto: 'Netto-inkomen verdelen',
  overboeking: 'Interne overboeking',
  terugbetaling: 'Terugbetaling',
  declaratie: 'Declaratie',
  uitzondering: 'Andere uitzondering'
};

// ——— Transacties ———

function TransactionEditor({ data, run, transaction, onDone }: { data: Data; run: Run; transaction?: Transaction; onDone: () => void }) {
  const [params] = useSearchParams();
  const requestedMonth = params.get('maand');
  const currentDate = todayKey();
  const initialDate = requestedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) && monthOf(currentDate) !== requestedMonth
    ? `${requestedMonth}-01`
    : currentDate;
  const initialDirection = params.get('soort') === 'inkomen' ? 'in' : 'out';
  const [date, setDate] = useState(transaction?.date ?? initialDate);
  const [amount, setAmount] = useState(transaction ? centsToInput(transaction.amountCents) : '');
  const [direction, setDirection] = useState<Direction>(transaction?.direction ?? initialDirection);
  const [kind, setKind] = useState<TransactionKind>(transaction?.kind ?? 'actual');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '');
  const [counterparty, setCounterparty] = useState(transaction?.counterparty ?? '');
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [sourceId, setSourceId] = useState(transaction?.sourceId ?? '');
  const [potId, setPotId] = useState(transaction?.potId ?? '');
  const [allocationKind, setAllocationKind] = useState<IncomeAllocationKind | ''>(transaction?.incomeAllocationKind ?? '');
  const [formError, setFormError] = useState('');
  const categories = data.categories.filter((c) => c.direction === direction && (!c.archived || c.id === categoryId));
  const concept = useFormConcept(
    'financien.transactie',
    transaction?.id ?? 'nieuw',
    'Transactie',
    { date, amount, direction, kind, categoryId, counterparty, description, sourceId, potId, allocationKind },
    {
      date: transaction?.date ?? initialDate,
      amount: transaction ? centsToInput(transaction.amountCents) : '',
      direction: transaction?.direction ?? initialDirection,
      kind: transaction?.kind ?? ('actual' as TransactionKind),
      categoryId: transaction?.categoryId ?? '',
      counterparty: transaction?.counterparty ?? '',
      description: transaction?.description ?? '',
      sourceId: transaction?.sourceId ?? '',
      potId: transaction?.potId ?? '',
      allocationKind: transaction?.incomeAllocationKind ?? ''
    },
    (value) => {
      setDate(value.date);
      setAmount(value.amount);
      setDirection(value.direction);
      setKind(value.kind);
      setCategoryId(value.categoryId);
      setCounterparty(value.counterparty);
      setDescription(value.description);
      setSourceId(value.sourceId);
      setPotId(value.potId);
      setAllocationKind(INCOME_ALLOCATION_KINDS.find(kind => kind === value.allocationKind) ?? '');
    }
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const chosen = data.categories.find((c) => c.id === categoryId);
      const next: Transaction = {
        ...(transaction ?? {}),
        id: transaction?.id ?? newId(),
        date,
        amountCents: parseEuros(amount),
        direction,
        kind,
        categoryId: chosen ? chosen.id : null,
        // De naam blijft bij een bestaande boeking staan als de categorie ongewijzigd is (historie, ADR 0027 § 2).
        category: chosen ? (transaction && transaction.categoryId === chosen.id ? transaction.category : chosen.name) : '',
        counterparty: counterparty.trim(),
        description: description.trim(),
        sourceId: direction === 'in' && sourceId ? sourceId : null,
        potId: potId || null,
        incomeAllocationKind: direction === 'in' && !potId && allocationKind ? allocationKind : null,
        createdAt: transaction?.createdAt ?? now,
        updatedAt: now
      };
      validateTransaction(next);
      if (await run((db) => db.put('transactions', next))) {
        concept.clear();
        onDone();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'De transactie bevat ongeldige gegevens.');
    }
  }

  return (
    <Card title={transaction ? 'Transactie aanpassen' : 'Nieuwe transactie'}>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        <div className="form-grid">
          <Field label="Soort">
            <select value={direction} onChange={(event) => { setDirection(event.target.value as Direction); setCategoryId(''); }}>
              <option value="out">Uitgave</option>
              <option value="in">Inkomst</option>
            </select>
          </Field>
          <Field label="Bedrag (€)">
            <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
          </Field>
          <Field label="Datum">
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="Gepland of werkelijk">
            <select value={kind} onChange={(event) => setKind(event.target.value as TransactionKind)}>
              <option value="actual">Werkelijk</option>
              <option value="planned">Gepland (telt niet mee)</option>
            </select>
          </Field>
          <Field label="Categorie">
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Geen</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          {direction === 'in' && (
            <Field label="Inkomstenbron">
              <select value={sourceId} onChange={(event) => {
                const source = event.target.value;
                setSourceId(source);
                if (source && !potId && !allocationKind && !transaction) setAllocationKind('netto');
              }}>
                <option value="">Geen</option>
                {data.sources.filter((s) => !s.archived || s.id === sourceId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          )}
          {direction === 'in' && !potId && <Field label="Inkomensverdeling">
            <select value={allocationKind} onChange={(event) => setAllocationKind(event.target.value as IncomeAllocationKind | '')}>
              <option value="">Later classificeren</option>
              {INCOME_ALLOCATION_KINDS.map(value => <option key={value} value={value}>{INCOME_ALLOCATION_LABELS[value]}</option>)}
            </select>
          </Field>}
          <Field label="Spaarpot" hint="Uitgave = storting in de pot, inkomst = opname">
            <select value={potId} onChange={(event) => setPotId(event.target.value)}>
              <option value="">Geen</option>
              {data.pots.filter((p) => !p.archived || p.id === potId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Tegenpartij">
            <input value={counterparty} maxLength={200} onChange={(event) => setCounterparty(event.target.value)} />
          </Field>
        </div>
        <Field label="Omschrijving">
          <input value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={onDone}>Annuleren</Button>
          <Button type="submit">Transactie opslaan</Button>
        </div>
      </form>
    </Card>
  );
}

function TransactionsPage({ data, run }: { data: Data; run: Run }) {
  const [params, setParams] = useSearchParams();
  const [month, setMonth] = useState(() => { const requested = params.get('maand'); return requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : monthOf(todayKey()); });
  const [allMonths, setAllMonths] = useState(false);
  const [direction, setDirection] = useState<Direction | ''>('');
  const [kind, setKind] = useState<TransactionKind | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<TransactionSort>('datum');
  const editing = data.transactions.find((t) => t.id === params.get('bewerk'));
  const review = params.get('verdeling') === 'controleren';
  const list = filterTransactions(review ? data.transactions.filter(isUnclassifiedIncome) : data.transactions, { ...(allMonths ? {} : { month }), direction, kind, categoryId, query, sort });
  const duplicates = new Set(possibleDuplicates(data.transactions).flat());
  const t = totals(list);

  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Transacties" description="Inkomsten en uitgaven, werkelijk of gepland." action={!params.get('nieuw') && !editing && <Button onClick={() => setParams({ nieuw: '1' })}>＋ Transactie</Button>} />
      {(params.get('nieuw') === '1' || editing) && <TransactionEditor key={editing?.id ?? 'nieuw'} data={data} run={run} {...(editing ? { transaction: editing } : {})} onDone={() => setParams(review ? { verdeling: 'controleren', maand: month } : {})} />}
      {review && <p>Bijschrijvingen zonder classificatie. <Link to="/transacties">Alle transacties</Link></p>}
      <Card>
        <div className="form-grid">
          {!allMonths && <MonthPicker month={month} onChange={setMonth} />}
          <Field label="Periode">
            <select value={allMonths ? 'alle' : 'maand'} onChange={(event) => setAllMonths(event.target.value === 'alle')}>
              <option value="maand">Eén maand</option>
              <option value="alle">Alle maanden</option>
            </select>
          </Field>
          <Field label="Filter op soort">
            <select value={direction} onChange={(event) => setDirection(event.target.value as Direction | '')}>
              <option value="">In en uit</option>
              <option value="in">Inkomsten</option>
              <option value="out">Uitgaven</option>
            </select>
          </Field>
          <Field label="Filter op status">
            <select value={kind} onChange={(event) => setKind(event.target.value as TransactionKind | '')}>
              <option value="">Werkelijk en gepland</option>
              <option value="actual">Werkelijk</option>
              <option value="planned">Gepland</option>
            </select>
          </Field>
          <Field label="Filter op categorie">
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Alle</option>
              {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Zoeken">
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Omschrijving, tegenpartij of categorie" />
          </Field>
          <Field label="Sorteren">
            <select value={sort} onChange={(event) => setSort(event.target.value as TransactionSort)}>
              <option value="datum">Datum</option>
              <option value="bedrag">Bedrag</option>
            </select>
          </Field>
        </div>
        <div className="chip-row"><span role="status">{list.length} transacties in deze selectie</span><Button variant="secondary" onClick={() => { setDirection(''); setKind(''); setCategoryId(''); setQuery(''); setSort('datum'); }}>Filters wissen</Button></div>
        <p className="item-subtitle">Werkelijk in deze selectie: in {formatEuros(t.inCents)}, uit {formatEuros(t.outCents)}, saldo {formatEuros(t.balanceCents)}.</p>
      </Card>
      {list.length ? (
        <Card>
          <div className="list">
            {list.map((tr) => (
              <div className="list-item" key={tr.id}>
                <div>
                  <p className="item-title">
                    {tr.direction === 'in' ? '+' : '−'} {formatEuros(tr.amountCents)} · {tr.description || tr.counterparty || tr.category || 'Zonder omschrijving'}
                  </p>
                  <p className="item-subtitle">
                    {formatDate(tr.date)} · {tr.category || 'geen categorie'}
                    {tr.potId && <> · spaarpot {data.pots.find((p) => p.id === tr.potId)?.name ?? UNAVAILABLE}</>}
                    {tr.kind === 'planned' && <> · <strong>gepland</strong></>}
                    {duplicates.has(tr.id) && <> · <strong>mogelijk dubbel</strong></>}
                  </p>
                </div>
                <div className="row">
                  <button type="button" className="text-button" onClick={() => setParams(review ? { bewerk: tr.id, verdeling: 'controleren', maand: month } : { bewerk: tr.id })}>Aanpassen</button>
                  <ConfirmAction label={`Transactie van ${formatDate(tr.date)} verwijderen`} confirmMessage="Deze transactie verwijderen? Dit kan niet ongedaan worden gemaakt." onConfirm={() => void run((db) => db.remove('transactions', tr.id))}>
                    Verwijderen
                  </ConfirmAction>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState title={data.transactions.length ? 'Niets gevonden' : 'Nog geen transacties'}>{data.transactions.length ? 'Pas de filters aan.' : 'Voeg je eerste inkomst of uitgave toe.'}</EmptyState>
        </Card>
      )}
    </div>
  );
}

// ——— Budgetten ———

function BudgetsPage({ data, run }: { data: Data; run: Run }) {
  const [month, setMonth] = useState(monthOf(todayKey()));
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [validFrom, setValidFrom] = useState(monthOf(todayKey()));
  const [formError, setFormError] = useState('');
  const concept = useFormConcept(
    'financien.budget',
    'nieuw',
    'Budget',
    { categoryId, amount, validFrom },
    { categoryId: '', amount: '', validFrom: monthOf(todayKey()) },
    (value) => {
      setCategoryId(value.categoryId);
      setAmount(value.amount);
      setValidFrom(value.validFrom);
    }
  );
  const report = budgetReport(data.transactions, data.budgets, data.categories, month);
  const outCategories = data.categories.filter((c) => c.direction === 'out' && !c.archived);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const existing = data.budgets.find((b) => b.categoryId === categoryId && b.validFrom === validFrom);
      const budget: Budget = { id: existing?.id ?? newId(), categoryId, monthlyCents: parseEuros(amount), validFrom, createdAt: existing?.createdAt ?? now, updatedAt: now };
      validateBudget(budget);
      if (await run((db) => db.put('budgets', budget))) {
        setAmount('');
        concept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldig budget.');
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Budgetten" description="Een maandbudget per uitgavencategorie. Een nieuw budget geldt vanaf de gekozen maand; oudere maanden houden hun eigen budget." />
      <Card title="Budget instellen">
        {outCategories.length ? (
          <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
            <ConceptNotice concept={concept} />
            <div className="form-grid">
              <Field label="Categorie">
                <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                  <option value="">Kies een categorie</option>
                  {outCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Per maand (€)">
                <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
              </Field>
              <Field label="Geldig vanaf">
                <input type="month" value={validFrom} onChange={(event) => setValidFrom(event.target.value)} />
              </Field>
            </div>
            {formError && <ErrorBanner message={formError} />}
            <div className="form-actions">
              <Button type="submit">Budget opslaan</Button>
            </div>
          </form>
        ) : (
          <p className="item-subtitle">Maak eerst een uitgavencategorie aan onder <Link to="/instellingen">Categorieën</Link>.</p>
        )}
      </Card>
      <Card title={`Budget tegen werkelijk · ${formatMonth(month)}`}>
        <MonthPicker month={month} onChange={setMonth} />
        {report.length ? (
          <div className="list">
            {report.map((row) => (
              <div className="list-item" key={row.categoryId}>
                <div>
                  <p className="item-title">{row.name}</p>
                  <p className="item-subtitle">{formatEuros(row.spentCents)} van {formatEuros(row.budgetCents)} · {row.remainingCents >= 0 ? `nog ${formatEuros(row.remainingCents)}` : `${formatEuros(-row.remainingCents)} over budget`}</p>
                </div>
                <StatusPill tone={row.spentCents > row.budgetCents ? 'warning' : 'good'}>{row.pct}%</StatusPill>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Geen budgetten voor deze maand">Stel hierboven een budget in.</EmptyState>
        )}
      </Card>
    </div>
  );
}

// ——— Spaarpotten ———

function PotsPage({ data, run, database }: { data: Data; run: Run; database: LocalDatabase | null }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = data.pots.find((p) => p.id === editingId);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setName(editing?.name ?? '');
    setTarget(editing ? centsToInput(editing.targetCents) : '');
    setTargetDate(editing?.targetDate ?? '');
    setNote(editing?.note ?? '');
  }, [editing]);

  const concept = useFormConcept(
    'financien.spaarpot',
    editing?.id ?? 'nieuw',
    'Spaarpot',
    { name, target, targetDate, note },
    { name: editing?.name ?? '', target: editing ? centsToInput(editing.targetCents) : '', targetDate: editing?.targetDate ?? '', note: editing?.note ?? '' },
    (value) => {
      setName(value.name);
      setTarget(value.target);
      setTargetDate(value.targetDate);
      setNote(value.note);
    }
  );

  const monthTransactions = inMonth(data.transactions, monthOf(todayKey()));
  const planned = historicalIncomeReport(monthTransactions, data.incomeRules, 'planned').pots;
  const allocated = historicalIncomeReport(monthTransactions, data.incomeRules).pots;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const pot: Pot = { id: editing?.id ?? newId(), name: name.trim(), targetCents: parseEuros(target), targetDate: targetDate || null, note: note.trim(), archived: editing?.archived ?? false, createdAt: editing?.createdAt ?? now, updatedAt: now };
      validatePot(pot);
      if (await run((db) => db.put('pots', pot))) {
        concept.clear();
        setEditingId(null);
        setName('');
        setTarget('');
        setTargetDate('');
        setNote('');
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldige spaarpot.');
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Spaarpotten" description="Een doelbedrag per pot. Stortingen en opnames boek je als transactie met de pot erbij." />
      <Card title={editing ? 'Spaarpot aanpassen' : 'Nieuwe spaarpot'}>
        <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
          <ConceptNotice concept={concept} />
          <div className="form-grid">
            <Field label="Naam">
              <input value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Doelbedrag (€)">
              <input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} />
            </Field>
            <Field label="Streefdatum">
              <input type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
            </Field>
          </div>
          <Field label="Notitie">
            <input value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          {formError && <ErrorBanner message={formError} />}
          <div className="form-actions">
            {editing && <Button type="button" variant="secondary" onClick={() => setEditingId(null)}>Annuleren</Button>}
            <Button type="submit">Spaarpot opslaan</Button>
          </div>
        </form>
      </Card>
      <Card>
        {data.pots.length ? (
          <div className="list">
            {data.pots.map((pot) => {
              const progress = potProgress(pot, data.transactions);
              const allocatedCents = allocated.find(item => item.potId === pot.id)?.cents ?? 0;
              const plannedCents = planned.find(item => item.potId === pot.id)?.cents ?? 0;
              return (
                <div className="list-item" key={pot.id} style={{ flexWrap: 'wrap', minWidth: 0 }}>
                  <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                    <p className="item-title">{pot.name}{pot.archived && ' (gearchiveerd)'}</p>
                    <p className="item-subtitle">{formatEuros(progress.balanceCents)} van {formatEuros(pot.targetCents)} · {progress.pct}% · streefdatum {formatDate(pot.targetDate)}</p>
                    {allocatedCents > 0 && <p className="item-subtitle">Bijdrage volgens je verdeelsleutel deze maand · {formatEuros(allocatedCents)}</p>}
                    {plannedCents > 0 && <p className="item-subtitle">Bijdrage uit verwacht netto-inkomen · {formatEuros(plannedCents)}</p>}
                    {database && <GoalLinks database={database} module="financien" sourceId={pot.id} />}
                  </div>
                  <div className="row" style={{ flex: '1 1 100%', minWidth: 0, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                    <progress max={100} value={progress.pct} aria-label={`Voortgang ${pot.name}`} />
                    <button type="button" className="text-button" onClick={() => setEditingId(pot.id)}>Aanpassen</button>
                    <button type="button" className="text-button" onClick={() => void run((db) => db.put('pots', { ...pot, archived: !pot.archived, updatedAt: nowIso() }))}>{pot.archived ? 'Terugzetten' : 'Archiveren'}</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title="Nog geen spaarpotten">Maak hierboven je eerste spaarpot.</EmptyState>
        )}
      </Card>
    </div>
  );
}

// ——— Rapportage ———

function ReportPage({ data }: { data: Data }) {
  const [year, setYear] = useState(todayKey().slice(0, 4));
  const [direction, setDirection] = useState<Direction | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [query, setQuery] = useState('');
  const yearTx = filterTransactions(data.transactions.filter((t) => t.date.startsWith(`${year}-`)), { direction, categoryId, query, kind: 'actual' });
  const rows = yearReport(yearTx, year);
  const yearTotals = totals(yearTx);
  const outByCategory = byCategory(yearTx, 'out');
  const allocation = historicalIncomeReport(yearTx, data.incomeRules);
  const years = useMemo(() => [...new Set([todayKey().slice(0, 4), ...data.transactions.map((t) => t.date.slice(0, 4))])].sort().reverse(), [data.transactions]);

  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Rapportage" description="Per maand en per jaar, berekend uit je transacties. Gepland telt niet mee." />
      <Card>
        <div className="form-grid">
          <Field label="Jaar">
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </Field>
          <Field label="Filter op soort">
            <select value={direction} onChange={(event) => setDirection(event.target.value as Direction | '')}>
              <option value="">In en uit</option>
              <option value="in">Inkomsten</option>
              <option value="out">Uitgaven</option>
            </select>
          </Field>
          <Field label="Filter op categorie">
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Alle</option>
              {data.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </Field>
          <Field label="Zoeken">
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Omschrijving, tegenpartij of categorie" />
          </Field>
        </div>
        <Button type="button" variant="secondary" onClick={() => {
          const url = URL.createObjectURL(new Blob([transactionsCsv(yearTx)], { type: 'text/csv;charset=utf-8' }));
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `financien-${year}.csv`;
          anchor.click();
          URL.revokeObjectURL(url);
        }}>CSV downloaden</Button>
      </Card>
      <div className="grid grid-4">
        <Metric label="Inkomsten" value={formatEuros(yearTotals.inCents)} note={year} />
        <Metric label="Uitgaven" value={formatEuros(yearTotals.outCents)} note={year} />
        <Metric label="Saldo" value={formatEuros(yearTotals.balanceCents)} note={year} />
        <Metric label="Spaarquote" value={yearTotals.inCents ? `${Math.round((yearTotals.balanceCents / yearTotals.inCents) * 100)}%` : '—'} note="Saldo gedeeld door inkomsten" />
      </div>
      <div className="grid grid-2">
        <Card title="Uitgaven per maand">
          <BarChart title={`Uitgaven per maand in ${year}`} unit=" €" points={rows.map((r) => ({ label: r.month.slice(5, 7), value: Math.round(r.outCents / 100) }))} />
        </Card>
        <Card title="Uitgaven per categorie">
          {outByCategory.length ? (
            <div className="list">
              {outByCategory.map((row) => (
                <div className="list-item" key={row.category}>
                  <p className="item-title">{row.category}</p>
                  <p className="item-subtitle">{formatEuros(row.cents)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="item-subtitle">Geen uitgaven in {year}.</p>
          )}
        </Card>
      </div>
      <Card title="Inkomensverdeling · jaarselectie">
        <IncomeAllocationRows report={allocation} />
      </Card>
      <Card title="Per maand">
        <div style={{ overflowX: 'auto' }}><table className="review-table">
          <caption className="visually-hidden">Inkomsten, uitgaven en saldo per maand in {year}</caption>
          <thead>
            <tr>
              <th scope="col">Maand</th>
              <th scope="col">In</th>
              <th scope="col">Uit</th>
              <th scope="col">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <th scope="row">{formatMonth(r.month)}</th>
                <td>{formatEuros(r.inCents)}</td>
                <td>{formatEuros(r.outCents)}</td>
                <td>{formatEuros(r.balanceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
    </div>
  );
}

// ——— Money Manual ———

function ManualSectionCard({ id, section, run }: { id: ManualSectionId; section: ManualSection | undefined; run: Run }) {
  const [value, setValue] = useState(section?.text ?? '');
  const [saved, setSaved] = useState('');
  useEffect(() => setValue(section?.text ?? ''), [section]);
  const concept = useFormConcept(`financien.manual.${id}`, id, SECTION_LABEL[id], { text: value }, { text: section?.text ?? '' }, (restored) => setValue(restored.text));
  async function save() {
    const now = nowIso();
    const next: ManualSection = { ...section, id, text: value, ...(!section ? { createdAt: now } : {}), updatedAt: now };
    validateManualSection(next);
    if (await run((db) => db.put('manual', next))) {
      concept.clear();
      setSaved('Opgeslagen.');
    }
  }
  return (
    <Card title={SECTION_LABEL[id]}>
      <ConceptNotice concept={concept} />
      <Field label={SECTION_LABEL[id]} {...(section ? { hint: `Laatst bijgewerkt ${formatDate(section.updatedAt.slice(0, 10))}` } : {})}>
        <textarea value={value} onChange={(event) => { setValue(event.target.value); setSaved(''); }} />
      </Field>
      {saved && <p role="status" className="item-subtitle">{saved}</p>}
      <div className="form-actions">
        <Button type="button" onClick={() => void save()}>Opslaan</Button>
      </div>
    </Card>
  );
}

function ManualPage({ data, run }: { data: Data; run: Run }) {
  const [name, setName] = useState('');
  const [income, setIncome] = useState('');
  const [expense, setExpense] = useState('');
  const [months, setMonths] = useState('12');
  const [formError, setFormError] = useState('');

  async function addScenario(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const scenario: BudgetScenario = { id: newId(), name: name.trim(), monthlyIncomeCents: parseEuros(income), monthlyExpenseCents: parseEuros(expense), months: Number(months), note: '', createdAt: now, updatedAt: now };
      validateBudgetScenario(scenario);
      if (await run((db) => db.put('budgetScenarios', scenario))) {
        setName('');
        setIncome('');
        setExpense('');
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldig scenario.');
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Money Manual" action={<Link className="text-button" to="/instellingen">Inkomensverdeling</Link>} description="Je financiële uitgangspunten, strategie, spaarstrategie en kennis, plus scenario's om keuzes door te rekenen." />
      <div className="grid grid-2">
        {MANUAL_SECTIONS.map((id) => <ManualSectionCard key={id} id={id} section={data.manual.find((s) => s.id === id)} run={run} />)}
      </div>
      <Card title="Financiële scenario's">
        <p className="item-subtitle">Wat houd je over bij een ander inkomen of andere uitgaven? Alleen jouw eigen aannames.</p>
        <form className="stack" noValidate onSubmit={(event) => void addScenario(event)}>
          <div className="form-grid">
            <Field label="Scenario">
              <input value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Inkomen per maand (€)">
              <input inputMode="decimal" value={income} onChange={(event) => setIncome(event.target.value)} />
            </Field>
            <Field label="Uitgaven per maand (€)">
              <input inputMode="decimal" value={expense} onChange={(event) => setExpense(event.target.value)} />
            </Field>
            <Field label="Looptijd (maanden)">
              <input type="number" min={1} max={600} value={months} onChange={(event) => setMonths(event.target.value)} />
            </Field>
          </div>
          {formError && <ErrorBanner message={formError} />}
          <div className="form-actions">
            <Button type="submit">Scenario toevoegen</Button>
          </div>
        </form>
        {data.budgetScenarios.length > 0 && (
          <div className="list">
            {data.budgetScenarios.map((s) => {
              const outcome = scenarioOutcome(s);
              return (
                <div className="list-item" key={s.id}>
                  <div>
                    <p className="item-title">{s.name}</p>
                    <p className="item-subtitle">
                      Over per maand {formatEuros(outcome.monthlySavingsCents)} · na {s.months} maanden {formatEuros(outcome.totalCents)}
                      {outcome.savingsRatePct !== null && <> · spaarquote {outcome.savingsRatePct.toLocaleString('nl-NL')}%</>}
                    </p>
                  </div>
                  <ConfirmAction label={`Scenario ${s.name} verwijderen`} confirmMessage="Dit scenario verwijderen?" onConfirm={() => void run((db) => db.remove('budgetScenarios', s.id))}>
                    Verwijderen
                  </ConfirmAction>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

// ——— Investment Plan ———

const PLAN_SCOPE_NOTE =
  'Het Investment Plan is je strategie: doelen, horizon, gewenste allocatie, risicoprofiel en inlegplan. Je werkelijke portefeuille, transacties, waardes en rendementen staan niet hier maar in Samen Thuis.';

interface AllocationRow {
  assetClass: string;
  targetPct: string;
}

function PlanEditor({ plan, run, onDone }: { plan?: InvestmentPlan; run: Run; onDone: (id?: string) => void }) {
  const [name, setName] = useState(plan?.name ?? '');
  const [status, setStatus] = useState<PlanStatus>(plan?.status ?? 'concept');
  const [goal, setGoal] = useState(plan?.goal ?? '');
  const [strategy, setStrategy] = useState(plan?.strategy ?? '');
  const [principles, setPrinciples] = useState(plan?.principles ?? '');
  const [target, setTarget] = useState(plan?.targetCents !== null && plan?.targetCents !== undefined ? centsToInput(plan.targetCents) : '');
  const [horizon, setHorizon] = useState(String(plan?.horizonYear ?? Number(todayKey().slice(0, 4)) + 10));
  const [risk, setRisk] = useState<RiskProfile>(plan?.riskProfile ?? 'neutraal');
  const [rows, setRows] = useState<AllocationRow[]>(plan?.allocation.map((a) => ({ assetClass: a.assetClass, targetPct: String(a.targetPct) })) ?? [{ assetClass: '', targetPct: '' }]);
  const [contribution, setContribution] = useState(plan ? centsToInput(plan.contributionCents) : '');
  const [frequency, setFrequency] = useState<Frequency>(plan?.frequency ?? 'maand');
  const [startDate, setStartDate] = useState(plan?.startDate ?? todayKey());
  const [formError, setFormError] = useState('');
  const concept = useFormConcept(
    'financien.plan',
    plan?.id ?? 'nieuw',
    'Beleggingsplan',
    { name, status, goal, strategy, principles, target, horizon, risk, rows, contribution, frequency, startDate },
    {
      name: plan?.name ?? '',
      status: plan?.status ?? ('concept' as PlanStatus),
      goal: plan?.goal ?? '',
      strategy: plan?.strategy ?? '',
      principles: plan?.principles ?? '',
      target: plan?.targetCents !== null && plan?.targetCents !== undefined ? centsToInput(plan.targetCents) : '',
      horizon: String(plan?.horizonYear ?? Number(todayKey().slice(0, 4)) + 10),
      risk: plan?.riskProfile ?? ('neutraal' as RiskProfile),
      rows: plan?.allocation.map((a) => ({ assetClass: a.assetClass, targetPct: String(a.targetPct) })) ?? [{ assetClass: '', targetPct: '' }],
      contribution: plan ? centsToInput(plan.contributionCents) : '',
      frequency: plan?.frequency ?? ('maand' as Frequency),
      startDate: plan?.startDate ?? todayKey()
    },
    (value) => {
      setName(value.name);
      if (PLAN_STATUSES.includes(value.status)) setStatus(value.status);
      setGoal(value.goal);
      setStrategy(value.strategy);
      setPrinciples(value.principles);
      setTarget(value.target);
      setHorizon(value.horizon);
      if (RISK_PROFILES.includes(value.risk)) setRisk(value.risk);
      setRows(value.rows);
      setContribution(value.contribution);
      if (FREQUENCIES.includes(value.frequency)) setFrequency(value.frequency);
      setStartDate(value.startDate);
    }
  );
  const allocation: AllocationItem[] = rows.filter((r) => r.assetClass.trim() || r.targetPct).map((r) => ({ assetClass: r.assetClass.trim(), targetPct: Number(r.targetPct) }));
  const sum = allocationTotal(allocation.filter((a) => Number.isFinite(a.targetPct)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const next: InvestmentPlan = {
        id: plan?.id ?? newId(),
        name: name.trim(),
        status,
        goal: goal.trim(),
        strategy: strategy.trim(),
        principles: principles.trim(),
        targetCents: target.trim() ? parseEuros(target) : null,
        horizonYear: Number(horizon),
        riskProfile: risk,
        allocation,
        contributionCents: contribution.trim() ? parseEuros(contribution) : 0,
        frequency,
        startDate,
        createdAt: plan?.createdAt ?? now,
        updatedAt: now
      };
      validateInvestmentPlan(next);
      if (await run((db) => db.put('investmentPlans', next))) {
        concept.clear();
        onDone(next.id);
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Het plan bevat ongeldige gegevens.');
    }
  }

  return (
    <Card title={plan ? 'Plan aanpassen' : 'Nieuw plan'}>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        <div className="form-grid">
          <Field label="Naam van het plan">
            <input value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Status">
            <select value={status} onChange={(event) => setStatus(event.target.value as PlanStatus)}>
              {PLAN_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Risicoprofiel">
            <select value={risk} onChange={(event) => setRisk(event.target.value as RiskProfile)}>
              {RISK_PROFILES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Horizon (jaar)">
            <input type="number" min={2000} max={2200} value={horizon} onChange={(event) => setHorizon(event.target.value)} />
          </Field>
          <Field label="Doelbedrag (€)" hint="Optioneel">
            <input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} />
          </Field>
        </div>
        <Field label="Financieel doel">
          <input value={goal} onChange={(event) => setGoal(event.target.value)} />
        </Field>
        <Field label="Beleggingsstrategie">
          <textarea value={strategy} onChange={(event) => setStrategy(event.target.value)} />
        </Field>
        <Field label="Uitgangspunten">
          <textarea value={principles} onChange={(event) => setPrinciples(event.target.value)} />
        </Field>
        <fieldset className="plain-fieldset">
          <legend>Gewenste assetallocatie (samen 100 %)</legend>
          <div className="stack">
            {rows.map((row, index) => (
              <div className="form-grid" key={index}>
                <Field label={`Categorie ${index + 1}`}>
                  <input value={row.assetClass} onChange={(event) => setRows((current) => current.map((r, i) => (i === index ? { ...r, assetClass: event.target.value } : r)))} placeholder="Bijvoorbeeld Aandelen wereldwijd" />
                </Field>
                <Field label={`Percentage ${index + 1}`}>
                  <input type="number" min={0} max={100} value={row.targetPct} onChange={(event) => setRows((current) => current.map((r, i) => (i === index ? { ...r, targetPct: event.target.value } : r)))} />
                </Field>
              </div>
            ))}
            <div className="row" style={{ justifyContent: 'flex-start' }}>
              <button type="button" className="text-button" onClick={() => setRows((current) => [...current, { assetClass: '', targetPct: '' }])}>＋ Categorie</button>
              {rows.length > 1 && <button type="button" className="text-button" onClick={() => setRows((current) => current.slice(0, -1))}>Laatste weghalen</button>}
              <StatusPill tone={sum === 100 || allocation.length === 0 ? 'good' : 'warning'}>Totaal {sum}%</StatusPill>
            </div>
          </div>
        </fieldset>
        <div className="form-grid">
          <Field label="Gepland inlegbedrag (€)">
            <input inputMode="decimal" value={contribution} onChange={(event) => setContribution(event.target.value)} />
          </Field>
          <Field label="Frequentie">
            <select value={frequency} onChange={(event) => setFrequency(event.target.value as Frequency)}>
              {FREQUENCIES.map((f) => <option key={f} value={f}>{FREQ_LABEL[f]}</option>)}
            </select>
          </Field>
          <Field label="Start inlegplan">
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
        </div>
        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          <Button type="button" variant="secondary" onClick={() => onDone()}>Annuleren</Button>
          <Button type="submit">Plan opslaan</Button>
        </div>
      </form>
    </Card>
  );
}

function PlansPage({ data, run }: { data: Data; run: Run }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Investment Plan" description={PLAN_SCOPE_NOTE} action={params.get('nieuw') !== '1' && <Button onClick={() => setParams({ nieuw: '1' })}>＋ Plan</Button>} />
      {params.get('nieuw') === '1' && <PlanEditor run={run} onDone={(id) => (id ? navigate(`/beleggingsplan/${id}`) : setParams({}))} />}
      {data.plans.length ? (
        <Card>
          <div className="list">
            {data.plans.map((plan) => {
              const evaluation = latestEvaluation(data.notes, plan.id);
              return (
                <div className="list-item" key={plan.id}>
                  <div>
                    <p className="item-title"><Link to={`/beleggingsplan/${plan.id}`}>{plan.name}</Link></p>
                    <p className="item-subtitle">{plan.riskProfile} · horizon {plan.horizonYear} · inleg {formatEuros(plan.contributionCents)} {FREQ_LABEL[plan.frequency]}</p>
                  </div>
                  <div className="row">
                    <StatusPill>{plan.status}</StatusPill>
                    {evaluation?.onTrack && <StatusPill tone={evaluation.onTrack === 'achter' ? 'warning' : 'good'}>{evaluation.onTrack}</StatusPill>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState title="Nog geen plan">Leg je beleggingsstrategie vast: doel, horizon, risicoprofiel, gewenste allocatie en inlegplan.</EmptyState>
        </Card>
      )}
    </div>
  );
}

function PlanDetailPage({ data, run }: { data: Data; run: Run }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const plan = data.plans.find((p) => p.id === id);
  if (!plan) {
    return (
      <Card>
        <EmptyState title={UNAVAILABLE}>Dit plan bestaat niet (meer). <Link to="/beleggingsplan">Terug</Link></EmptyState>
      </Card>
    );
  }
  const today = todayKey();
  const monthly = inMonth(data.transactions, monthOf(today));
  const allocation = historicalIncomeReport(monthly, data.incomeRules).pots.find(pot => pot.investmentPlanId === plan.id);
  const forecast = historicalIncomeReport(monthly, data.incomeRules, 'planned').pots.find(pot => pot.investmentPlanId === plan.id);
  const linked = rulesForDate(today, data.incomeRules).some(pot => pot.investmentPlanId === plan.id);

  const scenarios = data.scenarios.filter((s) => s.planId === plan.id);
  const notes = data.notes.filter((n) => n.planId === plan.id);
  const evaluation = latestEvaluation(data.notes, plan.id);

  return (
    <div className="stack">
      <PageHeader eyebrow="Investment Plan" title={plan.name} description={PLAN_SCOPE_NOTE} action={<Button variant="secondary" onClick={() => setEditing((v) => !v)}>{editing ? 'Sluiten' : 'Aanpassen'}</Button>} />
      {editing && <PlanEditor plan={plan} run={run} onDone={() => setEditing(false)} />}
      <div className="grid grid-4">
        <Metric label="Status" value={plan.status} note={plan.riskProfile} />
        <Metric label="Horizon" value={String(plan.horizonYear)} note={`Nog ${yearsToHorizon(plan, today)} jaar`} />
        <Metric label="Geplande inleg per jaar" value={formatEuros(plannedYearlyContribution(plan))} note={`${formatEuros(plan.contributionCents)} ${FREQ_LABEL[plan.frequency]} vanaf ${formatDate(plan.startDate)}`} />
        <Metric label="Voortgang" value={evaluation?.onTrack ?? '—'} note={evaluation ? `Evaluatie ${formatDate(evaluation.date)}` : 'Nog niet geëvalueerd'} />
      </div>
      {(linked || allocation || forecast) && <Card title="Bijdrage volgens inkomensverdeling" action={<Link className="text-button" to="/instellingen">Verdeelsleutel</Link>}>
        <p>Op basis van geregistreerd netto-inkomen deze maand · {formatEuros(allocation?.cents ?? 0)}</p>
        {forecast && <p>Op basis van verwacht netto-inkomen deze maand · {formatEuros(forecast.cents)}</p>}
        <p className="item-subtitle">Deze adviesbedragen staan los van de inleg die je in het plan hebt vastgelegd.</p>
      </Card>}
      <div className="grid grid-2">
        <Card title="Doel en strategie">
          <p><strong>Doel:</strong> {plan.goal || '—'}{plan.targetCents !== null && <> ({formatEuros(plan.targetCents)})</>}</p>
          <p><strong>Strategie:</strong> {plan.strategy || '—'}</p>
          <p><strong>Uitgangspunten:</strong> {plan.principles || '—'}</p>
        </Card>
        <Card title="Gewenste allocatie">
          {plan.allocation.length ? (
            <div className="list">
              {plan.allocation.map((a) => (
                <div className="list-item" key={a.assetClass}>
                  <p className="item-title">{a.assetClass}</p>
                  <div className="row">
                    <progress max={100} value={a.targetPct} aria-label={`${a.assetClass} ${a.targetPct}%`} />
                    <span>{a.targetPct}%</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="item-subtitle">Nog geen allocatie vastgelegd.</p>
          )}
        </Card>
      </div>
      <ScenarioCard plan={plan} scenarios={scenarios} run={run} />
      <NotesCard plan={plan} notes={notes} run={run} />
      <Card>
        <ConfirmAction
          label={`Plan ${plan.name} verwijderen`}
          confirmMessage="Dit plan verwijderen? Scenario's en notities blijven bewaard maar tonen het plan als 'Niet meer beschikbaar'. Dit kan niet ongedaan worden gemaakt."
          onConfirm={() => void run((db) => db.remove('investmentPlans', plan.id)).then((ok) => ok && navigate('/beleggingsplan'))}
        >
          Plan verwijderen
        </ConfirmAction>
      </Card>
    </div>
  );
}

function ScenarioCard({ plan, scenarios, run }: { plan: InvestmentPlan; scenarios: InvestmentScenario[]; run: Run }) {
  const [name, setName] = useState('');
  const [returnPct, setReturnPct] = useState('');
  const [start, setStart] = useState('0');
  const [contribution, setContribution] = useState(centsToInput(plan.contributionCents));
  const [years, setYears] = useState(String(Math.max(1, plan.horizonYear - Number(todayKey().slice(0, 4)))));
  const [selected, setSelected] = useState<string>('');
  const [formError, setFormError] = useState('');
  const scenarioBaseline = {
    name: '',
    returnPct: '',
    start: '0',
    contribution: centsToInput(plan.contributionCents),
    years: String(Math.max(1, plan.horizonYear - Number(todayKey().slice(0, 4))))
  };
  const concept = useFormConcept('financien.scenario', plan.id, 'Scenario', { name, returnPct, start, contribution, years }, scenarioBaseline, (value) => {
    setName(value.name);
    setReturnPct(value.returnPct);
    setStart(value.start);
    setContribution(value.contribution);
    setYears(value.years);
  });
  const shown = scenarios.find((s) => s.id === selected) ?? scenarios[0];
  const projection = shown ? projectScenario(shown) : [];

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const pct = Number(returnPct.replace(',', '.'));
      if (!returnPct.trim() || !Number.isFinite(pct)) throw new Error('Vul een aangenomen rendement in, bijvoorbeeld 4,5.');
      const now = nowIso();
      const scenario: InvestmentScenario = {
        id: newId(),
        planId: plan.id,
        name: name.trim(),
        assumedReturnTenths: Math.round(pct * 10),
        startCents: parseEuros(start),
        contributionCents: parseEuros(contribution),
        frequency: plan.frequency,
        years: Number(years),
        createdAt: now,
        updatedAt: now
      };
      validateInvestmentScenario(scenario);
      if (await run((db) => db.put('investmentScenarios', scenario))) {
        setSelected(scenario.id);
        setName('');
        setReturnPct('');
        concept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldig scenario.');
    }
  }

  return (
    <Card title="Scenarioanalyse">
      <p className="item-subtitle">Een rekenvoorbeeld met jouw eigen aannames. Geen voorspelling, geen koersen en geen werkelijke waarde.</p>
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        <div className="form-grid">
          <Field label="Naam scenario">
            <input value={name} maxLength={200} onChange={(event) => setName(event.target.value)} placeholder="Bijvoorbeeld Voorzichtig" />
          </Field>
          <Field label="Aangenomen rendement per jaar (%)">
            <input inputMode="decimal" value={returnPct} onChange={(event) => setReturnPct(event.target.value)} />
          </Field>
          <Field label="Aangenomen startbedrag (€)">
            <input inputMode="decimal" value={start} onChange={(event) => setStart(event.target.value)} />
          </Field>
          <Field label={`Inleg ${FREQ_LABEL[plan.frequency]} (€)`}>
            <input inputMode="decimal" value={contribution} onChange={(event) => setContribution(event.target.value)} />
          </Field>
          <Field label="Looptijd (jaar)">
            <input type="number" min={1} max={80} value={years} onChange={(event) => setYears(event.target.value)} />
          </Field>
        </div>
        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          <Button type="submit">Scenario doorrekenen</Button>
        </div>
      </form>
      {scenarios.length > 0 && shown && (
        <div className="stack">
          <Field label="Toon scenario">
            <select value={shown.id} onChange={(event) => setSelected(event.target.value)}>
              {scenarios.map((s) => <option key={s.id} value={s.id}>{s.name} ({(s.assumedReturnTenths / 10).toLocaleString('nl-NL')}% aangenomen)</option>)}
            </select>
          </Field>
          <LineChart title={`Scenario ${shown.name}: rekenwaarde per jaar`} unit=" €" points={projection.map((r) => ({ label: String(r.year), value: Math.round(r.valueCents / 100) }))} />
          <p className="item-subtitle">
            Na {shown.years} jaar: rekenwaarde {formatEuros(projection[projection.length - 1]!.valueCents)} bij een totale inleg van {formatEuros(projection[projection.length - 1]!.contributedCents)}.
            {plan.targetCents !== null && <> Doelbedrag {formatEuros(plan.targetCents)}: {projection[projection.length - 1]!.valueCents >= plan.targetCents ? 'gehaald in dit scenario' : 'niet gehaald in dit scenario'}.</>}
          </p>
          <ConfirmAction label={`Scenario ${shown.name} verwijderen`} confirmMessage="Dit scenario verwijderen?" onConfirm={() => void run((db) => db.remove('investmentScenarios', shown.id))}>
            Scenario verwijderen
          </ConfirmAction>
        </div>
      )}
    </Card>
  );
}

function NotesCard({ plan, notes, run }: { plan: InvestmentPlan; notes: PlanNote[]; run: Run }) {
  const [kind, setKind] = useState<NoteKind>('evaluatie');
  const [date, setDate] = useState(todayKey());
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [onTrack, setOnTrack] = useState<OnTrack | ''>('op koers');
  const [formError, setFormError] = useState('');
  // Alleen onderwerp en toelichting tellen als openstaande invoer; soort, datum en oordeel blijven na opslaan staan.
  const concept = useFormConcept('financien.plannotitie', plan.id, 'Plannotitie', { kind, date, onTrack, title, text }, { kind, date, onTrack, title: '', text: '' }, (value) => {
    if (NOTE_KINDS.includes(value.kind)) setKind(value.kind);
    setDate(value.date);
    if (value.onTrack === '' || ON_TRACK.includes(value.onTrack)) setOnTrack(value.onTrack);
    setTitle(value.title);
    setText(value.text);
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const note: PlanNote = { id: newId(), planId: plan.id, kind, date, title: title.trim(), text: text.trim(), onTrack: kind === 'evaluatie' && onTrack ? onTrack : null, createdAt: now, updatedAt: now };
      validatePlanNote(note);
      if (await run((db) => db.put('planNotes', note))) {
        setTitle('');
        setText('');
        concept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldige notitie.');
    }
  }

  return (
    <Card title="Beslissingen en evaluaties">
      <form className="stack" noValidate onSubmit={(event) => void submit(event)}>
        <ConceptNotice concept={concept} />
        <div className="form-grid">
          <Field label="Soort notitie">
            <select value={kind} onChange={(event) => setKind(event.target.value as NoteKind)}>
              {NOTE_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </Field>
          <Field label="Datum">
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="Onderwerp">
            <input value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          {kind === 'evaluatie' && (
            <Field label="Hoe staat het plan ervoor?">
              <select value={onTrack} onChange={(event) => setOnTrack(event.target.value as OnTrack | '')}>
                <option value="">Geen oordeel</option>
                {ON_TRACK.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </Field>
          )}
        </div>
        <Field label="Toelichting">
          <textarea value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
        {formError && <ErrorBanner message={formError} />}
        <div className="form-actions">
          <Button type="submit">Notitie opslaan</Button>
        </div>
      </form>
      {notes.length > 0 && (
        <div className="list">
          {notes.map((note) => (
            <div className="list-item" key={note.id}>
              <div>
                <p className="item-title">{note.title}</p>
                <p className="item-subtitle">{note.kind} · {formatDate(note.date)}{note.text && <> · {note.text}</>}</p>
              </div>
              <div className="row">
                {note.onTrack && <StatusPill tone={note.onTrack === 'achter' ? 'warning' : 'good'}>{note.onTrack}</StatusPill>}
                <ConfirmAction label={`Notitie ${note.title} verwijderen`} confirmMessage="Deze notitie verwijderen?" onConfirm={() => void run((db) => db.remove('planNotes', note.id))}>
                  Verwijderen
                </ConfirmAction>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ——— Categorieën en inkomstenbronnen ———

function SettingsPage({ data, run }: { data: Data; run: Run }) {
  const [ruleDate, setRuleDate] = useState(todayKey);
  const [rules, setRules] = useState(() => rulesForDate(todayKey(), data.incomeRules).map(rule => ({ ...rule })));
  async function saveRules(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      if (ruleDate < todayKey()) throw new Error('Kies vandaag of een toekomstige ingangsdatum.');
      const version = { id: ruleDate, validFrom: ruleDate, rules, createdAt: nowIso(), updatedAt: nowIso() };
      validateRuleVersion(version);
      await run(async db => {
        if (!await db.putIfAbsent('incomeRules', version)) throw new Error('Er bestaat al een verdeelsleutel voor deze datum.');
      });
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldige verdeelsleutel.');
    }
  }
  const [catName, setCatName] = useState('');
  const [catDirection, setCatDirection] = useState<Direction>('out');
  const [srcName, setSrcName] = useState('');
  const [srcType, setSrcType] = useState<IncomeType>('loon');
  const [formError, setFormError] = useState('');
  const categoryConcept = useFormConcept('financien.categorie', 'nieuw', 'Categorie', { name: catName, direction: catDirection }, { name: '', direction: 'out' as Direction }, (value) => {
    setCatName(value.name);
    setCatDirection(value.direction === 'in' ? 'in' : 'out');
  });
  const sourceConcept = useFormConcept('financien.inkomstenbron', 'nieuw', 'Inkomstenbron', { name: srcName, type: srcType }, { name: '', type: 'loon' as IncomeType }, (value) => {
    setSrcName(value.name);
    setSrcType(value.type);
  });

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const category: Category = { id: newId(), name: catName.trim(), direction: catDirection, parentId: null, archived: false, createdAt: now, updatedAt: now };
      validateCategory(category);
      if (data.categories.some((c) => c.direction === catDirection && c.name.toLocaleLowerCase('nl-NL') === category.name.toLocaleLowerCase('nl-NL'))) throw new Error('Deze categorie bestaat al.');
      if (await run((db) => db.put('categories', category))) {
        setCatName('');
        categoryConcept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldige categorie.');
    }
  }

  async function addSource(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const now = nowIso();
      const source: IncomeSource = { id: newId(), name: srcName.trim(), type: srcType, archived: false, createdAt: now, updatedAt: now };
      validateIncomeSource(source);
      if (await run((db) => db.put('incomeSources', source))) {
        setSrcName('');
        sourceConcept.clear();
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Ongeldige inkomstenbron.');
    }
  }

  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Instellingen" description="Verdeelregels, categorieën en inkomstenbronnen." />
      {formError && <ErrorBanner message={formError} />}
      <Card title="Persoonlijke inkomensverdeling">
        <p>75% gezamenlijk, 25% persoonlijk. Verdeel het persoonlijke deel over je potjes.</p>
        <form className="stack" onSubmit={event => void saveRules(event)}>
          <Field label="Ingangsdatum"><input type="date" min={todayKey()} value={ruleDate} onChange={event => setRuleDate(event.target.value)} required /></Field>
          {rules.map((rule, index) => <div className="form-grid" key={index}>
            <Field label="Potje"><input required value={rule.name} onChange={event => setRules(old => old.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></Field>
            <Field label="Percentage"><input type="number" min={0} max={100} step={1} required value={rule.percent} onChange={event => setRules(old => old.map((item, i) => i === index ? { ...item, percent: Number(event.target.value) } : item))} /></Field>
            {data.pots.length > 0 && <Field label="Koppelen aan spaarpot">
              <select value={rule.potId ?? ''} onChange={(event) => {
                const potId = event.target.value;
                setRules(old => old.map((item, i) => i === index ? { name: item.name, percent: item.percent, ...(potId ? { potId } : {}) } : item));
              }}>
                <option value="">Geen gekoppelde spaarpot</option>
                {rule.potId && !data.pots.some(pot => pot.id === rule.potId) && <option value={rule.potId}>{UNAVAILABLE}</option>}
                {data.pots.filter(pot => !pot.archived || pot.id === rule.potId).map(pot => <option key={pot.id} value={pot.id}>{pot.name}</option>)}
              </select>
            </Field>}
            {data.plans.length > 0 && <Field label="Koppelen aan beleggingsplan">
              <select value={rule.investmentPlanId ?? ''} onChange={(event) => {
                const investmentPlanId = event.target.value;
                setRules(old => old.map((item, i) => i === index ? { name: item.name, percent: item.percent, ...(investmentPlanId ? { investmentPlanId } : {}) } : item));
              }}>
                <option value="">Geen gekoppeld beleggingsplan</option>
                {rule.investmentPlanId && !data.plans.some(plan => plan.id === rule.investmentPlanId) && <option value={rule.investmentPlanId}>{UNAVAILABLE}</option>}
                {data.plans.filter(plan => plan.status !== 'afgerond' || plan.id === rule.investmentPlanId).map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
              </select>
            </Field>}
            <Button type="button" variant="secondary" onClick={() => setRules(old => old.filter((_, i) => i !== index))}>Verwijderen</Button>
          </div>)}
          <Button type="button" variant="secondary" onClick={() => setRules(old => [...old, { name: '', percent: 0 }])}>Potje toevoegen</Button>
          <p>Totaal: {rules.reduce((sum, rule) => sum + rule.percent, 0)}%</p>
          <Button type="submit">Verdeelsleutel opslaan</Button>
        </form>
      </Card>
      {data.incomeRules.length > 0 && <Card title="Opgeslagen verdeelsleutels">
        {data.incomeRules.slice().sort((a, b) => b.validFrom.localeCompare(a.validFrom)).map(version => (
          <details key={version.validFrom}>
            <summary>Vanaf {formatDate(version.validFrom)}</summary>
            <ul>{version.rules.map(rule => <li key={rule.name}>{rule.name} · {rule.percent}%</li>)}</ul>
          </details>
        ))}
      </Card>}
      <div className="grid grid-2">
        <Card title="Categorieën">
          <form className="stack" noValidate onSubmit={(event) => void addCategory(event)}>
            <ConceptNotice concept={categoryConcept} />
            <div className="form-grid">
              <Field label="Nieuwe categorie">
                <input value={catName} maxLength={200} onChange={(event) => setCatName(event.target.value)} />
              </Field>
              <Field label="Voor">
                <select value={catDirection} onChange={(event) => setCatDirection(event.target.value as Direction)}>
                  <option value="out">Uitgaven</option>
                  <option value="in">Inkomsten</option>
                </select>
              </Field>
            </div>
            <div className="form-actions">
              <Button type="submit">Categorie toevoegen</Button>
            </div>
          </form>
          <div className="list">
            {data.categories.map((c) => (
              <div className="list-item" key={c.id}>
                <p className="item-title">{c.name}{c.archived && ' (gearchiveerd)'}</p>
                <div className="row">
                  <StatusPill>{c.direction === 'in' ? 'inkomsten' : 'uitgaven'}</StatusPill>
                  <button type="button" className="text-button" onClick={() => void run((db) => db.put('categories', { ...c, archived: !c.archived, updatedAt: nowIso() }))}>{c.archived ? 'Terugzetten' : 'Archiveren'}</button>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Inkomstenbronnen">
          <form className="stack" noValidate onSubmit={(event) => void addSource(event)}>
            <ConceptNotice concept={sourceConcept} />
            <div className="form-grid">
              <Field label="Nieuwe bron">
                <input value={srcName} maxLength={200} onChange={(event) => setSrcName(event.target.value)} />
              </Field>
              <Field label="Type">
                <select value={srcType} onChange={(event) => setSrcType(event.target.value as IncomeType)}>
                  {INCOME_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
            </div>
            <div className="form-actions">
              <Button type="submit">Bron toevoegen</Button>
            </div>
          </form>
          <div className="list">
            {data.sources.map((s) => (
              <div className="list-item" key={s.id}>
                <p className="item-title">{s.name}{s.archived && ' (gearchiveerd)'}</p>
                <div className="row">
                  <StatusPill>{s.type}</StatusPill>
                  <button type="button" className="text-button" onClick={() => void run((db) => db.put('incomeSources', { ...s, archived: !s.archived, updatedAt: nowIso() }))}>{s.archived ? 'Terugzetten' : 'Archiveren'}</button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Maandvergelijking op basis van bestaande transacties; geen vermogensberekening. */
function CashflowPage({ data }: { data: Data }) {
  const [month, setMonth] = useState(monthOf(todayKey()));
  const rows = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(month, index - 5);
    const entries = inMonth(data.transactions, key);
    return { key, actual: entries.filter((entry) => entry.kind === 'actual').length, ...totals(entries) };
  });
  const selected = inMonth(data.transactions, month);
  const actualAllocation = historicalIncomeReport(selected, data.incomeRules);
  const plannedAllocation = historicalIncomeReport(selected, data.incomeRules, 'planned');
  const unclassified = selected.filter(isUnclassifiedIncome).length;
  const registered = rows.filter((row) => row.actual > 0);
  const period = registered.reduce((sum, row) => ({ inCents: sum.inCents + row.inCents, outCents: sum.outCents + row.outCents, balanceCents: sum.balanceCents + row.balanceCents }), { inCents: 0, outCents: 0, balanceCents: 0 });
  const completed = registered.filter((row) => row.key < monthOf(todayKey()));
  const average = completed.length ? Math.round(completed.reduce((sum, row) => sum + row.balanceCents, 0) / completed.length) : null;
  return (
    <div className="stack">
      <PageHeader eyebrow="Financiën" title="Cashflow" description="Vergelijk zes maanden geregistreerde inkomsten en uitgaven. Geplande transacties tellen niet mee; spaarpotstortingen en opnames volgen de bestaande boekingsregels." />
      <Card><MonthPicker month={month} onChange={setMonth} /></Card>
      {selected.length > 0 && <Card title="Maandafsluiting" action={<Link className="text-button" to={`/transacties?maand=${month}`}>Boekingen bekijken</Link>}>
        {unclassified > 0 && <Link className="text-button" to={`/transacties?maand=${month}&verdeling=controleren`}>
          Controleer {unclassified} {unclassified === 1 ? 'bijschrijving' : 'bijschrijvingen'}
        </Link>}
        <h3>Verdeling geregistreerd netto-inkomen</h3>
        <IncomeAllocationRows report={actualAllocation} />
        {plannedAllocation.incomeCents > 0 && <details>
          <summary>Verdeling verwacht netto-inkomen · {formatEuros(plannedAllocation.incomeCents)}</summary>
          <IncomeAllocationRows report={plannedAllocation} />
        </details>}
      </Card>}
      {registered.length > 0 && <Card title="Geregistreerde cashflow over zes maanden"><div className="grid grid-2"><div><p className="item-subtitle">Inkomsten</p><p className="item-title">{formatEuros(period.inCents)}</p></div><div><p className="item-subtitle">Uitgaven</p><p className="item-title">{formatEuros(period.outCents)}</p></div><div><p className="item-subtitle">Saldo</p><StatusPill tone={period.balanceCents < 0 ? 'warning' : 'neutral'}>{formatEuros(period.balanceCents)}</StatusPill></div><div><p className="item-subtitle">Registraties in {registered.length} van 6 maanden. Ontbrekende registraties zijn geen bewijs van nul inkomsten of uitgaven.</p></div></div></Card>}
      <Card title="Historisch maandgemiddelde">
        {average === null ? <p>Geen afgeronde maanden met werkelijke transacties in deze selectie.</p> : <><p className="item-title">{formatEuros(average)} gemiddeld geregistreerd saldo per maand</p><p>{completed.filter((row) => row.balanceCents < 0).length} van {completed.length} geregistreerde afgeronde maanden met een negatief saldo.</p></>}
        <p className="item-subtitle">Bron: werkelijke transacties, {formatMonth(shiftMonth(month, -5))} t/m {formatMonth(month)}. De lopende maand, toekomstige maanden en maanden zonder werkelijke transacties zijn uitgesloten. Dit is een historisch gemiddelde, geen voorspelling of vrij besteedbaar bedrag.</p>
      </Card>
      {!rows.some((row) => row.actual > 0) ? <EmptyState title="Geen werkelijke transacties">Kies een andere periode of registreer transacties.</EmptyState> : (
        <Card title="Maandvergelijking">
          <div className="list">
            {rows.map((row) => (
              <div className="list-item" key={row.key}>
                <div>
                  <p className="item-title"><Link to={`/transacties?maand=${row.key}`}>{formatMonth(row.key)}</Link></p>
                  <p className="item-subtitle">{row.actual ? `In: ${formatEuros(row.inCents)} · Uit: ${formatEuros(row.outCents)}` : 'Geen werkelijke transacties'}</p>
                </div>
                {row.actual > 0 && <StatusPill tone={row.balanceCents < 0 ? 'warning' : 'neutral'}>{formatEuros(row.balanceCents)}</StatusPill>}
              </div>
            ))}
          </div>
        </Card>
      )}
      <Link className="chip" to="/rapportage">Uitgebreide rapportage</Link>
      <Link className="chip" to="/transacties">Transacties bekijken</Link>
    </div>
  );
}

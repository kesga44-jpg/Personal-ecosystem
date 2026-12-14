import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { downloadJson } from '@ecosystem/core';
import { openLocalDatabase, parseLocalBackup, withConsistentDatabaseSnapshot, type LocalDatabase, type LocalExport } from '@ecosystem/storage';
import { AppFrame, Button, Card, ErrorBanner, Field, LoadingState, PageHeader, StatusPill, type ModuleLink } from '@ecosystem/ui';
import { databaseConfig as hubConfig } from '@ecosystem/hub/App';
import { databaseConfig as sportConfig } from '@ecosystem/sportapp/App';
import { databaseConfig as questConfig } from '@ecosystem/sidequest/App';
import { validateHubBackup } from '@ecosystem/hub/domain';
import { validateSportBackup } from '@ecosystem/sportapp/domain';
import { validateSidequestBackup } from '@ecosystem/sidequest/domain';
import { databaseConfig as lichaamConfig } from './modules/lichaam/storage';
import { validateLichaamBackup } from './modules/lichaam/domain';
import { databaseConfig as dagboekConfig } from './modules/dagboek/storage';
import { validateDagboekBackup } from './modules/dagboek/domain';
import { databaseConfig as voedingConfig } from './modules/voeding/storage';
import { validateVoedingBackup } from './modules/voeding/backup';
import { databaseConfig as krachtConfig } from './modules/kracht/storage';
import { validateKrachtBackup } from './modules/kracht/domain';
import { databaseConfig as duurConfig } from './modules/duur/storage';
import { validateDuurBackup } from './modules/duur/domain';
import { databaseConfig as groeiConfig } from './modules/groei/storage';
import { validateGroeiBackup } from './modules/groei/domain';
import { databaseConfig as financienConfig } from './modules/financien/storage';
import { validateFinancienBackup } from './modules/financien/domain';
import { validateKennisStores } from './modules/kennis/domain';
import {
  MODULE_IDS,
  backupFileName,
  createBackup,
  moduleExportFileName,
  moduleLabel,
  planRestore,
  validateCompleteExports,
  type BackupModuleId,
  type RestorePlan
} from './backup';
import { readLocalValue, writeLocalValue } from './localValues';
import { restoreCentralData } from './restore';

const configs = { hub: hubConfig, sport: sportConfig, sidequest: questConfig, lichaam: lichaamConfig, dagboek: dagboekConfig, voeding: voedingConfig, kracht: krachtConfig, duur: duurConfig, groei: groeiConfig, financien: financienConfig } as const;
const domainValidators: Record<BackupModuleId, (data: unknown) => void> = {
  hub: validateHubBackup,
  sport: validateSportBackup,
  sidequest: validateSidequestBackup,
  lichaam: validateLichaamBackup,
  dagboek: validateDagboekBackup,
  voeding: validateVoedingBackup,
  kracht: validateKrachtBackup,
  duur: validateDuurBackup,
  groei: (data: unknown) => validateGroeiBackup(data, validateKennisStores),
  financien: validateFinancienBackup
};
const lastExportKey = 'personal-ecosystem.backup.last-export';
const navigation = [
  { to: '/', label: 'Back-up', icon: '⇩' },
  { to: '/notion-import', label: 'Notion-import', icon: '⇪' }
];
const NotionImportPage = lazy(() => import('./import/notion/NotionImportPage'));

function readLastExport(): string {
  try {
    return readLocalValue(lastExportKey) ?? '';
  } catch {
    return '';
  }
}

function writeLastExport(value: string): void {
  try {
    writeLocalValue(lastExportKey, value);
  } catch {
    // Alleen een geheugensteun; zonder opslag werkt de back-up gewoon.
  }
}

async function openDatabases(): Promise<Record<BackupModuleId, LocalDatabase>> {
  const opened: Partial<Record<BackupModuleId, LocalDatabase>> = {};
  try {
    for (const id of MODULE_IDS) opened[id] = await openLocalDatabase(configs[id]);
    return opened as Record<BackupModuleId, LocalDatabase>;
  } catch (cause) {
    for (const database of Object.values(opened)) database?.close();
    throw cause;
  }
}

async function withDatabases<T>(action: (databases: Record<BackupModuleId, LocalDatabase>) => Promise<T>): Promise<T> {
  const opened = await openDatabases();
  try {
    return await action(opened);
  } finally {
    for (const database of Object.values(opened)) database.close();
  }
}

export default function BackupApp({ links }: { links: ModuleLink[] }) {
  return (
    <BrowserRouter basename="/back-up">
      <AppFrame appName="Personal Ecosystem" appMark="P" navigation={navigation} moduleLinks={links}>
        <Routes>
          <Route path="/" element={<BackupPage />} />
          <Route path="/notion-import" element={<Suspense fallback={<LoadingState />}><NotionImportPage /></Suspense>} />
        </Routes>
      </AppFrame>
    </BrowserRouter>
  );
}

function BackupPage() {
  const [lastExport, setLastExport] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const validationRequest = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  function clearSelection() {
    validationRequest.current += 1;
    setPlan(null);
    setChecking(false);
    if (fileInput.current) fileInput.current.value = '';
  }
  const [checking, setChecking] = useState(false);
  const [plan, setPlan] = useState<RestorePlan | null>(null);

  useEffect(() => setLastExport(readLastExport()), []);

  async function exportAll() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const exports = await withConsistentDatabaseSnapshot(() => withDatabases(async (databases) => {
        const result: Partial<Record<BackupModuleId, LocalExport>> = {};
        for (const id of MODULE_IDS) result[id] = await databases[id].exportDataUnderLock();
        return result as Record<BackupModuleId, LocalExport>;
      }));
      validateCompleteExports(exports, domainValidators);
      const now = new Date();
      downloadJson(backupFileName(now), await createBackup(exports, now));
      writeLastExport(now.toISOString());
      setLastExport(now.toISOString());
      setMessage('Back-up aangemaakt. Controleer of het bestand is opgeslagen.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'De back-up kon niet worden gemaakt.');
    } finally {
      setBusy(false);
    }
  }

  async function exportOne(id: BackupModuleId) {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const database = await openLocalDatabase(configs[id]);
      try {
        const data = await database.exportData();
        database.validateRestore(data);
        domainValidators[id](data);
        downloadJson(moduleExportFileName(id), data);
        setMessage(moduleLabel(id) + ': export aangemaakt. Controleer of het bestand is opgeslagen.');
      } finally {
        database.close();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'De export kon niet worden gemaakt.');
    } finally {
      setBusy(false);
    }
  }

  async function checkFile(file: File | undefined) {
    setError('');
    setMessage('');
    setPlan(null);
    const request = ++validationRequest.current;
    setChecking(Boolean(file));
    if (!file) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('Back-ups mogen maximaal 25 MB groot zijn.');
      const data = parseLocalBackup(await file.text());
      const nextPlan = await withDatabases((databases) =>
        planRestore(
          data,
          Object.fromEntries(
            MODULE_IDS.map((id) => [
              id,
              (value: unknown) => {
                databases[id].validateRestore(value);
                domainValidators[id](value);
              }
            ])
          ) as Record<BackupModuleId, (value: unknown) => void>
        )
      );
      if (request === validationRequest.current) setPlan(nextPlan);
    } catch (cause) {
      if (request === validationRequest.current) setError(cause instanceof Error ? cause.message : 'Dit bestand kan niet worden hersteld.');
    } finally {
      if (request === validationRequest.current) setChecking(false);
    }
  }

  async function restore() {
    if (!plan || checking || busy) return;
    const names = MODULE_IDS.filter((id) => plan.modules[id]).map((id) => moduleLabel(id)).join(', ');
    if (!window.confirm(`Herstel vervangt de huidige gegevens van ${names}. Doorgaan?`)) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const modules = MODULE_IDS.flatMap((id) => {
        const data = plan.modules[id];
        return data ? [{ id, data }] : [];
      });
      await restoreCentralData(
        modules,
        openDatabases,
        (id, value) => domainValidators[id as BackupModuleId](value)
      );
      clearSelection();
      setMessage('Herstel lokaal voltooid. Controleer de synchronisatiestatus als je de kluis gebruikt.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Herstellen is mislukt.');
    } finally {
      setBusy(false);
    }
  }

  const planned = plan ? MODULE_IDS.filter((id) => plan.modules[id]) : [];
  const exportTime = Date.parse(lastExport);
  const validExport = Number.isFinite(exportTime) && exportTime <= Date.now();
  const exportAge = validExport ? Math.floor((Date.now() - exportTime) / 86_400_000) : null;

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Jouw gegevens"
        title="Back-up"
        description="Eén bestand met de gegevens van Dashboard, Sport, SIDEQUEST, Lichaam, Dagboek, Voeding, Kracht, Duur, Groei, Kennis en Financiën. Tijdens het maken worden wijzigingen tijdelijk gepauzeerd zodat alle modules uit één stabiel moment komen. Maak regelmatig een afzonderlijke back-up, ook als je de gesynchroniseerde kluis gebruikt. Het bestand bevat ook gezondheidsgegevens, je dagboek, je GPS-routes en je persoonlijke financiën: bewaar het veilig."
      />
      {error && <ErrorBanner message={error} />}
      {message && <p role="status"><StatusPill tone="good">{message}</StatusPill></p>}
      <Card title="Back-upcontrole">
        <p><StatusPill tone={exportAge !== null && exportAge <= 14 ? 'good' : 'warning'}>{exportAge === null ? 'Geen geldige exportdatum' : exportAge > 14 ? 'Nieuwe back-up aanbevolen' : 'Recent exportbestand aangemaakt'}</StatusPill></p>
        <p className="item-subtitle">{exportAge !== null ? `Laatste export: ${exportAge} dagen geleden.` : 'Op dit apparaat is geen geldige eerdere exportdatum bekend.'} Dit bewijst niet dat het bestand nog aanwezig of herstelbaar is.</p>
        <p className="item-subtitle">Controleer de synchronisatiestatus afzonderlijk in de kluisinterface. Een exportdatum zegt niets over de laatste succesvolle synchronisatie.</p>
      </Card>
      <Card title="Exporteren">
        <p><strong>Let op:</strong> deze JSON-exports zijn niet versleuteld, ook wanneer je de kluis gebruikt. Bewaar ze op een beveiligde locatie en deel ze niet onbeveiligd.</p>
        <p className="item-subtitle">
          Laatste aangemaakte back-up op dit apparaat:{' '}
          {validExport ? new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(lastExport)) : 'nog niet gemaakt'}
        </p>
        <div className="row" style={{ justifyContent: 'flex-start', marginTop: 15 }}>
          <Button onClick={() => void exportAll()} disabled={busy || checking}>Download back-up</Button>
        </div>
      </Card>
      <Card title="Per app exporteren">
        <p className="item-subtitle">
          Eén bestand met alleen de gegevens van die app. Je herstelt het hieronder bij Herstellen; dat vervangt alleen die app. Dit vervangt de volledige back-up niet.
        </p>
        <div className="chip-row" style={{ marginTop: 15 }}>
          {MODULE_IDS.map((id) => (
            <Button key={id} variant="secondary" onClick={() => void exportOne(id)} disabled={busy || checking} aria-label={'Exporteer ' + moduleLabel(id)}>⇩ {moduleLabel(id)}</Button>
          ))}
        </div>
      </Card>
      <Card title="Herstellen">
        <p className="item-subtitle">
          Kies een back-up van Personal Ecosystem, of een losse back-up van de oude Hub, Sportapp of SIDEQUEST. Het bestand wordt eerst volledig gecontroleerd; bij een fout wordt niets gewijzigd.
        </p>
        <Field label="Back-upbestand (JSON)">
          <input ref={fileInput} type="file" disabled={busy} accept="application/json,.json" onChange={(event) => void checkFile(event.currentTarget.files?.[0])} />
        </Field>
        {checking && <p role="status">Back-upbestand controleren…</p>}
        {checking && <Button type="button" variant="secondary" onClick={clearSelection}>Controle annuleren</Button>}
        {plan && !checking && (
          <div className="stack" style={{ marginTop: 15 }}>
            <p>
              Bestand is in orde. Herstel vervangt de huidige gegevens van: <strong>{planned.map((id) => moduleLabel(id)).join(', ')}</strong>.
            </p>
            <div className="row" style={{ justifyContent: 'flex-start' }}>
              <Button variant="danger" onClick={() => void restore()} disabled={busy || checking}>Herstel {planned.length === 1 ? 'deze module' : 'deze modules'}</Button>
              <Button variant="secondary" onClick={clearSelection} disabled={busy || checking}>Annuleren</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

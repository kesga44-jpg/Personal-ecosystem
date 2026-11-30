import {
  centralRestoreBarrier,
  clearCentralRestoreBarrier,
  clearCentralRestoreJournal,
  createCentralRestoreJournal,
  markCentralRestoreCommitted,
  markCentralRestoreRecovered,
  readCentralRestoreJournal,
  restoreDatabaseRecoverySnapshotUnderLock,
  setCentralRestoreBarrier,
  updateCentralRestoreJournal,
  withCrossTabDatabaseLock,
  type CentralRestoreJournal,
  type DatabaseRecoverySnapshot,
  type LocalDatabase,
  type LocalExport
} from '@ecosystem/storage';
import { canonicalJson, MODULE_IDS } from './backup';

export const CENTRAL_RESTORE_CHANNEL = 'personal-ecosystem-central-restore';

function randomId(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const CENTRAL_RESTORE_TAB_ID = randomId();

export interface CentralRestoreInput {
  id: string;
  data: LocalExport;
}

export interface CentralRestoreOptions {
  withLock<T>(operation: () => Promise<T>): Promise<T>;
  readBarrier(): string | null;
  setBarrier(operationId: string): void;
  clearBarrier(): void;
  markCommitted(operationId: string): void;
  markRecovered(operationId: string): void;
  readJournal(): ReturnType<typeof readCentralRestoreJournal>;
  createJournal(
    operation: Omit<CentralRestoreJournal, 'id' | 'completedModules'>,
    snapshots: readonly DatabaseRecoverySnapshot[]
  ): Promise<void>;
  updateJournal(operation: CentralRestoreJournal): Promise<void>;
  clearJournal(operationId: string): Promise<void>;
  restoreSnapshot(snapshot: DatabaseRecoverySnapshot): Promise<void>;
  announce(operationId: string): void;
}

const browserOptions: CentralRestoreOptions = {
  withLock: withCrossTabDatabaseLock,
  readBarrier: centralRestoreBarrier,
  setBarrier: setCentralRestoreBarrier,
  clearBarrier: clearCentralRestoreBarrier,
  markCommitted: markCentralRestoreCommitted,
  markRecovered: markCentralRestoreRecovered,
  readJournal: readCentralRestoreJournal,
  createJournal: createCentralRestoreJournal,
  updateJournal: updateCentralRestoreJournal,
  clearJournal: clearCentralRestoreJournal,
  restoreSnapshot: restoreDatabaseRecoverySnapshotUnderLock,
  announce(operationId) {
    if (typeof BroadcastChannel !== 'function') return;
    const channel = new BroadcastChannel(CENTRAL_RESTORE_CHANNEL);
    channel.postMessage({ operationId, sourceTabId: CENTRAL_RESTORE_TAB_ID });
    channel.close();
  }
};

function snapshotsEqual(left: DatabaseRecoverySnapshot, right: DatabaseRecoverySnapshot): boolean {
  return canonicalJson(left) === canonicalJson(right);
}

function validateCentralJournal(
  journal: Awaited<ReturnType<CentralRestoreOptions['readJournal']>>
): void {
  if (!journal) return;
  const moduleIds = new Set<string>(MODULE_IDS);
  if (
    journal.operation.modules.some((id) => !moduleIds.has(id)) ||
    journal.snapshots.some((snapshot) =>
      !moduleIds.has(snapshot.appId) ||
      snapshot.databaseName !== `personal-ecosystem-${snapshot.appId}`
    )
  ) {
    throw new Error('Het hersteljournaal bevat onbekende modules of databases; de app blijft geblokkeerd.');
  }
}

async function recoverJournalUnderLock(
  options: CentralRestoreOptions,
  journal: Awaited<ReturnType<CentralRestoreOptions['readJournal']>>,
  databases?: Readonly<Record<string, LocalDatabase>>
): Promise<void> {
  if (!journal) return;
  let operation: CentralRestoreJournal = { ...journal.operation, phase: 'recovering', completedModules: [] };
  await options.updateJournal(operation);
  for (const snapshot of journal.snapshots) {
    const database = databases?.[snapshot.appId];
    if (database) {
      await database.restoreRecoverySnapshotUnderLock(snapshot);
      const restored = await database.createRecoverySnapshotUnderLock();
      if (!snapshotsEqual(restored, snapshot)) {
        throw new Error(`De oorspronkelijke gegevens van ${snapshot.appId} wijken af na herstel.`);
      }
    } else {
      await options.restoreSnapshot(snapshot);
    }
    operation = {
      ...operation,
      completedModules: [...operation.completedModules, snapshot.appId]
    };
    await options.updateJournal(operation);
  }
  options.markRecovered(operation.operationId);
  await options.clearJournal(operation.operationId);
  options.clearBarrier();
}

async function recoverAtStartup(options: CentralRestoreOptions): Promise<void> {
  const barrier = options.readBarrier();
  const journal = await options.readJournal();
  if (!barrier && !journal) return;

  try {
    await options.withLock(async () => {
      const currentBarrier = options.readBarrier();
      const currentJournal = await options.readJournal();
      validateCentralJournal(currentJournal);
      if (!currentJournal) {
        if (!currentBarrier) return;
        if (/^(committed|recovered):[a-f0-9]{32}$/.test(currentBarrier)) {
          options.clearBarrier();
          return;
        }
        throw new Error('De herstelblokkade bestaat zonder hersteljournaal; de app blijft geblokkeerd voor handmatige controle.');
      }
      const operationId = currentJournal.operation.operationId;
      const committedBarrier = currentBarrier === `committed:${operationId}`;
      const recoveredBarrier = currentBarrier === `recovered:${operationId}`;
      if (currentBarrier && currentBarrier !== operationId && !committedBarrier && !recoveredBarrier) {
        throw new Error('De herstelblokkade verwijst naar een andere bewerking; de app blijft geblokkeerd.');
      }
      if (committedBarrier || recoveredBarrier) {
        await options.clearJournal(operationId);
        options.clearBarrier();
        options.announce(operationId);
        return;
      }
      if (!currentBarrier) options.setBarrier(operationId);
      await recoverJournalUnderLock(options, currentJournal);
      options.announce(operationId);
    });
  } catch (cause) {
    throw new Error(
      'Het eerdere herstel kon niet veilig worden afgerond. De app blijft geblokkeerd; controleer de browseropslag en vernieuw de pagina om herstel opnieuw te proberen. Bewaar dit apparaat en de browsergegevens.',
      { cause }
    );
  }
}

export async function recoverCentralRestoreAtStartup(
  options: CentralRestoreOptions = browserOptions
): Promise<void> {
  await recoverAtStartup(options);
}

export async function restoreCentralData(
  modules: readonly CentralRestoreInput[],
  openDatabases: () => Promise<Readonly<Record<string, LocalDatabase>>>,
  verify?: (id: string, value: LocalExport) => void,
  options: CentralRestoreOptions = browserOptions
): Promise<void> {
  const knownModuleIds = new Set<string>(MODULE_IDS);
  if (
    !modules.length ||
    new Set(modules.map(({ id }) => id)).size !== modules.length ||
    modules.some(({ id }) => !knownModuleIds.has(id))
  ) {
    throw new Error('De herstelactie bevat geen modules, onbekende modules of dubbele modules.');
  }
  await options.withLock(async () => {
    if (options.readBarrier()) {
      throw new Error('Er staat een eerdere herstelactie open. Vernieuw de pagina om de oorspronkelijke gegevens terug te zetten.');
    }
    const existingJournal = await options.readJournal();
    if (existingJournal) {
      throw new Error('Er staat een eerdere herstelactie open. Vernieuw de pagina om de oorspronkelijke gegevens terug te zetten.');
    }

    const operationId = randomId();
    const createdAt = new Date().toISOString();
    options.setBarrier(operationId);
    let databases: Readonly<Record<string, LocalDatabase>> | undefined;
    let journalCreated = false;
    let committed = false;
    try {
      databases = await openDatabases();
      const expected: Record<string, LocalExport> = {};
      const snapshots: DatabaseRecoverySnapshot[] = [];
      for (const { id, data } of modules) {
        const database = databases[id];
        if (!database || data.appId !== id || database.appId !== id) {
          throw new Error(`De herstelgegevens voor ${id} horen niet bij de geopende database.`);
        }
        expected[id] = database.normalizeRestore(data);
        snapshots.push(await database.createRecoverySnapshotUnderLock());
      }
      if (snapshots.some((snapshot, index) => snapshot.appId !== modules[index]!.id)) {
        throw new Error('De herstelmomentopnamen horen niet bij de geselecteerde modules.');
      }

      await options.createJournal({
        operationId,
        createdAt,
        phase: 'applying',
        modules: modules.map(({ id }) => id)
      }, snapshots);
      journalCreated = true;

      let operation: CentralRestoreJournal = {
        id: 'active',
        operationId,
        createdAt,
        phase: 'applying',
        modules: modules.map(({ id }) => id),
        completedModules: []
      };
      for (const { id, data } of modules) {
        const database = databases[id]!;
        await database.restoreUnderLock(data);
        const actual = await database.exportDataUnderLock();
        verify?.(id, actual);
        if (canonicalJson(actual.stores) !== canonicalJson(expected[id]!.stores)) {
          throw new Error(`De teruggelezen gegevens van ${id} wijken af van de geselecteerde back-up.`);
        }
        operation = { ...operation, completedModules: [...operation.completedModules, id] };
        await options.updateJournal(operation);
      }

      options.markCommitted(operationId);
      committed = true;
      await options.clearJournal(operationId);
      options.clearBarrier();
      options.announce(operationId);
    } catch (cause) {
      if (committed) {
        throw new Error('De gegevens zijn volledig hersteld, maar de herstelstatus kon niet worden afgerond. Vernieuw de pagina om de status opnieuw te controleren.', { cause });
      }
      if (!journalCreated) {
        let journal: Awaited<ReturnType<CentralRestoreOptions['readJournal']>>;
        try {
          journal = await options.readJournal();
        } catch (journalError) {
          throw new Error('De herstelstatus kon niet worden vastgesteld. De app blijft geblokkeerd; vernieuw de pagina om automatisch herstel opnieuw te proberen.', { cause: journalError });
        }
        if (!journal) {
          options.clearBarrier();
          throw cause;
        }
        journalCreated = true;
      }

      try {
        const journal = await options.readJournal();
        if (!journal) throw new Error('Het hersteljournaal ontbreekt; de oorspronkelijke gegevens kunnen niet worden bevestigd.');
        await recoverJournalUnderLock(options, journal, databases);
      } catch (recoveryError) {
        throw new Error('De herstelactie is mislukt en automatisch terugzetten is nog niet bevestigd. De app blijft geblokkeerd; vernieuw de pagina om herstel opnieuw te proberen. Bewaar dit apparaat en de browsergegevens.', { cause: recoveryError });
      }
      throw new Error(
        `De back-up is niet toegepast. De oorspronkelijke gegevens zijn volledig teruggezet. ${cause instanceof Error ? cause.message : 'Onbekende fout.'}`,
        { cause }
      );
    } finally {
      for (const database of Object.values(databases ?? {})) database.close();
    }
  });
}

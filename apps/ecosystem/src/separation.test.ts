import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { databaseConfig as hubConfig } from '@ecosystem/hub/App';
import { databaseConfig as sportConfig } from '@ecosystem/sportapp/App';
import { databaseConfig as questConfig } from '@ecosystem/sidequest/App';
import { databaseConfig as lichaamConfig } from './modules/lichaam/storage';
import { databaseConfig as dagboekConfig } from './modules/dagboek/storage';
import { databaseConfig as voedingConfig } from './modules/voeding/storage';
import { databaseConfig as krachtConfig } from './modules/kracht/storage';
import { databaseConfig as duurConfig } from './modules/duur/storage';
import { databaseConfig as groeiConfig } from './modules/groei/storage';
import { databaseConfig as financienConfig } from './modules/financien/storage';

// ADR 0020 § 2: elke module heeft een eigen database en schrijft alleen daarin.
const configs = { hub: hubConfig, sportapp: sportConfig, sidequest: questConfig };
const newModules = { lichaam: lichaamConfig, dagboek: dagboekConfig, voeding: voedingConfig, kracht: krachtConfig, duur: duurConfig, groei: groeiConfig, financien: financienConfig };
/** Bestanden die netwerkverkeer mogen doen, en alleen naar deze same-origin route. */
const networkFiles: Record<string, { file: string; route: string }> = {
  voeding: { file: 'api.ts', route: '/api/voeding/' },
  kracht: { file: 'api.ts', route: '/api/kracht/' }
};
const allNames = [...Object.values(configs), ...Object.values(newModules)].map((config) => config.databaseName);

describe('gescheiden opslag per module', () => {
  it('gebruikt per module een eigen databasenaam', () => {
    expect(hubConfig.databaseName).toBe('personal-ecosystem-hub');
    expect(sportConfig.databaseName).toBe('personal-ecosystem-sport');
    expect(questConfig.databaseName).toBe('personal-ecosystem-sidequest');
    expect(lichaamConfig.databaseName).toBe('personal-ecosystem-lichaam');
    expect(dagboekConfig.databaseName).toBe('personal-ecosystem-dagboek');
    expect(voedingConfig.databaseName).toBe('personal-ecosystem-voeding');
    expect(krachtConfig.databaseName).toBe('personal-ecosystem-kracht');
    expect(duurConfig.databaseName).toBe('personal-ecosystem-duur');
    expect(groeiConfig.databaseName).toBe('personal-ecosystem-groei');
    expect(financienConfig.databaseName).toBe('personal-ecosystem-financien');
    expect(new Set(allNames).size).toBe(allNames.length);
  });

  it('noemt in de broncode van een module geen database van een andere module', () => {
    const root = join(process.cwd(), 'apps');
    for (const [app, config] of Object.entries(configs)) {
      const others = Object.values(configs).filter((other) => other !== config).map((other) => other.databaseName);
      const sourceDir = join(root, app, 'src');
      for (const file of readdirSync(sourceDir).filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name))) {
        const source = readFileSync(join(sourceDir, file), 'utf8');
        for (const name of others) expect(source.includes(name), `${app}/src/${file} noemt ${name}`).toBe(false);
      }
    }
  });

  for (const [module, config] of Object.entries(newModules)) {
    it(`module ${module} noemt geen andere database en doet geen netwerkverzoeken`, () => {
      const dir = join(process.cwd(), 'apps', 'ecosystem', 'src', 'modules', module);
      const others = allNames.filter((name) => name !== config.databaseName);
      for (const file of readdirSync(dir).filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name))) {
        const source = readFileSync(join(dir, file), 'utf8');
        for (const name of others) expect(source.includes(name), `${module}/${file} noemt ${name}`).toBe(false);
        if (networkFiles[module]?.file === file) {
          expect(/XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//.test(source), `${module}/${file} praat alleen met de eigen route`).toBe(false);
          expect(source.includes(networkFiles[module]!.route)).toBe(true);
          continue;
        }
        expect(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(source), `${module}/${file} doet een netwerkverzoek`).toBe(false);
      }
    });
  }

  it('Kennis gebruikt de database van Groei (ADR 0023 § 3), noemt geen andere database en doet geen netwerkverzoeken', () => {
    const dir = join(process.cwd(), 'apps', 'ecosystem', 'src', 'modules', 'kennis');
    const others = allNames.filter((name) => name !== groeiConfig.databaseName);
    for (const file of readdirSync(dir).filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name))) {
      const source = readFileSync(join(dir, file), 'utf8');
      for (const name of others) expect(source.includes(name), `kennis/${file} noemt ${name}`).toBe(false);
      expect(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(source), `kennis/${file} doet een netwerkverzoek`).toBe(false);
    }
    expect(readFileSync(join(dir, 'KennisApp.tsx'), 'utf8')).toContain("from '../groei/storage'");
  });

  it('de coach van Sport (met gezondheidsgegevens) doet geen netwerkverzoeken (PR 15)', () => {
    for (const file of ['coach.ts', 'CoachPage.tsx']) {
      const source = readFileSync(join(process.cwd(), 'apps', 'sportapp', 'src', file), 'utf8');
      expect(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//.test(source), `sportapp/src/${file} doet een netwerkverzoek`).toBe(false);
    }
  });

  it('de lokale vault-lifecycle doet geen netwerkverzoeken en app gebruikt geen prototype-adapter (ADR 0021)', () => {
    const srcDir = join(process.cwd(), 'apps', 'ecosystem', 'src');
    for (const file of readdirSync(join(srcDir, 'vault')).filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name))) {
      const source = readFileSync(join(srcDir, 'vault', file), 'utf8');
      expect(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//.test(source), `vault/${file} doet een netwerkverzoek`).toBe(false);
      if (file !== 'localData.ts') {
        expect(/localStorage|indexedDB/.test(source), `vault/${file} bevat een onbedoelde opslagadapter`).toBe(false);
      }
    }
    // Alleen main.tsx laadt de kluis, en uitsluitend het toegangsscherm VaultEntry (VaultGate + optionele account-poort; P-6 stap 5, achter VITE_PE_VAULT).
    const appFiles = readdirSync(srcDir, { recursive: true, encoding: 'utf8' }).filter((name) => /\.(ts|tsx)$/.test(name) && !name.startsWith('vault') && !/\.test\./.test(name));
    for (const file of appFiles) {
      const imports = [...readFileSync(join(srcDir, file), 'utf8').matchAll(/(?:from |import\()['"]([./]*vault\/[^'"]+)['"]/g)].map((match) => match[1]);
      expect(imports.every((path) => file === 'main.tsx' && path === './vault/VaultEntry'), `${file} gebruikt de kluis buiten VaultEntry`).toBe(true);
    }
    // Het kluisscherm gebruikt geen sync-prototype of testserver.
    expect(/from ['"]\.\/sync['"]|MemoryServer/.test(readFileSync(join(srcDir, 'vault', 'VaultGate.tsx'), 'utf8'))).toBe(false);
  });

  it('herinneringen, dashboardgegevens en trainingsdagen lezen alleen en doen geen netwerkverzoeken (ADR 0022, PR 11)', () => {
    const files = [
      ...readdirSync(join(process.cwd(), 'apps', 'ecosystem', 'src', 'reminders')).filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)).map((name) => join('reminders', name)),
      join('dashboard', 'data.ts'),
      join('integrations', 'trainingDays.ts')
    ];
    for (const file of files) {
      const source = readFileSync(join(process.cwd(), 'apps', 'ecosystem', 'src', file), 'utf8');
      expect(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|Notification|serviceWorker|PushManager/.test(source), `${file} doet een netwerkverzoek of melding`).toBe(false);
      expect(/\.(put|delete|restore|clear)\(/.test(source), `${file} schrijft in een moduledatabase`).toBe(false);
    }
  });
});

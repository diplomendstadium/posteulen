#!/usr/bin/env node
/**
 * posteulen-cli – server administration commands (run as root or the service user).
 * Commands: setup, migrate, panel-migrate (v3.3.5), check, admin-init, admin-reset, bots-init, bots-reset, bots-export,
 * bots-import, caddyfile, backup, panel-backup (v3.3.5), tor-status (v0.9), report (v1.4.3), version,
 * schema-version.
 *
 * v3.3.5: panel-migrate, panel-backup, admin-* and bots-init/-reset work on the database of the
 * panel process. On servers only its user `posteulen-panel` can open it: run as the user of the app
 * they fail (`posteulen-cli` picks the right one).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { VERSION } from '@posteulen/shared/version.ts';
import { loadConfig } from './config.ts';
import { openDatabase, shareWithGroup } from './db/database.ts';
import { loadMigrations, migrate, schemaState } from './db/migrate.ts';
import { migratePanel, openPanelDatabase, panelSchemaCurrent } from './db/panel-db.ts';
import { createSecretsFileIfMissing, loadSecrets } from './secrets.ts';
import { verifySecretsFingerprint } from './app.ts';
import { generateCaddyfile } from './ops/caddyfile.ts';
import { adminExists, setInitialAdminPassword } from './admin/admin-auth.ts';
import { createContext } from './context.ts';
import { applyImport, exportBots, planImport } from './central/transfer.ts';
import { reportTorError, setTorStatus } from './ops/tor.ts';
import { logError } from './ops/error-log.ts';
import { setMaintenanceBackup } from './ops/maintenance.ts';

function fail(message: string): never {
  console.error(`Fehler: ${message}`);
  process.exit(1);
}

function configFromEnv() {
  try {
    return loadConfig({
      ...(process.env['POSTEULEN_TOR_ONLY'] === '1'
        ? {}
        : { POSTEULEN_DOMAIN: 'localhost.invalid' }),
      ...process.env,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

async function main(argv: string[]): Promise<void> {
  const [command, ...rest] = argv;
  switch (command) {
    case 'version':
      console.log(VERSION);
      return;

    case 'schema-version':
      console.log(loadMigrations().length);
      return;

    case 'setup': {
      const config = configFromEnv();
      const created = await createSecretsFileIfMissing(config.secretsFile);
      console.log(
        created
          ? `Geheimnis-Datei erzeugt: ${config.secretsFile}`
          : `Geheimnis-Datei vorhanden – unverändert: ${config.secretsFile}`,
      );
      return;
    }

    case 'migrate': {
      const config = configFromEnv();
      const secrets = loadSecrets(config.secretsFile);
      fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
      const db = openDatabase(config.databaseFile);
      if (config.env === 'production') shareWithGroup(config.databaseFile);
      try {
        const applied = migrate(db);
        await verifySecretsFingerprint(db, secrets);
        console.log(
          applied.length === 0
            ? 'Datenbank ist aktuell.'
            : `Migrationen ausgeführt: ${applied.join(', ')}`,
        );
      } finally {
        db.close();
      }
      return;
    }

    case 'panel-migrate': {
      // Before `migrate`: takes over the access data of a version before 3.3.5 (once only).
      const config = configFromEnv();
      const panelDb = openPanelDatabase(config);
      try {
        const db = openDatabase(config.databaseFile);
        try {
          const { applied, imported } = migratePanel(panelDb, db);
          console.log(
            applied.length === 0
              ? 'Datenbank der Verwaltung ist aktuell.'
              : `Migrationen der Verwaltung ausgeführt: ${applied.join(', ')}`,
          );
          if (imported) console.log('Zugänge der Verwaltung aus der Spieldatenbank übernommen.');
        } finally {
          db.close();
        }
      } finally {
        panelDb.close();
      }
      return;
    }

    case 'check': {
      const config = configFromEnv();
      const secrets = loadSecrets(config.secretsFile);
      if (!fs.existsSync(config.databaseFile)) fail(`Datenbank fehlt: ${config.databaseFile}`);
      const db = openDatabase(config.databaseFile);
      try {
        const state = schemaState(db, loadMigrations());
        if (state.kind !== 'current') fail(`Schema-Stand: ${JSON.stringify(state)}`);
        await verifySecretsFingerprint(db, secrets);
        console.log(`OK – Version ${VERSION}, Schema ${state.version}`);
      } finally {
        db.close();
      }
      return;
    }

    case 'admin-init':
    case 'admin-reset': {
      // admin-init: only if no administrator exists yet (install); admin-reset: always (SPEC 13).
      const config = configFromEnv();
      const secrets = loadSecrets(config.secretsFile);
      const db = openPanelDatabase(config);
      try {
        if (!panelSchemaCurrent(db)) fail('Bitte zuerst „posteulen-cli migrate“ ausführen.');
        if (command === 'admin-init' && adminExists(db)) {
          console.log('Adminzugang vorhanden – unverändert.');
          return;
        }
        const password = await setInitialAdminPassword(db, secrets.opaqueServerSetup);
        console.log(`ADMIN-ERSTPASSWORT: ${password}`);
        console.log('Es wird nur jetzt angezeigt. Beim ersten Login muss es geändert werden.');
      } finally {
        db.close();
      }
      return;
    }

    case 'bots-init':
    case 'bots-reset': {
      // v0.8: own password of the bots control centre – created once (install or the first update
      // with the control centre), never again on later updates; bots-reset always (SPEC 10.12).
      const config = configFromEnv();
      const secrets = loadSecrets(config.secretsFile);
      const db = openPanelDatabase(config);
      try {
        if (!panelSchemaCurrent(db)) fail('Bitte zuerst „posteulen-cli migrate“ ausführen.');
        if (command === 'bots-init' && adminExists(db, 'bots_admin')) {
          console.log('Zugang zum Bots-Kontrollzentrum vorhanden – unverändert.');
          return;
        }
        const password = await setInitialAdminPassword(db, secrets.opaqueServerSetup, 'bots_admin');
        console.log(`BOTS-ERSTPASSWORT: ${password}`);
        console.log('Es wird nur jetzt angezeigt. Beim ersten Login muss es geändert werden.');
      } finally {
        db.close();
      }
      return;
    }

    case 'bots-export':
    case 'bots-import': {
      // v0.8: bot definitions and events with pictures as a ZIP file (SPEC Anhang S) – daily into
      // the backup folder; the import restores them on a new server (adds, never overwrites).
      const { values } = parseArgs({
        args: rest,
        options: {
          out: { type: 'string' },
          file: { type: 'string' },
          apply: { type: 'boolean', default: false },
        },
      });
      const config = configFromEnv();
      const secrets = loadSecrets(config.secretsFile);
      const db = openDatabase(config.databaseFile);
      // A light context (no workers, no routes): the service may run at the same time.
      const app = { ctx: await createContext(config, db, secrets) };
      try {
        if (schemaState(db, loadMigrations()).kind !== 'current')
          fail('Bitte zuerst „posteulen-cli migrate“ ausführen.');
        if (command === 'bots-export') {
          if (!values.out) fail('--out fehlt');
          const out = path.resolve(values.out);
          if (fs.existsSync(out)) fail(`Zieldatei existiert bereits: ${out}`);
          fs.writeFileSync(out, exportBots(app.ctx), { mode: 0o600 });
          console.log(out);
        } else {
          if (!values.file) fail('--file fehlt');
          const zip = fs.readFileSync(path.resolve(values.file));
          const plan = values.apply ? await applyImport(app.ctx, zip) : planImport(app.ctx, zip);
          for (const bot of plan.bots) {
            const events = bot.events.reduce<Record<string, number>>((count, event) => {
              count[event.action] = (count[event.action] ?? 0) + 1;
              return count;
            }, {});
            console.log(
              `${bot.name}: ${{ new: 'neu (Entwurf)', merge: 'ergänzt', conflict: `übersprungen (${bot.conflict ?? 'Konflikt'})` }[bot.action]} – Events: ${events['planned'] ?? 0} geplant, ${events['past'] ?? 0} ins Archiv, ${events['skip'] ?? 0} übersprungen`,
            );
          }
          console.log(
            values.apply
              ? 'Import abgeschlossen.'
              : 'Nur Vorschau – nichts geändert. Zum Importieren „--apply“ anhängen.',
          );
        }
      } finally {
        db.close();
      }
      return;
    }

    case 'caddyfile': {
      const { values } = parseArgs({
        args: rest,
        options: {
          domain: { type: 'string' },
          'test-mode': { type: 'boolean', default: false },
          'web-root': { type: 'string', default: '/opt/posteulen/current/web/dist' },
          'admin-root': { type: 'string', default: '/opt/posteulen/current/admin/dist' },
          'bots-root': { type: 'string', default: '/opt/posteulen/current/bots/dist' },
          'local-dir': { type: 'string', default: '/etc/posteulen/local' },
          // v0.9 (SPEC 16.5)
          www: { type: 'boolean', default: false },
          onion: { type: 'string' },
          'onion-active': { type: 'boolean', default: false },
          // v1.4: the onion sites of the admin panel and the bots control centre.
          'onion-admin': { type: 'string' },
          'onion-bots': { type: 'string' },
          // v3.3.4: a panel whose Tor switch is off answers only 503 there.
          'onion-admin-off': { type: 'boolean', default: false },
          'onion-bots-off': { type: 'boolean', default: false },
          // v1.4.2: only the onion sites (SPEC 16.6).
          'tor-only': { type: 'boolean', default: false },
          // v3.2.0: the backend's Unix sockets and Caddy's admin socket (SPEC 6, 16.2).
          'socket-dir': { type: 'string', default: '/run/posteulen' },
          // v3.3.5: the panels are a process of their own.
          'panel-socket-dir': { type: 'string', default: '/run/posteulen-panel' },
          'admin-socket': { type: 'string', default: '/run/caddy/admin.sock' },
        },
      });
      const torOnly = values['tor-only'];
      if (!values.domain && !torOnly) fail('--domain fehlt');
      if (torOnly && (!values.onion || !values['onion-admin'] || !values['onion-bots']))
        fail('--tor-only braucht --onion, --onion-admin und --onion-bots');
      const onion = values.onion
        ? { host: values.onion, listenPort: 3005, apiPort: 3004, active: values['onion-active'] }
        : undefined;
      const adminOnion = values['onion-admin']
        ? {
            host: values['onion-admin'],
            listenPort: 3006,
            apiPort: 3008,
            enabled: torOnly || !values['onion-admin-off'],
          }
        : undefined;
      const botsOnion = values['onion-bots']
        ? {
            host: values['onion-bots'],
            listenPort: 3007,
            apiPort: 3009,
            enabled: torOnly || !values['onion-bots-off'],
          }
        : undefined;
      process.stdout.write(
        generateCaddyfile({
          domain: values.domain ?? '',
          torOnly,
          testMode: values['test-mode'],
          webRoot: values['web-root'],
          adminRoot: values['admin-root'],
          botsRoot: values['bots-root'],
          localDir: values['local-dir'],
          userPort: 3001,
          adminPort: 3002,
          botsPort: 3003,
          socketDir: values['socket-dir'],
          panelSocketDir: values['panel-socket-dir'],
          adminSocket: values['admin-socket'],
          www: values.www,
          onion,
          adminOnion,
          botsOnion,
        }),
      );
      return;
    }

    case 'tor-status': {
      // v0.9 (SPEC 16.5): the server scripts report the state of Tor. „error“ also writes the
      // error log of the admin panel, „warning“ only the error log (state unchanged).
      const [state, ...more] = rest;
      const { values } = parseArgs({
        args: more,
        options: {
          what: { type: 'string', default: '' },
          cause: { type: 'string', default: '' },
          action: { type: 'string', default: '' },
        },
      });
      if (state !== 'ok' && state !== 'off' && state !== 'error' && state !== 'warning') {
        fail(
          'Aufruf: posteulen-cli tor-status <ok|off|error|warning> [--what … --cause … --action …]',
        );
      }
      const config = configFromEnv();
      if (!fs.existsSync(config.databaseFile)) fail(`Datenbank fehlt: ${config.databaseFile}`);
      const db = openDatabase(config.databaseFile);
      try {
        if (schemaState(db, loadMigrations()).kind !== 'current')
          fail('Bitte zuerst „posteulen-cli migrate“ ausführen.');
        const entry = {
          what: values.what || 'Der Tor-Dienst (Onion-Adresse) funktioniert nicht.',
          cause: values.cause || 'Unbekannt.',
          action: values.action || '„journalctl -u tor@posteulen -n 50“ auf dem Server ansehen.',
        };
        if (state === 'error') reportTorError(db, Date.now(), entry);
        else if (state === 'warning')
          logError(db, { component: 'Tor', severity: 'warning', ...entry }, Date.now());
        else setTorStatus(db, state, Date.now());
        console.log(`Tor-Status: ${state}`);
      } finally {
        db.close();
      }
      return;
    }

    case 'report': {
      // v1.4.3: the root helpers (automatic updates, blocklists) write the error log of the admin
      // panel (SPEC 13 item 7). Only fixed texts of the scripts, never personal data.
      const { values } = parseArgs({
        args: rest,
        options: {
          component: { type: 'string', default: '' },
          severity: { type: 'string', default: 'warning' },
          what: { type: 'string', default: '' },
          cause: { type: 'string', default: '' },
          action: { type: 'string', default: '' },
        },
      });
      const severity = values.severity;
      if (
        (severity !== 'info' && severity !== 'warning' && severity !== 'error') ||
        values.component === '' ||
        values.what === ''
      ) {
        fail(
          'Aufruf: posteulen-cli report --component … --severity <info|warning|error> --what … [--cause … --action …]',
        );
      }
      const config = configFromEnv();
      if (!fs.existsSync(config.databaseFile)) fail(`Datenbank fehlt: ${config.databaseFile}`);
      const db = openDatabase(config.databaseFile);
      try {
        if (schemaState(db, loadMigrations()).kind !== 'current')
          fail('Bitte zuerst „posteulen-cli migrate“ ausführen.');
        const clip = (text: string): string => Array.from(text).slice(0, 500).join('');
        logError(
          db,
          {
            component: clip(values.component),
            severity,
            what: clip(values.what),
            cause: clip(values.cause || 'Unbekannt.'),
            action: clip(values.action || '–'),
          },
          Date.now(),
        );
        console.log('Eingetragen.');
      } finally {
        db.close();
      }
      return;
    }

    case 'maintenance-backup': {
      // v2.0.2: backup.sh reports the backup at the start of a maintenance (SPEC 13 item 17).
      const [state] = rest;
      if (state !== 'ok' && state !== 'failed')
        fail('Aufruf: posteulen-cli maintenance-backup <ok|failed>');
      const config = configFromEnv();
      if (!fs.existsSync(config.databaseFile)) fail(`Datenbank fehlt: ${config.databaseFile}`);
      const db = openDatabase(config.databaseFile);
      try {
        if (schemaState(db, loadMigrations()).kind !== 'current')
          fail('Bitte zuerst „posteulen-cli migrate“ ausführen.');
        const changed = setMaintenanceBackup(db, state, Date.now());
        console.log(changed ? `Sicherung der Wartung: ${state}` : 'Keine Sicherung angefordert.');
      } finally {
        db.close();
      }
      return;
    }

    case 'backup':
    case 'panel-backup': {
      const { values } = parseArgs({ args: rest, options: { out: { type: 'string' } } });
      if (!values.out) fail('--out fehlt');
      const out = path.resolve(values.out);
      if (fs.existsSync(out)) fail(`Zieldatei existiert bereits: ${out}`);
      const config = configFromEnv();
      const db =
        command === 'backup' ? openDatabase(config.databaseFile) : openPanelDatabase(config);
      try {
        db.raw.prepare('VACUUM INTO ?').run(out);
      } finally {
        db.close();
      }
      fs.chmodSync(out, 0o600);
      console.log(out);
      return;
    }

    default:
      console.error(
        'Aufruf: posteulen-cli <setup|migrate|panel-migrate|check|admin-init|admin-reset|bots-init|bots-reset|bots-export|bots-import|caddyfile|backup|panel-backup|maintenance-backup|tor-status|version|schema-version>',
      );
      process.exit(2);
  }
}

main(process.argv.slice(2)).catch((error: unknown) =>
  fail(error instanceof Error ? error.message : String(error)),
);

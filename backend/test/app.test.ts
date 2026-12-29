import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp, StartupError } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db/database.ts';
import { createSecretsFileIfMissing } from '../src/secrets.ts';
import { generateCaddyfile } from '../src/ops/caddyfile.ts';
import { CSP_APP, CSP_APP_LIVE } from '@posteulen/shared/security/headers.ts';
import { tempDir } from './helpers.ts';

async function setup(env: 'production' | 'test' = 'test') {
  const dir = tempDir();
  const secretsFile = path.join(dir, 'secrets.json');
  await createSecretsFileIfMissing(secretsFile);
  const config = loadConfig({
    POSTEULEN_ENV: env,
    POSTEULEN_DATA_DIR: path.join(dir, 'data'),
    POSTEULEN_SECRETS_FILE: secretsFile,
    POSTEULEN_DOMAIN: 'posteulen.test',
  });
  return { dir, secretsFile, config };
}

describe('startup checks (SPEC 16.3, SPEC Anhang L.7)', () => {
  it('refuses to start in production with pending migrations', async () => {
    const { config } = await setup('production');
    await expect(createApp(config)).rejects.toThrow(/posteulen-cli migrate/);
  });

  it('refuses a database with a newer schema', async () => {
    const { config } = await setup();
    fs.mkdirSync(config.dataDir, { recursive: true });
    const db = openDatabase(config.databaseFile);
    db.exec('PRAGMA user_version = 999');
    db.close();
    await expect(createApp(config)).rejects.toThrow(StartupError);
  });

  it('notices a secrets file that does not belong to the database', async () => {
    const { config, secretsFile } = await setup();
    const app = await createApp(config);
    await app.close();
    fs.unlinkSync(secretsFile);
    await createSecretsFileIfMissing(secretsFile);
    await expect(createApp(config)).rejects.toThrow(/passt nicht zu dieser Datenbank/);
  });
});

describe('config', () => {
  it('derives both origins from the domain', () => {
    const config = loadConfig({ POSTEULEN_DOMAIN: 'posteulen.de' });
    expect(config.userOrigin).toBe('https://posteulen.de');
    expect(config.adminOrigin).toBe('https://admin.posteulen.de');
    expect(config.host).toBe('127.0.0.1');
    expect(config.env).toBe('production');
  });

  it('rejects invalid values', () => {
    expect(() => loadConfig({})).toThrow(/POSTEULEN_DOMAIN/);
    expect(() => loadConfig({ POSTEULEN_DOMAIN: 'bad domain' })).toThrow();
    expect(() => loadConfig({ POSTEULEN_DOMAIN: 'a.de', POSTEULEN_ENV: 'x' })).toThrow();
    expect(() => loadConfig({ POSTEULEN_DOMAIN: 'a.de', POSTEULEN_USER_PORT: '0' })).toThrow();
  });
});

describe('Caddyfile (SPEC 2.2, 16.2)', () => {
  const options = {
    domain: 'posteulen.de',
    testMode: false,
    webRoot: '/opt/posteulen/current/web/dist',
    adminRoot: '/opt/posteulen/current/admin/dist',
    botsRoot: '/opt/posteulen/current/bots/dist',
    localDir: '/etc/posteulen/local',
    userPort: 3001,
    adminPort: 3002,
    botsPort: 3003,
  };

  it('serves all three hosts (v0.8: bots.<domain>) with security headers and without access log or IPs', () => {
    const caddyfile = generateCaddyfile(options);
    expect(caddyfile).toContain('posteulen.de {');
    expect(caddyfile).toContain('admin.posteulen.de {');
    expect(caddyfile).toContain('reverse_proxy 127.0.0.1:3001');
    expect(caddyfile).toContain('reverse_proxy 127.0.0.1:3002');
    expect(caddyfile).toContain('bots.posteulen.de {');
    expect(caddyfile).toContain('reverse_proxy 127.0.0.1:3003');
    expect(caddyfile).toContain('import /etc/posteulen/local/bots-*.caddy');
    expect(caddyfile).toContain(CSP_APP);
    // v3.0: the live view only on the players' web address (SPEC 8.14), not on admin or bots.
    const sites = caddyfile.split(/\n(?=\S)/);
    const web = sites.find((block) => block.startsWith('posteulen.de {')) ?? '';
    expect(web).toContain(CSP_APP_LIVE);
    for (const block of sites.filter((b) => /^(admin|bots)\./.test(b))) {
      expect(block).toContain(CSP_APP);
      expect(block).not.toContain('geodatenzentrum');
    }
    // Twice in that one site: its built files and its pages.
    expect(caddyfile.match(/geodatenzentrum/g)).toHaveLength(2);
    // A built file that is gone answers 404 and is never kept, on all three sites (SPEC 6).
    for (const block of sites.filter((b) => /^(admin\.|bots\.)?posteulen\.de \{/.test(b))) {
      const built = /\n(\t+)handle \/assets\/\* \{.*?\n\1\}/s.exec(block)?.[0] ?? '';
      expect(built).toMatch(/@gone not file\n\t+header @gone Cache-Control "no-store"/);
      expect(built).toContain('respond @gone 404');
      expect(built).not.toContain('index.html');
    }
    expect(caddyfile).toContain('Strict-Transport-Security');
    expect(caddyfile).toContain('request>remote_ip delete');
    expect(caddyfile).toContain('request>client_ip delete');
    expect(caddyfile).toContain('exclude http.log.access http.stdlib');
    expect(caddyfile).not.toMatch(/^\s*log\s*$/m);
    expect(caddyfile).toContain('import /etc/posteulen/local/admin-*.caddy');
    expect(caddyfile).not.toContain('tls internal');
  });

  it('uses the internal CA in test mode', () => {
    expect(generateCaddyfile({ ...options, testMode: true })).toContain('tls internal');
  });

  it('rejects injection through domain or paths', () => {
    expect(() => generateCaddyfile({ ...options, domain: 'a.de {\n}' })).toThrow();
    expect(() => generateCaddyfile({ ...options, webRoot: '/x y' })).toThrow();
  });
});

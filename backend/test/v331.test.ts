/**
 * Version 3.3.1: the order of one's own owls as a setting of the account (SPEC 8.10) – stored,
 * in the profile, applied by the server to the owl choice (own before loan owls) – and the
 * protection against access by the server provider in the scripts (SPEC 16.2).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  borrowOwl,
  buyOwl,
  couple,
  HAMBURG,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';
import { tempDir } from './helpers.ts';
import { sortByOwlOrder } from '../src/owls/order.ts';

const REPO = path.resolve(import.meta.dirname, '../..');

describe('order of one’s own owls (v3.3.1, SPEC 8.10)', () => {
  let app: TestApp;
  let anna: Person;
  let ben: Person;

  beforeEach(async () => {
    app = await testApp();
    anna = await person(app, 'Anna');
    ben = await person(app, 'Ben', HAMBURG);
    withoutBots(app);
    await couple(anna, ben);
  });
  afterEach(async () => {
    await app.close();
  });

  const profile = async () =>
    (await anna.agent.json<{ profile: { owlOrder: string } }>('GET', '/api/sync')).body.profile;
  const choiceIds = async () =>
    (
      await anna.agent.json<{ owls: { id: string; offer?: boolean }[] }>(
        'POST',
        '/api/flights/preview',
        { recipients: [ben.id] },
      )
    ).body.owls
      .filter((owl) => !owl.offer)
      .map((owl) => owl.id);

  it('is the standard for every account and changes only to a known order', async () => {
    expect((await profile()).owlOrder).toBe('seniority');
    const changed = await anna.agent.json<{ profile: { owlOrder: string } }>(
      'PATCH',
      '/api/account/owls',
      { order: 'swift' },
    );
    expect(changed.status).toBe(200);
    expect(changed.body.profile.owlOrder).toBe('swift');
    expect((await profile()).owlOrder).toBe('swift');
    for (const body of [{ order: 'kaputt' }, {}, { order: 'lore', extra: 1 }]) {
      const refused = await anna.agent.json('PATCH', '/api/account/owls', body);
      expect(refused.status).toBe(400);
    }
    // A value the server does not know (e.g. from a later version) counts as the standard.
    app.db.run("UPDATE users SET owl_order = 'irgendwann' WHERE id = ?", anna.id);
    expect((await profile()).owlOrder).toBe('seniority');
    // Only for oneself, and only signed in.
    const ben0 = await ben.agent.json<{ profile: { owlOrder: string } }>('GET', '/api/sync');
    expect(ben0.body.profile.owlOrder).toBe('seniority');
  });

  it('the owl choice follows the order, own owls before loan owls', async () => {
    setGold(app, anna, 5000);
    const phoenix = await buyOwl(app, anna, 'phoenix', 'Fawkes');
    const tawny = await buyOwl(app, anna, 'waldkauz', 'Wanda');
    const hawk = await buyOwl(app, anna, 'sperbereule', 'Hedda');
    const loan = await borrowOwl(anna);
    // Bought within the same moment of the test clock: the acquisition order made explicit.
    for (const [index, id] of [phoenix, tawny, hawk].entries())
      app.db.run('UPDATE owls SET created_at = created_at + ? WHERE id = ?', index, id);
    app.db.run("UPDATE owls SET sex = 'm' WHERE id = ?", phoenix);
    app.db.run("UPDATE owls SET sex = 'f', motivation = 12 WHERE id IN (?, ?)", tawny, hawk);
    // Standard: by acquisition.
    expect(await choiceIds()).toEqual([phoenix, tawny, hawk, loan]);
    await anna.agent.json('PATCH', '/api/account/owls', { order: 'lore' });
    expect(await choiceIds()).toEqual([tawny, hawk, phoenix, loan]);
    await anna.agent.json('PATCH', '/api/account/owls', { order: 'gentlemen' });
    expect(await choiceIds()).toEqual([phoenix, hawk, tawny, loan]);
    await anna.agent.json('PATCH', '/api/account/owls', { order: 'swift' });
    // Phönix 4.0 × 10, Sperbereule 2.0 × 12, Waldkauz 1.0 × 12.
    expect(await choiceIds()).toEqual([phoenix, hawk, tawny, loan]);
    app.db.run('UPDATE owls SET motivation = 8 WHERE id = ?', hawk);
    app.db.run('UPDATE owls SET motivation = 12 WHERE id = ?', tawny);
    app.db.run("UPDATE owls SET species = 'virginiauhu' WHERE id = ?", tawny);
    // Virginiauhu 2.6 × 12 = 31.2 before Sperbereule 2.0 × 8 = 16.
    expect(await choiceIds()).toEqual([phoenix, tawny, hawk, loan]);
  });

  it('sorts rows of any list within each kind, the standard unchanged', () => {
    const rows = [
      {
        kind: 'loan' as const,
        name: 'A',
        species: 'waldkauz',
        sex: 'f' as const,
        motivation: 10,
        is_chick: 0,
      },
      {
        kind: 'own' as const,
        name: 'Z',
        species: 'phoenix',
        sex: 'm' as const,
        motivation: 10,
        is_chick: 0,
      },
      {
        kind: 'own' as const,
        name: 'B',
        species: 'waldkauz',
        sex: 'm' as const,
        motivation: 10,
        is_chick: 0,
      },
    ];
    expect(sortByOwlOrder(app.ctx, anna.id, rows)).toEqual(rows);
    app.db.run("UPDATE users SET owl_order = 'lore' WHERE id = ?", anna.id);
    expect(sortByOwlOrder(app.ctx, anna.id, rows).map((row) => row.name)).toEqual(['B', 'Z', 'A']);
  });
});

describe('protection against access by the server provider (v3.3.1, SPEC 16.2)', () => {
  // Runs hoster_protection in its own user and mount namespace over an empty /etc, with stubs
  // for dpkg-query, apt-get and systemctl – nothing touches the machine running the tests.
  const userns = spawnSync('unshare', ['-rm', 'true']).status === 0;

  function protect(options: { agent: boolean; cloud: boolean; purgeFails?: boolean }) {
    const dir = tempDir();
    const bin = path.join(dir, 'bin');
    fs.mkdirSync(bin);
    const stub = (name: string, body: string) =>
      fs.writeFileSync(path.join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o755 });
    stub('dpkg-query', options.agent ? 'printf installed' : 'exit 1');
    stub('apt-get', `echo "apt-get $*" >>"${dir}/log"; exit ${options.purgeFails ? 1 : 0}`);
    stub(
      'systemctl',
      `echo "systemctl $*" >>"${dir}/log"; [[ $1 == mask ]] && ln -s /dev/null "/etc/systemd/system/$2"; exit 0`,
    );
    const script = [
      'set -euo pipefail',
      'mount -t tmpfs none /etc',
      'mount -t tmpfs none /run',
      'mkdir -p /etc/systemd/system',
      options.cloud ? 'mkdir -p /etc/cloud' : ':',
      `source "${REPO}/deploy/lib.sh"`,
      'hoster_protection',
      'hoster_protection', // idempotent
      `readlink /etc/systemd/system/qemu-guest-agent.service >"${dir}/mask" || true`,
      `cat /etc/cloud/cloud-init.disabled >"${dir}/cloud" 2>/dev/null || true`,
      `cat "$PE_NOTICES" >"${dir}/notices" 2>/dev/null || true`,
    ].join('\n');
    const run = spawnSync('unshare', ['-rm', 'bash', '-c', script], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env['PATH'] ?? ''}` },
    });
    const read = (name: string) =>
      fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), 'utf8') : '';
    const result = {
      status: run.status,
      log: read('log'),
      mask: read('mask').trim(),
      cloud: read('cloud'),
      notices: read('notices'),
    };
    fs.rmSync(dir, { recursive: true, force: true });
    return result;
  }

  it.skipIf(!userns)('removes the guest agent, masks it and switches cloud-init off', () => {
    const done = protect({ agent: true, cloud: true });
    expect(done.status).toBe(0);
    expect(done.log).toContain('apt-get purge -y -qq qemu-guest-agent');
    expect(done.mask).toBe('/dev/null');
    // Masked once, not again on the second run.
    expect(done.log.match(/systemctl mask/g)).toHaveLength(1);
    expect(done.cloud).toContain('cloud-init');
    expect(done.notices).toBe('');
  });

  it.skipIf(!userns)('does nothing harmful on a machine without both (e.g. a Raspberry Pi)', () => {
    const done = protect({ agent: false, cloud: false });
    expect(done.status).toBe(0);
    expect(done.log).not.toContain('apt-get');
    expect(done.cloud).toBe('');
    // The mask keeps a later installation of the package from starting the agent.
    expect(done.mask).toBe('/dev/null');
  });

  it.skipIf(!userns)('a failed removal is only a notice, never an abort', () => {
    const done = protect({ agent: true, cloud: false, purgeFails: true });
    expect(done.status).toBe(0);
    expect(done.notices).toContain('QEMU-Gastagent');
  });

  it('runs on every installation and every update', () => {
    const install = fs.readFileSync(path.join(REPO, 'deploy/install.sh'), 'utf8');
    const steps = fs.readFileSync(path.join(REPO, 'deploy/update-steps.sh'), 'utf8');
    expect(install).toMatch(/^hoster_protection$/m);
    expect(steps).toMatch(/^hoster_protection$/m);
  });

  it('the check for signs of intrusion accepts only the mask of the guest agent', () => {
    const own = (file: string) =>
      spawnSync(
        'bash',
        [
          '-c',
          `source "$1/deploy/server-check.sh" 2>/dev/null; ioc_own_file "$2"`,
          '_',
          REPO,
          file,
        ],
        { encoding: 'utf8' },
      ).status === 0;
    // The machine running the tests has no such link: the rule wants a link to /dev/null.
    const link = '/etc/systemd/system/qemu-guest-agent.service';
    expect(own(link)).toBe(fs.existsSync(link) && fs.readlinkSync(link) === '/dev/null');
    expect(own('/etc/systemd/system/ufw.service')).toBe(false);
  });
});

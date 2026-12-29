/**
 * Admin API (SPEC 13). Never offers user lists or letters; the only change to accounts is the
 * privilege for players the admin names (v1.3.1, SPEC 9.1.7).
 */
import * as v from 'valibot';
import type { FastifyInstance } from 'fastify';
import { ACCOUNT, TIME } from '@posteulen/shared/constants.ts';
import {
  ErrorLogUpdate,
  RegistrationModeUpdate,
  StorageUpdate,
  TorUpdate,
} from '@posteulen/shared/schemas/auth.ts';
import { setStorageLimits, validLimits } from '../ops/storage.ts';
import { Id } from '@posteulen/shared/schemas/common.ts';
import type { Context } from '../context.ts';
import { HttpError, parse, emptyBody } from '../http/errors.ts';
import { logError } from '../ops/error-log.ts';
import { createInvite, getRegistrationMode, listInvites, setRegistrationMode } from './settings.ts';
import { createVoucher, listVouchers } from './vouchers.ts';
import { listFeedback } from './feedback.ts';
import {
  PrivilegeGrant,
  PrivilegeRevoke,
  VoucherCreate,
} from '@posteulen/shared/schemas/vouchers.ts';
import { grantPrivilege, listPrivileged, revokePrivilege } from '../gold/privilege.ts';
import { registerAdminOperations } from './operations.ts';
import { registerMaintenanceAdminRoutes } from '../ops/maintenance-routes.ts';
import { registerPanelAuth } from './panel-auth.ts';
import { setPanelTorEnabled, setTorEnabled, torOverview } from '../ops/tor.ts';
import { serverLoad } from './server-load.ts';
import { readSmall, serverInfo, setAutoUpdate, setOsvCheck } from './server-info.ts';
import { acceptFindings } from '../ops/ioc.ts';
import { grantAdminInfo, listAdminInfo, revokeAdminInfo } from './admin-info.ts';
import { casesOf, errorLogText, reportsOf, reportText } from '../letters/diagnosis.ts';
import { pruneErrorLog } from '../ops/error-log.ts';

/** v1.4.3: the switch of the nightly automatic updates (SPEC 13 item 13, 16.3). */
const AutoUpdate = v.strictObject({ enabled: v.boolean() });
const IocAccept = v.strictObject({
  ids: v.pipe(
    v.array(v.pipe(v.string(), v.regex(/^[0-9a-f]{12}$/))),
    v.minLength(1),
    v.maxLength(100),
  ),
});

/** Error log IDs are positive integers in decimal notation (no `1e2`, no signs). */
const ErrorLogId = v.pipe(v.string(), v.regex(/^[1-9][0-9]{0,14}$/));

export function registerAdminRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = registerPanelAuth(app, ctx, {
    key: 'admin',
    origin: ctx.config.adminOrigin,
    torOrigin: ctx.config.adminTorOrigin,
    cookie: 'pe_admin',
    table: 'admin',
    sessions: 'admin_sessions',
    idleMs: ACCOUNT.ADMIN_SESSION_IDLE_MINUTES * TIME.MINUTE,
    attemptKind: 'admin',
    reauthKind: 'admin-reauth',
  });

  registerAdminOperations(app, ctx, authenticated);
  // v2.0.2: the maintenance mode (SPEC 13 item 17).
  registerMaintenanceAdminRoutes(app, ctx, authenticated);

  // ── Server-Dashboard (v1.2.1, SPEC 13 item 13): grobe Auslastung, keine Spielerdaten ──
  app.get('/api/server-load', { preHandler: authenticated }, async () =>
    serverLoad(ctx.config.serverLoadFile, ctx.config.dataDir, ctx.now()),
  );

  // ── Server der Instanz (v1.4.3): Laufzeit, Updates, Blocklisten, automatische Updates ──
  app.get('/api/server-info', { preHandler: authenticated }, async () => serverInfo(ctx));

  app.put('/api/settings/auto-update', { preHandler: authenticated }, async (request) => {
    const body = parse(AutoUpdate, request.body);
    setAutoUpdate(ctx, body.enabled);
    return serverInfo(ctx);
  });

  // v1.5.3: the daily check at osv.dev (default on); off, the panel says „nicht geprüft“.
  app.put('/api/settings/osv', { preHandler: authenticated }, async (request) => {
    const body = parse(AutoUpdate, request.body);
    setOsvCheck(ctx, body.enabled);
    return serverInfo(ctx);
  });

  // v2.0.1: „Ist in Ordnung“ – the shown signs of an intrusion become part of the baseline.
  app.post('/api/server-info/ioc-accept', { preHandler: authenticated }, async (request) => {
    const body = parse(IocAccept, request.body);
    try {
      acceptFindings(ctx.config.iocFile, ctx.config.iocAcceptFile, body.ids, readSmall);
    } catch (error) {
      logError(
        ctx.db,
        {
          component: 'Einbruchsspuren',
          severity: 'error',
          what: 'Die bestätigten Funde konnten nicht an den Server weitergegeben werden.',
          cause: error instanceof Error ? error.message : 'Unbekannter Fehler.',
          action: `Rechte von ${ctx.config.panelDir} prüfen und erneut bestätigen.`,
        },
        ctx.now(),
      );
      throw new HttpError(503, 'internal');
    }
    return serverInfo(ctx);
  });

  // ── Registrierung und Einladungscodes (SPEC 13 item 3) ──
  app.get('/api/settings/registration', { preHandler: authenticated }, async () => ({
    mode: getRegistrationMode(ctx.db),
    // v1.4.2: open registration takes invite codes only while the disk is nearly full.
    storageFull: ctx.storage.status(ctx, ctx.now()).full,
  }));

  // ── Speicherplatz für die Datenbank (v1.4.2, SPEC 13 item 14) ──
  app.get('/api/settings/storage', { preHandler: authenticated }, async () => {
    const status = ctx.storage.status(ctx, ctx.now(), true);
    return { ...status.limits, full: status.full, low: status.low, freeBytes: status.freeBytes };
  });

  app.put('/api/settings/storage', { preHandler: authenticated }, async (request) => {
    const body = parse(StorageUpdate, request.body);
    const limits = { blockGb: body.blockGb, warnGb: body.warnGb };
    if (!validLimits(limits)) throw new HttpError(400, 'storage_limits_invalid');
    const now = ctx.now();
    setStorageLimits(ctx, limits, now);
    const status = ctx.storage.status(ctx, now);
    return { ...status.limits, full: status.full, low: status.low, freeBytes: status.freeBytes };
  });

  app.put('/api/settings/registration', { preHandler: authenticated }, async (request) => {
    const body = parse(RegistrationModeUpdate, request.body);
    setRegistrationMode(ctx.db, body.mode);
    return { mode: body.mode };
  });

  app.get('/api/invites', { preHandler: authenticated }, async () => ({
    invites: listInvites(ctx, ctx.now()),
  }));

  app.post('/api/invites', { preHandler: [authenticated, emptyBody] }, async () =>
    createInvite(ctx, ctx.now()),
  );

  app.delete('/api/invites/:id', { preHandler: [authenticated, emptyBody] }, async (request) => {
    const id = parse(Id, (request.params as { id?: unknown }).id);
    const result = ctx.db.run('DELETE FROM invite_codes WHERE id = ?', id);
    if (result.changes !== 1) throw new HttpError(404, 'not_found');
    return { ok: true };
  });

  // ── Gutscheine für Gold oder eine Eule (v0.7, SPEC 13) ──
  app.get('/api/vouchers', { preHandler: authenticated }, async () => ({
    vouchers: listVouchers(ctx, ctx.now()),
  }));

  app.post('/api/vouchers', { preHandler: authenticated }, async (request) =>
    createVoucher(ctx, parse(VoucherCreate, request.body), ctx.now()),
  );

  app.delete('/api/vouchers/:id', { preHandler: [authenticated, emptyBody] }, async (request) => {
    const id = parse(Id, (request.params as { id?: unknown }).id);
    const result = ctx.db.run('DELETE FROM vouchers WHERE id = ?', id);
    if (result.changes !== 1) throw new HttpError(404, 'not_found');
    return { ok: true };
  });

  // ── Privilegierte Spieler (v1.3.1, SPEC 9.1.7, 13): Gold ohne Ende, keine Grenzen beim Schenken ──
  app.get('/api/privileged', { preHandler: authenticated }, async () => ({
    players: listPrivileged(ctx, ctx.now()),
  }));

  app.post('/api/privileged', { preHandler: authenticated }, async (request) => {
    const body = parse(PrivilegeGrant, request.body);
    const now = ctx.now();
    const after: (() => void)[] = [];
    const entry = ctx.db.transaction(() =>
      grantPrivilege(ctx, body.name, body.until, now, (work) => after.push(work)),
    );
    for (const work of after) work();
    return entry;
  });

  app.post('/api/privileged/revoke', { preHandler: authenticated }, async (request) => {
    const body = parse(PrivilegeRevoke, request.body);
    const now = ctx.now();
    const after: (() => void)[] = [];
    ctx.db.transaction(() => revokePrivilege(ctx, body.name, now, (work) => after.push(work)));
    for (const work of after) work();
    return { ok: true };
  });

  // ── Admin-Info (v1.5.3, SPEC 13 item 16): bis zu drei Spieler bekommen Neuigkeiten ──
  app.get('/api/admin-info', { preHandler: authenticated }, async () => ({
    players: listAdminInfo(ctx, ctx.now()),
  }));

  app.post('/api/admin-info', { preHandler: authenticated }, async (request) => {
    const body = parse(PrivilegeGrant, request.body);
    const now = ctx.now();
    const after: (() => void)[] = [];
    const entry = ctx.db.transaction(() =>
      grantAdminInfo(ctx, body.name, body.until, now, (work) => after.push(work)),
    );
    for (const work of after) work();
    return entry;
  });

  app.post('/api/admin-info/revoke', { preHandler: authenticated }, async (request) => {
    const body = parse(PrivilegeRevoke, request.body);
    const now = ctx.now();
    const after: (() => void)[] = [];
    ctx.db.transaction(() => revokeAdminInfo(ctx, body.name, now, (work) => after.push(work)));
    for (const work of after) work();
    return { ok: true };
  });

  // ── Nachrichten der Nutzer (v0.7.1, SPEC 13): ohne Absender, 90 Tage ──
  app.get('/api/feedback', { preHandler: authenticated }, async () => ({
    messages: listFeedback(ctx, ctx.now()),
  }));

  app.delete('/api/feedback/:id', { preHandler: [authenticated, emptyBody] }, async (request) => {
    const id = parse(Id, (request.params as { id?: unknown }).id);
    const result = ctx.db.run('DELETE FROM feedback WHERE id = ?', id);
    if (result.changes !== 1) throw new HttpError(404, 'not_found');
    return { ok: true };
  });

  // ── Tor-Netz (v0.9, SPEC 13 item 9, 16.5) ──
  app.get('/api/settings/tor', { preHandler: authenticated }, async () => torOverview(ctx));

  app.put('/api/settings/tor', { preHandler: authenticated }, async (request) => {
    const body = parse(TorUpdate, request.body);
    // v1.4.2: switched off, a Tor-only instance could no longer be reached at all.
    if (ctx.config.torOnly) throw new HttpError(400, 'tor_only');
    if (body.enabled !== undefined) setTorEnabled(ctx, body.enabled);
    // v1.4: the onion sites of the admin panel and the bots control centre (SPEC 16.5).
    if (body.admin !== undefined) setPanelTorEnabled(ctx, 'admin', body.admin);
    if (body.bots !== undefined) setPanelTorEnabled(ctx, 'bots', body.bots);
    return torOverview(ctx);
  });

  // ── Fehlerprotokoll (SPEC 13 item 7) ──
  app.get('/api/errors', { preHandler: authenticated }, async () => {
    // v3.3.0: error reports run out 30 days after they arrived – never shown longer.
    pruneErrorLog(ctx.db, ctx.now());
    const rows = ctx.db.all<{
      id: number;
      at: number;
      component: string;
      severity: string;
      what: string;
      cause: string;
      action: string;
      read: number;
      count: number;
      last_at: number | null;
      diagnosis: number;
    }>(
      `SELECT id, at, component, severity, what, cause, action, read, count, last_at, diagnosis
         FROM error_log ORDER BY COALESCE(last_at, at) DESC LIMIT 500`,
    );
    const withReports = rows.filter((row) => row.diagnosis === 1).map((row) => row.id);
    const reports = reportsOf(ctx.db, withReports);
    const cases = casesOf(ctx.db, withReports);
    return {
      // v0.6.1: merged entries carry how often and when last (SPEC 13 item 7).
      entries: rows.map(({ last_at: lastAt, diagnosis, ...row }) => ({
        ...row,
        read: row.read === 1,
        lastAt: lastAt ?? row.at,
        // v3.3.0: the voluntary error reports of this entry (none left: run out after 30 days).
        ...(diagnosis === 1
          ? {
              diagnosis: {
                caseId: cases.get(row.id) ?? null,
                reports: (reports.get(row.id) ?? []).map((report) => ({
                  ...report,
                  text: reportText(cases.get(row.id) ?? '?', report),
                })),
              },
            }
          : {}),
      })),
    };
  });

  /** v3.3.0: every entry with every report as plain text, whatever the panel shows. */
  app.get('/api/errors/export', { preHandler: authenticated }, async () => ({
    text: errorLogText(ctx.db, ctx.now()),
  }));

  app.patch('/api/errors/:id', { preHandler: authenticated }, async (request) => {
    parse(ErrorLogUpdate, request.body);
    const id = Number(parse(ErrorLogId, (request.params as { id?: unknown }).id));
    if (ctx.db.run('UPDATE error_log SET read = 1 WHERE id = ?', id).changes !== 1)
      throw new HttpError(404, 'not_found');
    return { ok: true };
  });

  app.delete('/api/errors/:id', { preHandler: [authenticated, emptyBody] }, async (request) => {
    const id = Number(parse(ErrorLogId, (request.params as { id?: unknown }).id));
    if (ctx.db.run('DELETE FROM error_log WHERE id = ?', id).changes !== 1)
      throw new HttpError(404, 'not_found');
    return { ok: true };
  });
}

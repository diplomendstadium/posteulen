/**
 * v3.3.0: voluntary error reports for letters that cannot be shown (SPEC 8.4.2, 13 item 7).
 *
 * Only the sender or the recipient of a letter may report it, each once – also after reload,
 * on another device, in parallel or after the report was deleted (a flag on the letter, set in
 * one statement). The report is checked field by field (`DiagnosisData`) and kept with a
 * pseudonymous case ID: an HMAC of the letter ID with a key of the server, the same for both
 * sides of one letter and unrelated between letters. Letter, account and contact IDs are never
 * stored with it. Each report goes 30 days after it arrived; deleting the entry of the error log
 * deletes its reports. The automatic report of unreadable letters stays as it is.
 */
import type { FastifyInstance } from 'fastify';
import { TIME } from '@posteulen/shared/constants.ts';
import { SERVER_CONTEXTS } from '@posteulen/shared/crypto/contexts.ts';
import {
  CAUSES,
  DIAGNOSIS,
  DiagnosisData,
  DiagnosisSend,
  diagnosisLines,
  type Cause,
} from '@posteulen/shared/diagnosis.ts';
import { Id } from '@posteulen/shared/schemas/common.ts';
import { VERSION } from '@posteulen/shared/version.ts';
import * as v from 'valibot';
import { sendAdminInfo } from '../admin/admin-info-store.ts';
import { requireUser, userCookieSpec, userOf } from '../auth/sessions.ts';
import type { Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { HttpError, parse } from '../http/errors.ts';
import { pruneErrorLog } from '../ops/error-log.ts';
import { deriveServerKey } from '../secrets.ts';
import { hmac, utcDay } from '../security/ids.ts';
import { accountClientKey } from '../security/ip.ts';

/** German, like every technical entry of the error log. */
const CAUSE_TEXTS: Record<Cause, string> = {
  missing_keys: 'Für die Gegenseite lagen auf dem Gerät keine Schlüssel im Kontakt-Tresor vor.',
  incomplete_sync: 'Der Kontakt-Tresor war auf dem Gerät nicht vollständig abgeglichen.',
  missing_local_data: 'Die eigenen Schlüssel waren auf dem Gerät nicht verfügbar.',
  decryption: 'Der Brief ließ sich mit den Schlüsseln des Geräts nicht entschlüsseln.',
  signature: 'Die Signatur passte zu keinem bekannten Schlüssel des Absenders.',
  metadata: 'Die signierten Angaben des Briefs passten nicht zu denen des Servers.',
  format: 'Der entschlüsselte Inhalt hatte ein unerwartetes Format.',
  length: 'Die Länge passte nicht zum Pergament.',
  mapping: 'Absender oder Empfänger passten nicht zu diesem Konto oder Gespräch.',
  missing_server_data: 'In der Antwort des Servers fehlten Teile des Briefs.',
  unexpected_plaintext: 'Der Server lieferte einen unverschlüsselten Brief, wo keiner sein darf.',
  unknown: 'Unbekannte Ursache.',
};

const WHAT = 'Freiwilliger Fehlerbericht: Ein Gerät konnte einen Brief nicht anzeigen.';
const ACTION =
  'Den ausführlichen Bericht im Adminpanel beim Eintrag aufklappen (beide Seiten eines Briefs stehen nebeneinander). Die Hinweise dort sind Vermutungen, keine sicheren Befunde. Der Bericht wird 30 Tage nach Eingang automatisch gelöscht.';

/** The case ID of a letter: 10 characters of an HMAC, as XXXXX-XXXXX (no letter ID in it). */
export async function caseIdOf(ctx: Context, letterId: string): Promise<string> {
  const key = await deriveServerKey(ctx.secrets, SERVER_CONTEXTS.DIAGNOSIS_CASE);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = hmac(key, letterId);
  let text = '';
  for (const byte of bytes.subarray(0, 10)) text += alphabet[byte % alphabet.length];
  return `${text.slice(0, 5)}-${text.slice(5)}`;
}

export interface StoredReport {
  readonly role: 'sender' | 'recipient';
  readonly receivedAt: number;
  readonly backend: string;
  readonly data: DiagnosisData;
}

/** The reports of the given error log entries, checked again on the way out. */
export function reportsOf(db: Database, errorIds: readonly number[]): Map<number, StoredReport[]> {
  const out = new Map<number, StoredReport[]>();
  if (errorIds.length === 0) return out;
  const rows = db.all<{
    error_id: number;
    role: 'sender' | 'recipient';
    received_at: number;
    backend: string;
    data: string;
  }>(
    `SELECT error_id, role, received_at, backend, data FROM diagnosis_reports
      WHERE error_id IN (${errorIds.map(() => '?').join(', ')}) ORDER BY role DESC, id`,
    ...errorIds,
  );
  for (const row of rows) {
    let data: DiagnosisData;
    try {
      data = v.parse(DiagnosisData, JSON.parse(row.data));
    } catch {
      continue;
    }
    const list = out.get(row.error_id) ?? [];
    list.push({ role: row.role, receivedAt: row.received_at, backend: row.backend, data });
    out.set(row.error_id, list);
  }
  return out;
}

/** The case ID of each entry that carries reports. */
export function casesOf(db: Database, errorIds: readonly number[]): Map<number, string> {
  const out = new Map<number, string>();
  if (errorIds.length === 0) return out;
  for (const row of db.all<{ error_id: number; case_id: string }>(
    `SELECT DISTINCT error_id, case_id FROM diagnosis_reports
      WHERE error_id IN (${errorIds.map(() => '?').join(', ')})`,
    ...errorIds,
  ))
    out.set(row.error_id, row.case_id);
  return out;
}

const SIDE = { sender: 'Absender', recipient: 'Empfänger' } as const;

/** One report as plain text (the admin copies it, e.g. for an analysis with Codex). */
export function reportText(caseId: string, report: StoredReport): string {
  const lines = [
    `Fehlerbericht (Fall ${caseId}) – ${SIDE[report.role]}`,
    `Eingegangen: ${new Date(report.receivedAt).toISOString().slice(0, 16)}Z`,
    `Server-Version: ${report.backend}`,
  ];
  let section = '';
  for (const line of diagnosisLines(report.data)) {
    if (line.section !== section) {
      section = line.section;
      lines.push(`[${section}]`);
    }
    lines.push(`  ${line.field}: ${line.value}`);
  }
  return lines.join('\n');
}

/**
 * All entries of the error log as structured plain text – whatever the panel shows, with every
 * report (SPEC 13 item 7: "Alle Fehlermeldungen kopieren").
 */
export function errorLogText(db: Database, now: number): string {
  pruneErrorLog(db, now);
  const entries = db.all<{
    id: number;
    at: number;
    last_at: number | null;
    count: number;
    component: string;
    severity: string;
    what: string;
    cause: string;
    action: string;
    read: number;
  }>(
    `SELECT id, at, last_at, count, component, severity, what, cause, action, read
       FROM error_log ORDER BY COALESCE(last_at, at) DESC`,
  );
  const ids = entries.map((e) => e.id);
  const reports = reportsOf(db, ids);
  const cases = casesOf(db, ids);
  const time = (ms: number) => `${new Date(ms).toISOString().slice(0, 16)}Z`;
  const blocks = [
    `PostEulen ${VERSION} – Fehlerprotokoll, exportiert ${time(now)}, ${entries.length} Einträge`,
  ];
  entries.forEach((entry, index) => {
    const lines = [
      `=== Eintrag ${index + 1} von ${entries.length} ===`,
      `Schwere: ${entry.severity}`,
      `Bereich: ${entry.component}`,
      `Zuerst: ${time(entry.at)}`,
      `Zuletzt: ${time(entry.last_at ?? entry.at)}`,
      `Anzahl: ${entry.count}`,
      `Gelesen: ${entry.read === 1 ? 'ja' : 'nein'}`,
      `Was: ${entry.what}`,
      `Ursache: ${entry.cause}`,
      `Was tun: ${entry.action}`,
    ];
    const caseId = cases.get(entry.id);
    for (const report of reports.get(entry.id) ?? []) {
      lines.push('', reportText(caseId ?? '?', report));
    }
    blocks.push(lines.join('\n'));
  });
  return `${blocks.join('\n\n')}\n`;
}

export function registerDiagnosisRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = requireUser(ctx, userCookieSpec(ctx.config));

  app.post(
    '/api/letters/:id/diagnosis',
    { preHandler: authenticated, bodyLimit: DIAGNOSIS.MAX_BODY_BYTES },
    async (request) => {
      const me = userOf(request).id;
      const now = ctx.now();
      if (ctx.limits.expensive.hit(accountClientKey(request, me), now) > 0)
        throw new HttpError(429, 'rate_limited');
      const letterId = parse(Id, (request.params as { id?: unknown }).id);
      const { report } = parse(DiagnosisSend, request.body);
      // Only a participant of this letter, on the side the report claims.
      const letter = ctx.db.get<{ sender_id: string; recipient_id: string }>(
        'SELECT sender_id, recipient_id FROM letters WHERE id = ?',
        letterId,
      );
      const role =
        letter?.sender_id === me ? 'sender' : letter?.recipient_id === me ? 'recipient' : null;
      if (!letter || !role) throw new HttpError(404, 'not_found');
      if (report.letter.role !== role) throw new HttpError(400, 'bad_request');
      if (!(CAUSES as readonly string[]).includes(report.error.cause))
        throw new HttpError(400, 'bad_request');
      const caseId = await caseIdOf(ctx, letterId);
      const day = utcDay(now);
      ctx.db.transaction(() => {
        // Overload: the whole instance.
        const lastHour =
          ctx.db.get<{ n: number }>(
            'SELECT COUNT(*) AS n FROM diagnosis_reports WHERE received_at > ?',
            now - TIME.HOUR,
          )?.n ?? 0;
        if (lastHour >= DIAGNOSIS.MAX_PER_HOUR) throw new HttpError(429, 'diagnosis_busy');
        // Abuse: this account today.
        const counted = ctx.db.run(
          `UPDATE users SET diagnosis_count = CASE WHEN diagnosis_day = ? THEN diagnosis_count + 1 ELSE 1 END,
                            diagnosis_day = ?
            WHERE id = ? AND (diagnosis_day IS NOT ? OR diagnosis_count < ?)`,
          day,
          day,
          me,
          day,
          DIAGNOSIS.MAX_PER_DAY,
        );
        if (counted.changes !== 1) throw new HttpError(429, 'diagnosis_limit');
        // Once per side and letter – one statement, so parallel requests cannot both pass.
        const column = role === 'sender' ? 'diag_sender' : 'diag_recipient';
        const marked = ctx.db.run(
          `UPDATE letters SET ${column} = 1 WHERE id = ? AND ${role}_id = ? AND ${column} = 0`,
          letterId,
          me,
        );
        if (marked.changes !== 1) throw new HttpError(409, 'diagnosis_sent');
        // The other side's report of the same letter: the same entry, side by side.
        const existing = ctx.db.get<{ error_id: number }>(
          'SELECT error_id FROM diagnosis_reports WHERE case_id = ? LIMIT 1',
          caseId,
        );
        const cause = report.retry.cause === 'none' ? report.error.cause : report.retry.cause;
        let errorId = existing?.error_id;
        if (errorId === undefined) {
          const inserted = ctx.db.get<{ id: number }>(
            `INSERT INTO error_log (at, last_at, component, severity, what, cause, action, diagnosis)
             VALUES (?, ?, 'Briefe (Kryptografie)', 'error', ?, ?, ?, 1) RETURNING id`,
            now,
            now,
            WHAT,
            CAUSE_TEXTS[cause],
            ACTION,
          );
          if (!inserted) throw new HttpError(500, 'internal');
          errorId = inserted.id;
          // Tower guards learn that there is an entry – never the report or the case ID.
          sendAdminInfo(
            ctx.db,
            'admin_info_error',
            {
              severity: 'error',
              component: 'Briefe (Kryptografie)',
              what: WHAT,
              cause: CAUSE_TEXTS[cause],
              action: ACTION,
              diagnosis: 1,
            },
            now,
          );
        } else {
          ctx.db.run('UPDATE error_log SET read = 0, last_at = ? WHERE id = ?', now, errorId);
        }
        ctx.db.run(
          `INSERT INTO diagnosis_reports (error_id, case_id, role, received_at, backend, data)
           VALUES (?, ?, ?, ?, ?, ?)`,
          errorId,
          caseId,
          role,
          now,
          VERSION,
          JSON.stringify(report),
        );
      });
      return { ok: true };
    },
  );
}

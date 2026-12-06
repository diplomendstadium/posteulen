/**
 * v2.0.1: signs of an intrusion into the server (SPEC 13 item 13). The root helper
 * (`deploy/server-check.sh ioc`, once a day) compares the server with the baseline it took on its
 * first run and writes what differs into a small file; this module only reads it for the panel
 * and passes on which findings the admin accepts ("Ist in Ordnung") – as their IDs in
 * `ioc-accept`, which `posteulen-ioc-accept.path` hands to the helper. The baseline itself lies
 * in /var/lib/posteulen-ioc, readable for root only, so the service can never mark anything as
 * normal that was not reported before. No player data: ports, programs, accounts of the server
 * and file paths.
 */
import fs from 'node:fs';
import path from 'node:path';

export const IOC_CATEGORIES = [
  'port',
  'tmp',
  'process',
  'account',
  'access',
  'autostart',
  'release',
  'system',
] as const;

export type IocCategory = (typeof IOC_CATEGORIES)[number];

export interface IocFinding {
  /** Short ID the helper gave the finding (12 hex digits). */
  readonly id: string;
  readonly category: IocCategory;
  /** What differs (port and program, path, account …), as the helper wrote it. */
  readonly detail: string;
}

export interface IocState {
  /** null: not checked yet; failed: never an all-clear. */
  readonly state: 'ok' | 'failed' | null;
  readonly checkedAt: number | null;
  /** When the baseline was taken (the first run). */
  readonly baselineAt: number | null;
  readonly findings: readonly IocFinding[];
  /** More findings than listed. */
  readonly more: number;
}

const ID = /^[0-9a-f]{12}$/;

const seconds = (value: string | undefined): number | null =>
  value !== undefined && /^\d{1,12}$/.test(value) ? Number(value) * 1000 : null;

/**
 * The file of the helper: `checked_at=`, `state=`, `baseline_at=`, `findings=` (all of them) and
 * up to 100 lines `finding <id> <category> <detail>`. Findings whose IDs wait in `accepted` are
 * left out – the helper takes them over within seconds.
 */
export function parseIoc(text: string, accepted: ReadonlySet<string> = new Set()): IocState {
  const values = new Map<string, string>();
  const findings: IocFinding[] = [];
  let skipped = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const finding = /^finding ([0-9a-f]{12}) ([a-z]{1,20}) (.{1,400})$/.exec(line);
    if (finding) {
      const [, id = '', category = '', detail = ''] = finding;
      if (accepted.has(id)) {
        skipped++;
        continue;
      }
      if ((IOC_CATEGORIES as readonly string[]).includes(category) && /^[\x20-\x7e]+$/.test(detail))
        findings.push({ id, category: category as IocCategory, detail });
      continue;
    }
    const pair = /^([a-z_]{1,40})=(.{0,40})$/.exec(line);
    if (pair?.[1] !== undefined && pair[2] !== undefined) values.set(pair[1], pair[2]);
  }
  const state = values.get('state');
  const total = Number(values.get('findings') ?? findings.length);
  return {
    state: state === 'ok' || state === 'failed' ? state : null,
    checkedAt: seconds(values.get('checked_at')),
    baselineAt: seconds(values.get('baseline_at')),
    findings,
    more: Number.isInteger(total) ? Math.max(0, total - skipped - findings.length) : 0,
  };
}

/** The IDs waiting in the accept file (empty if there is none). */
export function acceptedIds(file: string): Set<string> {
  try {
    return new Set(
      fs
        .readFileSync(file, 'utf8')
        .slice(0, 64 * 1024)
        .split('\n')
        .filter((id) => ID.test(id)),
    );
  } catch {
    return new Set();
  }
}

/**
 * Writes the IDs the admin accepts (only those of the current findings) for the helper; IDs
 * already waiting stay. Returns how many are waiting now.
 */
export function acceptFindings(
  stateFile: string,
  acceptFile: string,
  ids: readonly string[],
  readState: (file: string) => string,
): number {
  const known = new Set(parseIoc(readState(stateFile)).findings.map((finding) => finding.id));
  const wanted = new Set([...acceptedIds(acceptFile), ...ids.filter((id) => known.has(id))]);
  if (wanted.size === 0) return 0;
  const temporary = path.join(path.dirname(acceptFile), `.ioc-accept.${process.pid}`);
  fs.writeFileSync(temporary, `${[...wanted].join('\n')}\n`, { mode: 0o644 });
  fs.renameSync(temporary, acceptFile);
  return wanted.size;
}

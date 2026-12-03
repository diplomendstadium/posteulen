/**
 * v1.5.3: the daily check of the installed packages at osv.dev (SPEC 13 item 13). The request
 * itself is made by the root helper (`deploy/server-check.sh osv`, curl); this module only works
 * out what to ask (the npm packages of the installed version without development tools, from its
 * package-lock.json), reads the answer and the result file the helper writes for the panel. The
 * main service never talks to osv.dev.
 */
import { OSV } from '@posteulen/shared/constants.ts';

export interface InstalledPackage {
  readonly name: string;
  readonly version: string;
}

export interface OsvFinding {
  /** The advisory (e.g. GHSA-…, CVE-…). */
  readonly id: string;
  readonly name: string;
  readonly version: string;
}

export interface OsvState {
  /** off: switched off in the panel („nicht geprüft“); failed: never an all-clear. */
  readonly state: 'ok' | 'failed' | 'off' | null;
  readonly checkedAt: number | null;
  readonly packages: number | null;
  readonly findings: readonly OsvFinding[];
  /** More findings than listed (all of them are in the error log). */
  readonly more: number;
}

/** osv.dev answers at most this many queries in one batch. */
export const OSV_BATCH_MAX = 1000;

const NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const VERSION = /^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/;
const ADVISORY = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,80}$/;

/** The packages a release runs with: every `node_modules/…` entry that is not a dev tool. */
export function lockPackages(lock: unknown): InstalledPackage[] {
  const packages =
    typeof lock === 'object' && lock !== null && 'packages' in lock
      ? (lock as { packages: unknown }).packages
      : null;
  if (typeof packages !== 'object' || packages === null) throw new Error('kein package-lock v3');
  const seen = new Map<string, InstalledPackage>();
  for (const [where, entry] of Object.entries(packages as Record<string, unknown>)) {
    const at = where.lastIndexOf('node_modules/');
    if (at < 0 || typeof entry !== 'object' || entry === null) continue;
    const info = entry as { version?: unknown; dev?: unknown; link?: unknown };
    if (info.dev === true || info.link === true || typeof info.version !== 'string') continue;
    const name = where.slice(at + 'node_modules/'.length);
    if (!NAME.test(name) || !VERSION.test(info.version)) continue;
    seen.set(`${name}@${info.version}`, { name, version: info.version });
  }
  return [...seen.values()].sort((a, b) =>
    a.name === b.name ? a.version.localeCompare(b.version) : a.name.localeCompare(b.name),
  );
}

/** The body for POST https://api.osv.dev/v1/querybatch. */
export function osvQuery(packages: readonly InstalledPackage[]): {
  queries: { package: { name: string; ecosystem: 'npm' }; version: string }[];
} {
  if (packages.length === 0 || packages.length > OSV_BATCH_MAX) throw new Error('Paketanzahl');
  return {
    queries: packages.map((item) => ({
      package: { name: item.name, ecosystem: 'npm' },
      version: item.version,
    })),
  };
}

/** The advisories per package from the answer (same order as the queries). */
export function osvFindings(
  response: unknown,
  packages: readonly InstalledPackage[],
): OsvFinding[] {
  const results =
    typeof response === 'object' && response !== null && 'results' in response
      ? (response as { results: unknown }).results
      : null;
  if (!Array.isArray(results) || results.length !== packages.length)
    throw new Error('unerwartete Antwort von osv.dev');
  const findings: OsvFinding[] = [];
  results.forEach((result: unknown, index) => {
    const item = packages[index];
    const vulns =
      typeof result === 'object' && result !== null && 'vulns' in result
        ? (result as { vulns: unknown }).vulns
        : [];
    if (!item || !Array.isArray(vulns)) throw new Error('unerwartete Antwort von osv.dev');
    for (const vuln of vulns) {
      const id = typeof vuln === 'object' && vuln !== null ? (vuln as { id?: unknown }).id : null;
      if (typeof id !== 'string' || !ADVISORY.test(id))
        throw new Error('unerwartete Antwort von osv.dev');
      findings.push({ id, name: item.name, version: item.version });
    }
  });
  return findings;
}

/** One line per finding in the result file. */
export function findingLine(finding: OsvFinding): string {
  return `finding ${finding.id} ${finding.name} ${finding.version}`;
}

/** The result file of the helper (`key=value` and `finding …` lines). */
export function parseOsv(text: string): OsvState {
  let state: OsvState['state'] = null;
  let checkedAt: number | null = null;
  let packages: number | null = null;
  const findings: OsvFinding[] = [];
  for (const line of text.split('\n')) {
    const finding = /^finding (\S+) (\S+) (\S+)$/.exec(line);
    if (finding) {
      const [, id = '', name = '', version = ''] = finding;
      if (ADVISORY.test(id) && NAME.test(name) && VERSION.test(version))
        findings.push({ id, name, version });
      continue;
    }
    const pair = /^([a-z_]+)=(.*)$/.exec(line);
    if (!pair) continue;
    const [, key, value = ''] = pair;
    if (key === 'state' && (value === 'ok' || value === 'failed' || value === 'off')) state = value;
    if (key === 'checked_at' && /^\d{1,12}$/.test(value)) checkedAt = Number(value) * 1000;
    if (key === 'packages' && /^\d{1,6}$/.test(value)) packages = Number(value);
  }
  return {
    state,
    checkedAt,
    packages: state === 'ok' ? packages : null,
    findings: state === 'ok' ? findings.slice(0, OSV.MAX_LISTED) : [],
    more: state === 'ok' ? Math.max(0, findings.length - OSV.MAX_LISTED) : 0,
  };
}

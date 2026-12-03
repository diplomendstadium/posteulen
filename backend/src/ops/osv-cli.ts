/**
 * v1.5.3: helper of `deploy/server-check.sh osv` (SPEC 13 item 13) – no network, no database:
 *   node osv-cli.ts query <package-lock.json>             the body for osv.dev (stdout)
 *   node osv-cli.ts count <package-lock.json>             how many packages are asked about
 *   node osv-cli.ts findings <package-lock.json> <answer> one line per advisory found
 * Exits with 1 on anything unexpected, so the helper reports „Abgleich fehlgeschlagen“.
 */
import fs from 'node:fs';
import { findingLine, lockPackages, osvFindings, osvQuery } from './osv.ts';

const [command, lockFile, answerFile] = process.argv.slice(2);
try {
  if (!lockFile) throw new Error('Aufruf: osv-cli.ts <query|count|findings> <package-lock.json>');
  const packages = lockPackages(JSON.parse(fs.readFileSync(lockFile, 'utf8')));
  if (command === 'query') process.stdout.write(JSON.stringify(osvQuery(packages)));
  else if (command === 'count') process.stdout.write(`${packages.length}\n`);
  else if (command === 'findings' && answerFile) {
    const findings = osvFindings(JSON.parse(fs.readFileSync(answerFile, 'utf8')), packages);
    process.stdout.write(findings.map((finding) => `${findingLine(finding)}\n`).join(''));
  } else throw new Error('unbekannter Befehl');
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

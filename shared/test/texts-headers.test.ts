import { describe, expect, it } from 'vitest';
import { de, fill } from '../src/texts/de.ts';
import {
  apiHeaders,
  appHeaders,
  CSP_APP,
  CSP_APP_LIVE,
  commonHeaders,
} from '../src/security/headers.ts';

describe('texts', () => {
  it('fills placeholders and keeps unknown ones visible', () => {
    expect(fill(de.header.goldAmount, { amount: '3,0' })).toBe('3,0 Gold');
    expect(fill('{a} {b}', { a: 1 })).toBe('1 {b}');
  });

  it('formats gold with one decimal and a comma (SPEC 0)', () => {
    expect(de.units.gold(30)).toBe('3,0 Gold');
    expect(de.units.gold(105)).toBe('10,5 Gold');
    expect(de.units.gold(-1)).toBe('-0,1 Gold');
  });

  it('has a German text for every API error code', () => {
    for (const code of [
      'internal',
      'not_found',
      'bad_request',
      'forbidden_origin',
      'unsupported_media_type',
      'payload_too_large',
      'client_outdated',
      'rate_limited',
    ]) {
      expect(de.errors).toHaveProperty(code);
    }
  });
});

describe('security headers (SPEC 6)', () => {
  it('contains the CSP of SPEC 6 plus Trusted Types', () => {
    for (const directive of [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval'",
      "style-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "object-src 'none'",
      "require-trusted-types-for 'script'",
    ]) {
      expect(CSP_APP).toContain(directive);
    }
    expect(CSP_APP).not.toContain('unsafe-inline');
    expect(CSP_APP).not.toMatch(/https?:/);
    // v3.0/v3.1: the live view – exactly the two origins of pictures and heights, only for
    // fetch, nothing else differs (8.14).
    expect(CSP_APP_LIVE).toBe(
      CSP_APP.replace(
        "connect-src 'self'",
        "connect-src 'self' https://sgx.geodatenzentrum.de https://elevation-tiles-prod.s3.amazonaws.com",
      ),
    );
    expect(CSP_APP_LIVE.match(/https:/g)).toHaveLength(2);
    expect(appHeaders({ hsts: false, live: true })['Content-Security-Policy']).toBe(CSP_APP_LIVE);
    expect(appHeaders({ hsts: false })['Content-Security-Policy']).toBe(CSP_APP);
  });

  it('adds HSTS only when requested', () => {
    expect(commonHeaders({ hsts: false })).not.toHaveProperty('Strict-Transport-Security');
    expect(commonHeaders({ hsts: true })['Strict-Transport-Security']).toContain(
      'includeSubDomains',
    );
  });

  it('sets the required headers', () => {
    const headers = appHeaders({ hsts: true });
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(headers['Cross-Origin-Resource-Policy']).toBe('same-origin');
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(apiHeaders({ hsts: false })['Cache-Control']).toBe('no-store');
  });
});

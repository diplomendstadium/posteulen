import {
  appHeaders,
  CACHE_IMMUTABLE,
  CACHE_MISSING,
  CACHE_REVALIDATE,
  commonHeaders,
} from '@posteulen/shared/security/headers.ts';
import { SOCKETS } from '../config.ts';

export interface CaddyfileOptions {
  /** Empty for a Tor-only instance (v1.4.2). */
  readonly domain: string;
  /**
   * v1.4.2: Tor only (SPEC 16.6): no sites on the web, no certificates – only the three onion
   * sites on their loopback listeners.
   */
  readonly torOnly?: boolean;
  /** Test mode: Caddy's internal CA instead of Let's Encrypt (SPEC 16.2). */
  readonly testMode: boolean;
  readonly webRoot: string;
  readonly adminRoot: string;
  /** v0.8: the bots control centre (bots.<domain>). */
  readonly botsRoot: string;
  readonly localDir: string;
  readonly userPort: number;
  readonly adminPort: number;
  readonly botsPort: number;
  /**
   * v3.2.0 (SPEC 6, 16.2): the backend listens on Unix sockets in this directory instead of the
   * ports (servers). Without it the ports on loopback are used (tests, local trials).
   */
  readonly socketDir?: string | undefined;
  /** v3.3.5: the sockets of admin panel and control centre – a process of their own (SPEC 3). */
  readonly panelSocketDir?: string | undefined;
  /**
   * v3.2.0 (audit S-02): Caddy's admin API only on this Unix socket (directory 0700 of the user
   * caddy) instead of localhost:2019, where every local process could change the configuration.
   */
  readonly adminSocket?: string | undefined;
  /**
   * v0.9: www.<domain> answers with a permanent redirect (308) to <domain> – only when the
   * scripts found a www record pointing to this server (or in test mode).
   */
  readonly www?: boolean;
  /**
   * v0.9: the onion service (SPEC 16.5). Its site runs on plain http on a loopback listener that
   * only the local Tor service reaches (Tor encrypts the transport), with the API on the Tor
   * listener of the backend. `active`: Tor is switched on – only then does the clearnet site
   * announce the address to the Tor Browser (Onion-Location).
   */
  readonly onion?:
    | {
        readonly host: string;
        readonly listenPort: number;
        readonly apiPort: number;
        readonly active: boolean;
      }
    | undefined;
  /**
   * v1.4: the onion sites of the admin panel and the bots control centre (SPEC 16.5) – plain http
   * on loopback listeners like the player's, each with the API on its own Tor listener and the
   * local rules of its host (admin-*.caddy, bots-*.caddy), so a restriction there applies to the
   * onion site as well. Only together with the player's onion site.
   */
  readonly adminOnion?: OnionSite | undefined;
  readonly botsOnion?: OnionSite | undefined;
}

export interface OnionSite {
  readonly host: string;
  readonly listenPort: number;
  readonly apiPort: number;
  /**
   * v3.3.4: false while the switch of this panel in the admin panel is off – its listener then
   * only answers 503 (no sign-in page), and the web site no longer announces the address.
   */
  readonly enabled?: boolean;
}

const DOMAIN_PATTERN = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const PATH_PATTERN = /^\/[A-Za-z0-9._/-]+$/;
const ONION_PATTERN = /^[a-z2-7]{56}\.onion$/;

function quote(value: string): string {
  if (/["\\\n\r]/.test(value)) throw new Error('invalid header value');
  return `"${value}"`;
}

function headerBlock(headers: Record<string, string>, indent: string): string {
  return Object.entries(headers)
    .map(([name, value]) => `${indent}${name} ${quote(value)}`)
    .join('\n');
}

interface SiteOptions {
  /** Site address as Caddy expects it (host, or scheme://host:port). */
  readonly address: string;
  readonly root: string;
  /** Where the API answers: `127.0.0.1:<port>` or `unix/<socket>` (v3.2.0). */
  readonly upstream: string;
  readonly extraImport?: string | undefined;
  /** HTTPS site (HSTS); false only for the onion site. */
  readonly https: boolean;
  /** Extra lines right after the address (tls, bind). */
  readonly preamble?: string;
  /** Extra headers on the pages of the app (v0.9: Onion-Location). */
  readonly pageHeaders?: Record<string, string>;
  /** v3.0: the players' app on the web – pictures for the live view allowed (SPEC 8.14). */
  readonly live?: boolean;
}

/** Indents every line that is not empty by one tab. */
function indented(text: string): string {
  return text.replace(/^(?=.)/gm, '\t');
}

/**
 * One site: API, built files, pages. The operator's own rules (`extraImport`) stand in a `route`
 * block before all of that: Caddy sorts `respond` behind `handle`, so a rule like
 * `respond @blocked 403` next to the app would never be reached (v3.3.4, SPEC 16.3). A built file (/assets/, hash in its name) that is gone – a page
 * from before an update asks for it – is a plain 404: the start page in its place would be kept
 * under that name for a year (SPEC 6).
 */
function site(options: SiteOptions): string {
  const pageHeaders = {
    'Content-Security-Policy':
      appHeaders({ hsts: options.https, live: options.live === true })['Content-Security-Policy'] ??
      '',
    ...options.pageHeaders,
  };
  const handlers = `	handle /api/* {
		reverse_proxy ${options.upstream}
	}

	handle /assets/* {
		root * ${options.root}
		header {
${headerBlock(pageHeaders, '\t\t\t')}
		}
		@built file
		header @built Cache-Control ${quote(CACHE_IMMUTABLE)}
		@gone not file
		header @gone Cache-Control ${quote(CACHE_MISSING)}
		respond @gone 404
		file_server
	}

	handle {
		root * ${options.root}
		header {
${headerBlock(pageHeaders, '\t\t\t')}
		}
		header Cache-Control ${quote(CACHE_REVALIDATE)}
		try_files {path} /index.html
		file_server
	}
`;
  const body = options.extraImport
    ? `	route {
		import ${options.extraImport}

${indented(handlers)}	}
`
    : handlers;
  return `${options.address} {
${options.preamble ?? ''}	encode zstd gzip

	header {
		-Server
${headerBlock(commonHeaders({ hsts: options.https }), '\t\t')}
	}

${body}}
`;
}

/**
 * Generates the Caddyfile (SPEC 16.2): all three hosts (v0.8: bots.<domain>), automatic HTTPS, no access log, error log
 * without IP addresses or headers (SPEC 2.2), security headers from the shared definition.
 * v0.9: www.<domain> as a redirect, the onion site on a loopback listener and the Onion-Location
 * header for the Tor Browser (SPEC 16.5).
 * Local adjustments live in `localDir` and are only imported, never written (SPEC 16.3).
 */
export function generateCaddyfile(options: CaddyfileOptions): string {
  const torOnly = options.torOnly === true;
  if (!torOnly && !DOMAIN_PATTERN.test(options.domain)) throw new Error('invalid domain');
  if (torOnly && (!options.onion || !options.adminOnion || !options.botsOnion))
    throw new Error('tor-only needs all three onion sites');
  for (const p of [options.webRoot, options.adminRoot, options.botsRoot, options.localDir]) {
    if (!PATH_PATTERN.test(p)) throw new Error(`invalid path: ${p}`);
  }
  for (const p of [options.socketDir, options.panelSocketDir, options.adminSocket]) {
    if (p !== undefined && !PATH_PATTERN.test(p)) throw new Error(`invalid path: ${p}`);
  }
  const onion = options.onion;
  if (onion && !ONION_PATTERN.test(onion.host)) throw new Error('invalid onion address');
  for (const panel of [options.adminOnion, options.botsOnion]) {
    if (panel && !ONION_PATTERN.test(panel.host)) throw new Error('invalid onion address');
  }
  // v1.4: while Tor runs, the Tor Browser offers each host its onion address („.onion verfügbar“).
  const location = (panel: OnionSite | undefined) =>
    onion?.active && panel && panel.enabled !== false
      ? { pageHeaders: { 'Onion-Location': `http://${panel.host}{uri}` } }
      : {};
  const tls = options.testMode ? '\ttls internal\n' : '';
  const global = `# Erzeugt von posteulen-cli caddyfile. Nicht von Hand ändern:
# Eigene Anpassungen gehören nach ${options.localDir}/*.caddy (werden nie überschrieben).
{
${options.adminSocket ? `\tadmin unix/${options.adminSocket}\n` : ''}${options.testMode && !torOnly ? '\tlocal_certs\n' : ''}${torOnly ? '\tauto_https off\n' : ''}	log default {
		output stderr
		exclude http.log.access http.stdlib
		format filter {
			wrap console
			request>remote_ip delete
			request>remote_port delete
			request>client_ip delete
			request>headers delete
			request>tls delete
			msg regexp "(\\d{1,3}\\.){3}\\d{1,3}|[0-9a-fA-F]{0,4}(:[0-9a-fA-F]{0,4}){2,7}" "[entfernt]"
		}
	}
}

import ${options.localDir}/global-*.caddy
`;
  const sites = [global];
  if (!torOnly) addWebSites(sites, options, tls, location);
  addOnionSites(sites, options);
  return sites.join('\n');
}

/** The address of an API for Caddy: its Unix socket on servers, else its loopback port. */
function upstream(
  options: CaddyfileOptions,
  port: number,
  socket: string,
  dir = options.socketDir,
): string {
  return dir === undefined ? `127.0.0.1:${port}` : `unix/${dir}/${socket}`;
}

/** The sites on the web: the app, www (redirect), admin panel and bots control centre. */
function addWebSites(
  sites: string[],
  options: CaddyfileOptions,
  tls: string,
  location: (panel: OnionSite | undefined) => { pageHeaders?: Record<string, string> },
): void {
  const onion = options.onion;
  sites.push(
    site({
      address: options.domain,
      root: options.webRoot,
      upstream: upstream(options, options.userPort, SOCKETS.user),
      https: true,
      live: true,
      preamble: tls,
      // v0.9: the Tor Browser offers the onion address („.onion verfügbar“) – only while Tor is on.
      ...(onion?.active ? { pageHeaders: { 'Onion-Location': `http://${onion.host}{uri}` } } : {}),
    }),
  );
  if (options.www) {
    sites.push(`www.${options.domain} {
${tls}	header {
		-Server
${headerBlock(commonHeaders({ hsts: true }), '\t\t')}
	}
	redir https://${options.domain}{uri} 308
}
`);
  }
  sites.push(
    site({
      address: `admin.${options.domain}`,
      root: options.adminRoot,
      upstream: upstream(options, options.adminPort, SOCKETS.admin, options.panelSocketDir),
      https: true,
      preamble: tls,
      extraImport: `${options.localDir}/admin-*.caddy`,
      ...location(options.adminOnion),
    }),
    site({
      address: `bots.${options.domain}`,
      root: options.botsRoot,
      upstream: upstream(options, options.botsPort, SOCKETS.bots, options.panelSocketDir),
      https: true,
      preamble: tls,
      extraImport: `${options.localDir}/bots-*.caddy`,
      ...location(options.botsOnion),
    }),
  );
}

/** v3.3.4: a panel switched off in the Tor network – no files, no API, only 503. */
function switchedOff(panel: OnionSite): string {
  return `http://${panel.host}:${panel.listenPort} {
	bind 127.0.0.1
	header {
		-Server
${headerBlock(commonHeaders({ hsts: false }), '\t\t')}
	}
	header Cache-Control "no-store"
	respond 503
}
`;
}

/** The onion sites: plain http on loopback listeners that only the local Tor reaches. */
function addOnionSites(sites: string[], options: CaddyfileOptions): void {
  const onion = options.onion;
  if (onion) {
    // Plain http on loopback only: Tor itself encrypts and authenticates the connection to the
    // onion address. No HSTS, no certificate, no Onion-Location.
    sites.push(
      site({
        address: `http://${onion.host}:${onion.listenPort}`,
        root: options.webRoot,
        upstream: upstream(options, onion.apiPort, SOCKETS.userTor),
        https: false,
        preamble: '\tbind 127.0.0.1\n',
      }),
    );
    // v1.4: the admin panel and the bots control centre in the Tor network.
    const panels = [
      [options.adminOnion, options.adminRoot, 'admin', SOCKETS.adminTor],
      [options.botsOnion, options.botsRoot, 'bots', SOCKETS.botsTor],
    ] as const;
    for (const [panel, root, local, socket] of panels) {
      if (!panel) continue;
      if (panel.enabled === false) {
        sites.push(switchedOff(panel));
        continue;
      }
      sites.push(
        site({
          address: `http://${panel.host}:${panel.listenPort}`,
          root,
          upstream: upstream(options, panel.apiPort, socket, options.panelSocketDir),
          https: false,
          preamble: '\tbind 127.0.0.1\n',
          extraImport: `${options.localDir}/${local}-*.caddy`,
        }),
      );
    }
  }
}

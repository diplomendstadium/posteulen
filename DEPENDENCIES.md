# PostEulen.de – Abhängigkeiten

> Stand: Version 3.3.5 (2026-12-29): **alle Abhängigkeiten geprüft, keine Änderung nötig** (Pflicht bei jeder Version, SPEC 0.2 Regel 0) nach der 3-Tage-Regel (D-619; Stichtag 2026-12-26). Neu genutzt wird X-Wing (X25519 mit ML-KEM-768) aus der vorhandenen libsodium (SPEC 5.12). Aktueller Stand: `libsodium-wrappers-sumo` 0.9.0 (libsodium 1.0.23), `three` und `@types/three` 0.188.0, alle Schriften `@fontsource/*` 6.0.0, `vite` 8.4.6, `@sveltejs/vite-plugin-svelte` 7.4.0, `typescript-eslint` 8.77.0, `svelte-check` 4.8.2, `globals` 17.15.1 und der Override `minimatch` 11.0.27. Noch zu jung und erst mit einer späteren Version: `typescript-eslint` 8.79.0, `minimatch` 11.0.28 bis 11.0.30 sowie `@fontsource/dancing-script` und `@fontsource/eb-garamond` 6.0.1. Die indirekten durch ein neu erzeugtes Lockfile (`rm -rf package-lock.json node_modules */node_modules && npm install --before=2026-12-26T23:59:59Z`). Keine neuen Pakete: Die Schilder im README zeichnet shields.io, ein Dienst, den nur GitHub beim Anzeigen des README abruft – weder App noch Server noch Build brauchen ihn. Für arm64 stehen alle Binärpakete (`@img/sharp-linux-arm64` mit libvips, `lightningcss-linux-arm64-gnu`, `@rolldown/binding-linux-arm64-gnu`) im Lockfile; der VM-Test nutzt dafür auf dem Entwicklungsrechner QEMU (`qemu-system-arm`) mit der UEFI-Firmware AAVMF (`qemu-efi-aarch64`) und das Debian-13-Cloud-Image für arm64. `three` ist 0.188.0 (die Paketversion 1.58.1 auf npm ist ein Überbleibsel von 2013), `typescript` bleibt bei 6.0.3, auch nach dem Erscheinen von 7.x: typescript-eslint 8.77.0 unterstützt weiter nur `<6.1.0` (D-11). Node.js der Entwicklung: 26.15.1, die neueste 26.x; tz-Datenbank 2026f und Natural Earth 5.1.2 sind aktuell. Datenquelle der Wohnortsuche: die Ortsliste aus GeoNames (CC BY 4.0, erzeugt mit `tools/places/build.ts`, siehe unten) – keine Abhängigkeit zur Laufzeit, der Browser lädt sie als eigenen Chunk vom eigenen Server. Die Liveansicht rechnet mit eigenem Code (LAEA-Projektion EPSG:3035 mit Umkehrung in `shared/src/live/laea.ts`, Abdeckungsmaske in `shared/src/live/coverage.ts`, Höhenraster und Kamera in `shared/src/live/terrain.ts` und `camera.ts`) und nutzt im Browser eingebaute Schnittstellen (`fetch`, `createImageBitmap`, Canvas, WebGL 2); `three` 0.188.0 zeichnet das Gelände in 3D (eigener Chunk). Ihre Satellitenbilder (Sentinel-2-Europamosaik des BKG, „Europäische Union, enthält veränderte Copernicus Sentinel-Daten“) und Höhendaten (Terrain Tiles im Open-Data-Angebot von AWS, Terrarium-PNG; Quellen u. a. EU-DEM, SRTM, GMTED2010, ETOPO1, 3DEP – vollständige Liste in `shared/src/live/terrain-credits.ts`) sind keine Abhängigkeit: Der Browser lädt sie erst nach Zustimmung zur Laufzeit. Alle Versionen sind im Lockfile exakt gepinnt (`package-lock.json`). Regel für die Versionswahl: die neueste Version, die mindestens **3 Tage** alt ist; Ausnahmen nur für Sicherheitskorrekturen. `sharp` ist auch Laufzeitabhängigkeit des Backends (Bilder); auf dem Server kommt das Debian-Paket `tor` für den Onion-Dienst dazu. Alle Lizenzen sind OSI-anerkannt bzw. für Schriften die SIL OFL 1.1.
> `npm audit` vom 2026-12-29: **0 Funde** (Laufzeit- und Entwicklungs-Abhängigkeiten). Regel: Laufzeit 0 Funde Pflicht, Entwicklung blockiert ab „hoch“.
> Vollständige Liste aller indirekten Pakete mit Lizenz: `npm run deps:report` (Lizenzen MIT, Apache-2.0, ISC, BSD-2/3-Clause, MPL-2.0, LGPL-3.0-or-later (libvips in sharp, Build und seit v0.8 Bilder der Bots), BlueOak-1.0.0, 0BSD, OFL-1.1).

## Laufzeit – Backend

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| Node.js | 26.x LTS „Lithium“ (Entwicklung: 26.15.1) | MIT | Laufzeit; eingebaut genutzt: `node:sqlite`, `node:crypto`, WebCrypto, Type-Stripping |
| `fastify` | 5.12.10 | MIT | HTTP-Server, Routing, Schema-Hooks |
| `@fastify/cookie` | 11.1.6 | MIT | Cookies lesen und setzen |
| `pino` | über Fastify | MIT | strukturiertes Logging mit Redaktion (keine eigene Abhängigkeit, kommt mit Fastify) |
| `valibot` | 1.6.0 | MIT | Schema-Validierung, gemeinsam mit dem Browser (`shared/`, D-13) |
| `@serenity-kit/opaque` | 1.1.0 | MIT | OPAQUE (RFC 9807; auf Basis von opaque-ke 4.0.0) |
| `libsodium-wrappers-sumo` | 0.9.0 (libsodium 1.0.23) | ISC | Ed25519, X25519, X-Wing (X25519 mit ML-KEM-768), XChaCha20-Poly1305, Zufall, Padding |
| `@hpke/core` | 1.10.1 | MIT | HPKE (RFC 9180); das KEM X-Wing hängt `shared/src/crypto/hpke.ts` aus libsodium ein |
| `@hpke/dhkem-x25519` | 1.8.1 | MIT | HPKE-KEM DHKEM(X25519, HKDF-SHA256) |
| `@hpke/chacha20poly1305` | 1.8.1 | MIT | HPKE-AEAD ChaCha20-Poly1305 |
| `web-push` | 4.0.0 | MPL-2.0 | VAPID und Nutzlast-Verschlüsselung (RFC 8291/8292); der Versand läuft über einen eigenen HTTPS-Client (D-06). Seit 4.0 ein reines ES-Modul: benannte Importe (`generateVAPIDKeys`, `generateRequestDetails`) |
| `altcha-lib` | 2.10.0 | MIT | ALTCHA-Challenges erzeugen und prüfen |
| `suncalc` | 2.1.4 | BSD-2-Clause | Sonnenhöhe (Flug Tag/Nacht, Karte). Hinweis: Im npm-Paket fehlt das Feld `license`; die LICENSE-Datei im Repository ist BSD-2-Clause |

Indirekte Laufzeit-Abhängigkeiten: rund 100 Pakete (vor allem Fastify und Pino). Die vollständige Liste mit Lizenzen erzeugt `npm run deps:report` aus dem Lockfile.

## Laufzeit – Browser (Nutzer-PWA und Adminpanel)

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| `svelte` | 5.63.0 | MIT | UI-Framework (kompiliert, ohne SSR) |
| `@serenity-kit/opaque`, `libsodium-wrappers-sumo`, `@hpke/*`, `valibot`, `suncalc` | wie oben | wie oben | Client-Kryptografie, Schemas, Kartenanzeige |
| `three` | 0.188.0 | MIT | Liveansicht in 3D (SPEC 8.14): WebGL-Zeichnung des Geländes; nur `web/src/lib/live/renderer3d.ts` importiert es, per dynamischem Import als eigener Chunk, nicht im Service Worker vorgehalten |
| `uqr` | 0.1.3 | MIT | QR-Code für Authenticator-Apps bei der Zwei-Faktor-Anmeldung (App, Adminpanel, Kontrollzentrum; `shared/src/qr.ts`, als SVG-Pfad gezeichnet), ohne Abhängigkeiten |
| `altcha-lib` | 2.10.0 | MIT | Lösen der Proof-of-Work-Aufgabe im Browser; eigene kleine Oberfläche statt des ALTCHA-Widgets (strikte CSP) |
| `@fontsource/atkinson-hyperlegible-next` | 6.0.0 | OFL-1.1 | Fließtext und alle Namen |
| `@fontsource/cinzel-decorative` | 6.0.0 | OFL-1.1 | Zierschrift für Überschriften (F-08) |
| `@fontsource/dancing-script` | 6.0.0 | OFL-1.1 | Handschrift für eigene Briefe (v0.3, D-112) |
| `@fontsource/playwrite-de-va` | 6.0.0 | OFL-1.1 | Handschrift für Briefe des Gegenübers (Vereinfachte Ausgangsschrift, D-367) |
| `@fontsource/eb-garamond` | 6.0.0 | OFL-1.1 | Kartenschrift im Atlas-Stil, nur lateinische Zeichensätze (v1.2, D-380) |

## Entwicklung, Build, Tests

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| `vite` | 8.4.6 | MIT | Build von `web/`, `admin/` und `bots/` (Rolldown, vorkompilierte Binärdateien) |
| `@sveltejs/vite-plugin-svelte` | 7.4.0 | MIT | Svelte in Vite |
| `typescript` | 6.0.3 | Apache-2.0 | Typprüfung (`tsc --noEmit`). Nicht 7.x, weil typescript-eslint (auch 8.74.0) nur `typescript <6.1.0` unterstützt (D-11) |
| `svelte-check` | 4.8.2 | MIT | Typprüfung der Svelte-Komponenten |
| `eslint` | 10.17.0 | MIT | Lint |
| `typescript-eslint` | 8.77.0 | MIT | Lint-Regeln für TypeScript |
| `eslint-plugin-svelte` | 3.24.1 | MIT | Lint für Svelte, u. a. `no-at-html-tags` als Fehler |
| `prettier` | 3.10.3 | MIT | Formatierung |
| `prettier-plugin-svelte` | 4.2.0 | MIT | Formatierung von Svelte |
| `vitest` | 5.1.2 | MIT | Unit- und Integrationstests |
| `@vitest/coverage-v8` | 5.1.2 | MIT | Abdeckung |
| `fast-check` | 5.0.1 | MIT | Property-based Tests |
| `@playwright/test` | 1.66.1 | Apache-2.0 | Ende-zu-Ende-Tests, Screenshots (Browser werden nur auf dem Entwicklungsrechner geladen, nie auf dem Server) |
| `@axe-core/playwright` (mit `axe-core` 4.14.1) | 4.14.1 | MPL-2.0 | Automatische Prüfung der Barrierefreiheit (WCAG 2.2 AA) in den E2E-Tests (D-93) |
| `@types/node` | 26.6.12 | MIT | Typen für Node.js |
| `@types/three` | 0.188.0 | MIT | Typen für three.js |
| `@types/web-push` | 3.6.4 | MIT | Typen für web-push |
| `@eslint/js` | 10.0.1 | MIT | Grundregeln für ESLint |
| `globals` | 17.15.1 | MIT | Liste globaler Bezeichner für ESLint |
| `sharp` | 0.35.6 | Apache-2.0 (libvips: LGPL-3.0) | Eulenbilder → WebP beim Build; seit v0.8 auch zur Laufzeit im Backend: Bilder der Bots normalisieren; seit v2.0.2 zentral für jedes hochgeladene oder importierte Bild (`backend/src/media/images.ts`: aufrecht drehen, höchstens 1.600 px, neu als WebP kodieren, danach ohne EXIF/GPS/XMP/IPTC/ICC/Kommentar geprüft, SPEC 10.11); vorkompilierte Binärdatei für amd64 und arm64, nichts wird auf dem Server kompiliert (D-16) |

## Werkzeug Kartendaten (`tools/map/`, nur Entwicklungsrechner)

| Paket / Daten | Version | Lizenz | Zweck |
|---|---|---|---|
| Natural Earth 1:10m / 1:50m (Länder, Land, Seen; ab v0.2 auch „Map Units“ für England/Schottland/Wales/Nordirland und besiedelte Orte) | 5.1.2 | gemeinfrei | Kartengeometrie, Land/Wasser-Maske, deutsche Länder- und Städtenamen (`NAME_DE`), Einwohnerzahlen (`POP_MAX`) |
| Natural Earth 1:110m Land (ab v0.3) | 5.1.2 | gemeinfrei | Weltkarte im Seitenhintergrund (`tools/map/background.ts`) |
| Natural Earth 1:10m Flüsse (weltweit und Europa), Seen (weltweit und Europa), Meere und Regionen; 1:50m Landesgrenzen (ab v1.2) | 5.1.2 | gemeinfrei | Atlas-Ebene der Karte (`tools/map/atlas.ts`): Flüsse, Seen, Grenzen, Gebirge, Wüsten, Landschafts- und Gewässernamen deutsch und englisch |
Das Werkzeug kommt ohne npm-Abhängigkeiten aus (eigene Rasterung, Douglas–Peucker-Vereinfachung, Rechteck-Zuschnitt, LAEA-Projektion in `shared/src/map/`). Quell-Dateien sind mit SHA-256 in `tools/map/sources.json` festgeschrieben.

## Werkzeug Zeitzonen (`tools/zones/`, nur Entwicklungsrechner, ab v1.2.4)

| Daten | Version | Lizenz | Zweck |
|---|---|---|---|
| tz-Datenbank (IANA), `zone1970.tab`, `zone.tab`, `tzdata.zi` aus dem Debian-Paket `tzdata` | 2026f | gemeinfrei | Hauptort jeder Zeitzone (auch unter alten Namen) für Tag und Nacht auf der Startseite ohne Anmeldung (`shared/src/map/zone-places-data.ts`, SPEC 9.11) |

## Werkzeug Abdeckungsmaske der Liveansicht (`tools/live/`, nur Entwicklungsrechner, ab v3.0.0)

| Daten | Version | Lizenz | Zweck |
|---|---|---|---|
| Sentinel-2-Europamosaik des BKG (WMS `sgx.geodatenzentrum.de/wms_sen2europe`, Ebene `rgb`, neuestes Mosaik), als transparentes PNG in 8 Stücken abgefragt | Stand 2026-12 | frei, ohne Schlüssel, mit Quellenvermerk („Europäische Union, enthält veränderte Copernicus Sentinel-Daten“, BKG) | Nur, wo es Bilder gibt (0,02°-Raster, um 6 km nach innen verkleinert, Lauflängen je Zeile), wird gespeichert (`shared/src/live/coverage-data.ts`, SPEC 8.14); keine Bilddaten im Repository. Zwischenstände in `tools/live/.cache/` (nicht im Repository) |

## Werkzeug Ortsliste der Wohnortsuche (`tools/places/`, nur Entwicklungsrechner, ab v3.1.1)

| Daten | Version | Lizenz | Zweck |
|---|---|---|---|
| GeoNames (geonames.org): `cities1000.zip`, `admin1CodesASCII.txt`, `countryInfo.txt` und `alternatenames/<Land>.zip` für die 51 Länder im Kartenausschnitt | Stand 2026-12-16 (SHA-256 in `tools/places/sources.json`) | CC BY 4.0 (Namensnennung „GeoNames“ in der Suche, in der Hilfe und im Dateikopf) | Orte ab 1.000 Einwohnern im Kartenausschnitt mit deutschem und englischem Namen, Region und Land; auf 0,01° gerundet, an Land gerückt – 60.578 Orte in `shared/src/map/places-data.ts` (SPEC 12.4). Der Browser lädt die Liste erst beim Tippen in die Ortssuche (eigener Chunk, etwa 1,8 MB, komprimiert etwa 0,6 MB, nicht im Service Worker vorgehalten). Neu erzeugen: `node tools/places/build.ts` (mit `--update` neu laden); Zwischenstände in `tools/places/.cache/` (nicht im Repository) |

## Werkzeug Passwortliste (`tools/passwords/`, nur Entwicklungsrechner, ab v1.3.1)

| Daten | Version | Lizenz | Zweck |
|---|---|---|---|
| SecLists (Daniel Miessler), `Passwords/Common-Credentials`: `Pwdb_top-1000000.txt`, `xato-net-10-million-passwords-1000000.txt`, `100k-most-used-passwords-NCSC.txt`, `Language-Specific/German_common-password-list-top-1000000.txt` | Commit `a9679c2d7018` | MIT (Copyright (c) 2018 Daniel Miessler) | Sperrliste häufiger Passwörter (SPEC 7.2): je die ersten 300.000 Einträge, davon nur 15–64 Zeichen, klein geschrieben – 9.966 Einträge in `shared/src/security/common-passwords-data.ts` (mit Quellen- und Lizenzhinweis im Dateikopf). Die Quelldateien sind mit SHA-256 in `tools/passwords/build.ts` festgeschrieben. |

Die Liste wird im Browser nur beim Erstellen eines Kontos und beim Passwortwechsel nachgeladen (eigener Chunk, etwa 190 KB, komprimiert etwa 90 KB).

**Wortlisten des Passwortvorschlags** (`tools/passwords/wordlists.ts`, ab v1.5.3; SHA-256 im Skript festgeschrieben):

| Daten | Version | Lizenz | Zweck |
|---|---|---|---|
| `german_words.shortlist.wordlist` aus github.com/diplomendstadium/wortlisten (leicht veränderte Fassung von github.com/dys2p/wordlists-de) | Commit `c22181bfaf76` | Unlicense, CC0 oder BSD-3 (Vorlage dys2p); Liste des Auftraggebers | 7.776 deutsche Wörter für den Passwortvorschlag bei der Registrierung (SPEC 7.2, 8.2), `shared/src/security/wordlist-de-data.ts` |
| EFF Large Wordlist for Passphrases (`eff_large_wordlist.txt`, Electronic Frontier Foundation) | Stand 2016-07-18 | CC BY 3.0 US (Namensnennung im Dateikopf) | 7.776 englische Wörter für den Passwortvorschlag, `shared/src/security/wordlist-en-data.ts` |

Beide Listen lädt der Browser nur auf der Seite „Konto erstellen“ und nur in der Sprache der Seite (eigene Chunks, je etwa 60–70 KB, komprimiert etwa 25 KB).

**Externer Dienst (kein Paket):** Der tägliche Abgleich mit [osv.dev](https://osv.dev) (Open Source Vulnerabilities, betrieben von Google, API frei nutzbar) sendet nur Namen und Versionen der npm-Pakete (SPEC 13 Punkt 13); keine neue Abhängigkeit (`curl` und Node.js sind schon da).

## Server (APT, Debian 13)

| Paket | Quelle | Lizenz | Zweck |
|---|---|---|---|
| `nodejs` 26.x | NodeSource `https://deb.nodesource.com/node_26.x nodistro main`, `signed-by` | MIT | Laufzeit |
| `caddy` 2.11.x | Cloudsmith `caddy/stable` (offizielle Caddy-Quelle), `signed-by` | Apache-2.0 | Reverse Proxy, HTTPS, statische Dateien |
| `age` 1.2.1 | Debian | BSD-3-Clause | Verschlüsselung der Backups |
| `tor` 0.4.9.x | Debian (`trixie` bzw. `trixie-security`, Sicherheitsupdates über unattended-upgrades) | BSD-3-Clause (mit `--enable-gpl` gebaut: GPL-3.0 für die PoW-Abwehr) | v0.9: Onion-Dienst (eigene Instanz `tor@posteulen`, SPEC 16.5) |
| `git`, `nftables`/`ufw`, `unattended-upgrades`, `ca-certificates`, `curl`, `gnupg` | Debian | GPL/LGPL/MIT | Betrieb |
| `shellcheck` 0.10.0 | Debian (nur Entwicklung und Test, D-36) | GPL-3.0 | Skriptprüfung |
| `qemu-system-x86`, `xorriso` | Debian (nur Entwicklungsrechner) | GPL-2.0 | VM-Test (D-22) |

## Bekannte Funde (`npm audit`, Stand 2026-12-22: keine offenen)

| Paket | Schwere | Advisory | Weg | Bewertung |
|---|---|---|---|---|
| `minimatch` 10.2.6 | mittel | GHSA-g3hv-75wg-m249 (DoS bei Glob-Mustern) | eslint, typescript-eslint (nur Entwicklung) | **Behoben:** per `overrides` auf 11.0.4 (`package.json`) |
| `minimatch` 11.0.4 | hoch | GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75 (Laufzeit beim Übersetzen langer Muster, `escape()`, Speicher des Muster-Caches) | eslint, typescript-eslint (nur Entwicklung) | **Behoben (v1.5.3):** `overrides` auf 11.0.9 (17 Tage alt; zieht `@isaacs/nonrecursive-glob-match` 1.1.0 nach) |
| `minimatch` 11.0.9 | niedrig | GHSA-3924-r96c-gp9w (Schlüssel wie `__proto__` umgehen die Gewichtung im gemeinsamen Muster-Cache) | eslint, typescript-eslint (nur Entwicklung) | **Behoben (v2.0.2):** `overrides` auf 11.0.10 (Sicherheitsausnahme, 9 Tage alt); heute `overrides` auf 11.0.19 |
| `@serenity-kit/opaque` 1.1.0 | – (kein Advisory) | Changelog 1.1.1 (noch nicht veröffentlicht): Speicherleck im WASM bei Aufrufen mit falsch geformten Parametern; nach einigen tausend Aufrufen bricht die Instanz | Laufzeit | Abgefangen: Jede Eingabe wird vor dem Aufruf strikt per Schema geprüft (Typ, Base64url, exakte Länge); was die Bibliothek trotzdem nicht lesen kann (z. B. kein gültiger Punkt), ergibt seit v0.6.1 `400` statt `500` (`backend/src/auth/opaque-guard.ts`). Gemessen (D-178): 60 000 solche Aufrufe → etwa 20 MB mehr Speicher, die Instanz bleibt funktionsfähig. Auf 1.1.1 wechseln, sobald veröffentlicht (Stand 2026-11-08: neueste Version 1.1.0) |

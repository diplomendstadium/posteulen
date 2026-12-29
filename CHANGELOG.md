# Changelog

Alle Versionen von PostEulen.de. Format: neueste Version oben. Jede Version enthält einen
Abschnitt **Hinweise für Betreiber**.

## v3.3.5 – Ein Schloss für übermorgen

Quantensichere Verpackung der Briefschlüssel, Adminpanel und Kontrollzentrum als eigener Dienst und „irgendein Küken“ im Eulenbasar (D-683 bis D-689). Eine Migration (`0042_v335.sql`) und eine neue Datenbank der Verwaltung (`migrations-panel/0001_v335.sql`).

**Briefe:**

- **Quantensichere Briefschlüssel (SPEC 5.12, D-683):** Der Schlüssel jedes neuen Briefs wird mit X-Wing verpackt, das X25519 und ML-KEM-768 verbindet; er bleibt zu, solange eines von beiden hält. Alles kommt aus der vorhandenen libsodium, keine neue Abhängigkeit. Ein Brief wächst dadurch um gut 2 KB.
- **Übergang (D-684):** Die App hinterlegt den neuen Schlüssel von selbst, sobald man sie nach dem Update öffnet. Kontakte, die das noch nicht getan haben, bekommen Briefe wie bisher; beim Schreiben und im Adressbuch steht ein Hinweis. Wurde der neue Schlüssel eines Kontakts einmal gesehen, führt kein Weg zurück: Fehlt er plötzlich, warnt die App und sperrt den Versand.
- **Unverändert:** Sicherheitsnummern und „verglichen“, ältere Briefe, Unterschriften (Ed25519), Anmeldung (OPAQUE) und Sicherungen (age). README und Hilfe nennen das beim Namen (D-685).

**Sicherheit auf dem Server (SPEC 3, 4.1, 16.3, D-687 bis D-689):**

- **Eigener Dienst für Adminpanel und Kontrollzentrum:** `posteulen-panel.service` mit eigenem Benutzer und eigener Datenbank für Passwörter, Sitzungen, Zwei-Faktor-Anmeldung und Schalter. Wer die App der Spieler übernimmt, kommt an nichts davon heran und kann keine Root-Helfer mehr anstoßen. Das war der größte offene Punkt aus beiden Audits. Die Spieldaten sind weiter für beide Dienste erreichbar.

**Spiel:**

- **„Irgendein Küken“ (SPEC 9.13, D-686):** Beim eigenen Angebot im Eulenbasar genügt „Küken“, ohne Art und Geschlecht.

**Tests:** `shared/test/v335.test.ts` (Testvektoren des X-Wing-Drafts), `backend/test/v335.test.ts`, `backend/test/v335-processes.test.ts` (zuletzt mit zwei echten Prozessen), `e2e/v335.spec.ts`. Der VM-Test prüft die Trennung auf dem Server, die Übernahme der Zugänge beim Update, den Rückfall auf die vorige Version und die Wiederherstellung beider Datenbanken.

**Abhängigkeiten:** unverändert; neuere Versionen sind jünger als drei Tage oder passen noch nicht zusammen.

### Hinweise für Betreiber

- **Update wie immer** mit `sudo posteulen-update`. Es legt den Benutzer `posteulen-panel` und den neuen Dienst an und zieht die Zugänge um.
- **Einmal neu anmelden:** Offene Sitzungen in Adminpanel und Kontrollzentrum enden mit dem Update. Passwörter und Zwei-Faktor-Anmeldung bleiben dieselben.
- **Dienste:** Starten, anhalten und neu starten musst du weiter nur `posteulen`; `posteulen-panel` macht mit. Die Protokolle der Panels stehen in `journalctl -u posteulen-panel`.
- **Sicherungen:** Neben `posteulen-…sqlite.age` liegt jetzt `posteulen-panel-…db.age`. Wer Sicherungen mit einem eigenen Muster abholt, nimmt sie dazu. Bei der Wiederherstellung kommen beide zurück (README, Abschnitt 5); ohne die zweite helfen `sudo posteulen-cli admin-reset` und `bots-reset`.
- **Rückfall** auf 3.3.4 geht wie gewohnt mit `--rollback`; die Zugänge wandern dabei zurück.
- **Eigene Skripte**, die Schalter in `/var/lib/posteulen` lesen (`tor-switch`, `auto-update-switch`, `osv-switch` …): Sie liegen jetzt in `/var/lib/posteulen-panel`.
- **Arbeitsspeicher:** Der zweite Dienst braucht zusätzlich rund 125 MB (gemessen kurz nach dem Start auf einem Server mit Debian 13).

## v3.3.4 – Küken auf dem Markt

Küken im Eulenbasar, leichtere Bedingungen für aktive Spieler, seltener kranke Eulen und die Reparaturen aus dem externen Audit vom 29. Dezember 2026 (D-674 bis D-682). Eine Migration (`0041_v334.sql`).

**Spiel:**

- **Küken im Eulenbasar (SPEC 9.13, D-676):** Küken mit Namen lassen sich tauschen, sobald sie zu Hause sind und aus ihrem Gelege keines mehr verschenkt werden muss. Angebote zeigen, ob es um ein Küken geht; beim eigenen Angebot wählt man „erwachsen“ (vorgewählt), „Küken“ oder „egal“. Den Weg ins neue Zuhause übernimmt eine kostenlose Eule des Postamts; sieben Tage nach der Ankunft ist das Küken erwachsen. Ein Tausch zählt wie bisher für beide als Geschenk.
- **Aktive Spieler (SPEC 9.1.5, D-675):** Verschenken und tauschen darf jetzt, wer in den letzten 14 Tagen an mindestens 5 Tagen (bisher 7) aktiv war und mindestens 3 Briefe an Menschen geschickt und 3 von Menschen bekommen hat. Bisher zählten nicht Briefe, sondern **Tage** mit Brief, und zwar vier: Wer mit einer Brieffreundschaft alle drei Tage in die App schaute, konnte das nie erreichen; jetzt genügt es.
- **Krankheit (SPEC 9.8, D-677):** Wahrscheinlichkeit 1/60 je Tag statt 1/30, mit Pflegebonus 1/200 statt 1/100.

**Aus dem Audit – Sicherheit:**

- **Eigene Regeln für Adminpanel und Kontrollzentrum greifen wirklich (H-01, D-678):** Dateien in `/etc/posteulen/local` – etwa die IP-Freigabeliste – hatten nie eine Wirkung. Caddy durfte das Verzeichnis nicht betreten und überging sie still; außerdem stand die Regel in der Reihenfolge von Caddy hinter der App. Jetzt sind die Rechte richtig, die Regeln stehen vor der App, und eine nicht lesbare Datei hält die Konfiguration mit einer klaren Meldung an.
- **Fehlversuche zählen vor der Prüfung (H-02, M-03, L-01, L-02, D-679):** Viele gleichzeitige Anfragen brachten mehr als die erlaubten Versuche bei Codes der Zwei-Faktor-Anmeldung und Passwörtern. Auch das Einschalten der Zwei-Faktor-Anmeldung und die erneute Passwortabfrage der Panels haben jetzt eine Höchstzahl bzw. Wartezeit und Captcha.
- **Installation (M-01, M-10):** `install.sh` nimmt ohne `--ref` die neueste gültig **signierte** Version, das Adminpanel bietet nur noch solche an, und die Firewall öffnet den Port, auf dem SSH wirklich läuft (bisher immer 22 – mit anderem Port sperrte man sich aus).
- **Tor-Schalter der Panels (M-05, D-680):** Ein im Adminpanel für das Tor-Netz abgeschaltetes Adminpanel oder Kontrollzentrum zeigt dort auch keine Anmeldeseite mehr und wird nicht mehr angekündigt. Außerdem geht kein Umschalten mehr verloren: Wer einen Tor-Schalter umlegte, während der Server den vorigen gerade fertig anwandte, wurde bisher womöglich übergangen.
- **Helfer mit root-Rechten (M-04):** Nächtliche Sicherung und Tor-Helfer laufen abgeschottet wie die anderen; der Tor-Helfer rührt Firewall und SSH nicht mehr an.
- **Einbruchsspuren (M-13, D-681):** Jede Übernahme mit „Ist in Ordnung“ steht dauerhaft in einer Datei, die nur root lesen und schreiben kann. `sudo posteulen-cli ioc` zeigt sie zusammen mit den offenen Funden, ohne den überwachten Dienst zu fragen.
- **Sicherungen (M-11, M-12):** Fertige Dateien stehen erst nach dem Schreiben auf die Platte unter ihrem Namen; Reste abgebrochener Läufe verschwinden. Die Anleitung zur Wiederherstellung legt die entschlüsselte Datenbank nicht mehr in `/tmp` ab und nennt den Weg für Tor-only-Instanzen.
- **Ereignisverbindungen und Basar (L-03, L-06):** Eine abgelöste Verbindung kann die neue nicht mehr abmelden; Änderungen im Basar zählen als teure Anfragen.

**Aus dem Audit – Spiel:**

- Der Entwurf eines Chats verschwindet in derselben Transaktion, in der der Brief losfliegt, auch bei Briefen an Bots (M-02).
- Zwei gleichzeitige Hilfen in der Rettungsstation oder eine Einweisung zur selben Zeit zählen nicht mehr falsch (M-06).
- Ein frisch erwachsenes Küken zählt erst ab diesem Moment als Partner (M-07).
- Während der Frist vor der Kontolöschung bleiben Angebote im Basar sichtbar (M-08); rastende Eulen und ihre Briefe werden bei der endgültigen Löschung mit abgewickelt (M-09).
- Spontane Antworten der Bots werden nach einem Neustart neu geplant (M-14); eine Eule, deren Geschenkflug umkehrte, beginnt ihren Leerlauf neu (M-15); die Höchstzahl eigener Eulen gilt an allen Stellen gleich, samt Geschenken unterwegs (M-16).
- Geschenke und Tausche mit Sonderstatus sperren nach dessen Ende nicht mehr (L-04); ungenutzte Reste im Code sind weg (L-10).

**Bewusst anders oder nicht übernommen (D-674):** L-05 ließ sich nicht nachstellen. Das Ticket der Zwei-Faktor-Anmeldung wird nicht an die IP-Adresse gebunden (Handys wechseln das Netz). Die Trennung der drei Oberflächen in eigene Prozesse bleibt ein eigenes Vorhaben.

**Kryptografie:** SPEC 5.12 hält fest, welche Bausteine künftigen Quantencomputern standhalten und welche nicht (die Verpackung der Briefschlüssel und die Anmeldung nicht), und was sich ohne Umbau austauschen lässt (D-682). README und Hilfe sagen es ebenfalls.

**Dokumentation und Tests:** Audit in `audits/`, README DE/EN; Datenschutzerklärung nennt jetzt auch das 15-Tage-Log der Aktivität und alles, was die Admin-Info enthält (L-09); veraltete Zahlen und Beispiele berichtigt (L-07, L-08). Neu: `backend/test/v334.test.ts` (ein Test je Befund, die Zähler mit echten gleichzeitigen Anfragen). Der VM-Test sperrt das Adminpanel mit einer eigenen Regel und erwartet 403, prüft den SSH-Port, die Tor-Schalter der Panels, die abgeschotteten Helfer und das Aufräumen halber Sicherungen; er testet das Update jetzt auch dann von der vorigen Version, wenn HEAD das neue Tag schon trägt (L-11).

**Abhängigkeiten:** `libsodium-wrappers-sumo` 0.9.0, `three` 0.188.0, Schriften `@fontsource/*` 6.0.0, `vite` 8.4.6, `@sveltejs/vite-plugin-svelte` 7.4.0, `typescript-eslint` 8.77.0, `svelte-check` 4.8.2, `globals` 17.15.1, Override `minimatch` 11.0.27, Lockfile neu (Stichtag 2026-12-26).

### Hinweise für Betreiber

- **Update wie immer** mit `sudo posteulen-update`. Die Migration `0041` läuft dabei automatisch.
- **Wichtig, wenn du eigene Dateien in `/etc/posteulen/local` hast** (auch über `--admin-allowlist` angelegt): Sie wirken ab diesem Update zum ersten Mal. Prüfe **vorher**, ob deine heutige IP-Adresse in der Freigabeliste steht – sonst kommt beim Adminpanel „403“. Aussperren kannst du dich nicht: Per SSH die Datei anpassen und `sudo /opt/posteulen/current/deploy/configure.sh` ausführen. Unter der Onion-Adresse sieht Caddy nur `127.0.0.1`; wer das Panel dort weiter nutzen will, nimmt diese Adresse in die Liste auf. Einstellungen für die ganze Seite (`tls`, `bind`, `log`) sind in `admin-*.caddy` und `bots-*.caddy` nicht möglich; mit ihnen bricht das Update ab und nimmt sich selbst zurück.
- **Angebote im Basar** aus der Zeit vor dem Update suchen weiter erwachsene Eulen.
- **Neuer Befehl:** `sudo posteulen-cli ioc` zeigt Einbruchsspuren und alle bisherigen Übernahmen.
- **Eigene, unsignierte Stände:** `install.sh --ref <Branch oder Commit>` braucht `--no-verify-tags`; das Adminpanel meldet für unsignierte Tags keine neue Version.

## v3.3.3 – Zwei Nachzügler im Postsack

Zu Unrecht als unlesbar gemeldete Briefe aus den ersten Wochen werden neu geprüft, und fehlende Programmdateien ergeben 404 (D-672, D-673). Eine Migration (`0040_v333.sql`).

- **Fälschlich als unlesbar gemeldete Briefe (SPEC 8.4, D-672):** Vor v1.3.0 (21. November 2026) prüfte die App Briefe manchmal, bevor alle Schlüssel geladen waren, und meldete gültige als unlesbar. Beim Absender stand seitdem „Die Eule hat den Brief unterwegs verloren“, auch wenn der Empfänger den Brief längst lesen konnte. Die Migration setzt verschlüsselte Briefe, die vorher ankamen, einmalig auf „ungelesen“ zurück; die App des Empfängers prüft sie beim nächsten Öffnen neu und meldet nur, was wirklich unlesbar ist.
- **Fehlende Programmdateien (SPEC 6, D-673):** Fragt eine noch offene Seite nach einem Update eine Programmdatei an, die es nicht mehr gibt, antwortet Caddy mit `404` und `no-store`. Bisher kam die Startseite, mit der Erlaubnis, sie ein Jahr lang unter dem Namen der Programmdatei zu behalten; auch der Service Worker hob sie auf.

**Tests:** `backend/test/v333.test.ts`, `e2e/assets.spec.ts`; der VM-Test prüft vorhandene und fehlende Programmdateien gegen Caddy auf allen drei Seiten.

**Abhängigkeiten:** unverändert; alle neueren Versionen sind jünger als drei Tage oder passen noch nicht zusammen.

### Hinweise für Betreiber

- **Update wie immer** mit `sudo posteulen-update`. Die Migration `0040` läuft dabei automatisch, das Update schreibt die Caddyfile neu; eigene Anpassungen in `/etc/posteulen/local` bleiben.
- **Alte Briefe:** Empfänger können dadurch einmal einen Brief von vor dem 21. November als ungelesen sehen. Erscheint danach ein neuer Eintrag „Briefe (Kryptografie)“ im Fehlerprotokoll, war der Brief wirklich unlesbar; der Eintrag nennt die Ursache.

## v3.3.2 – Trockengelegte Briefe

Drei Einträge aus dem Fehlerprotokoll aufgeklärt, ein Hinweis nach dem Update auch in Adminpanel und Kontrollzentrum und bunte Zahlen im README (D-667 bis D-671). Eine Migration (`0039_v332.sql`).

**Briefe:**

- **Begleitbriefe zu Küken wieder lesbar (SPEC 5.8, D-669):** Wer zwischen v2.0.1 und v3.2.1 ein Küken allein über den Knopf „verschenken“ der Eule mit Begleitbrief verschickte, versiegelte den Brief als „Begleitbrief zu Eule“, gespeichert wurde er als „Begleitbrief zu Küken“. Weil die Briefart zu den geschützten Angaben gehört, ließ er sich danach weder beim Empfänger noch beim Absender öffnen (Fehlerprotokoll: „Entschlüsselung fehlgeschlagen“). Neue Briefe sind seit v3.3.0 in Ordnung; die alten öffnet die App jetzt mit einem zweiten Versuch nur für genau diese Verwechslung, mit allen übrigen Prüfungen. Als nass gemeldete gelten wieder als ungelesen.
- **Abgerissener Versand (SPEC 6, D-670):** Bricht die Verbindung mitten im Hochladen ab, stand das als „Unerwarteter Fehler bei POST /api/letters/send“ (`ECONNRESET`) im Fehlerprotokoll. Es war kein Fehler des Servers: Der Brief wurde nicht abgeschickt, sein Text blieb im Editor. Der Server schreibt dafür keinen Eintrag mehr.
- **Klarere Ursachen im Fehlerprotokoll (SPEC 13 Punkt 7):** „Entschlüsselung fehlgeschlagen“ unterscheidet, ob schon der Briefschlüssel oder erst der Inhalt nicht zu öffnen war, und verweist nur noch dort auf Schlüsselwechsel und Kontakt-Tresor, wo sie die Ursache sein können.

**Adminpanel und Bots-Kontrollzentrum:**

- **Hinweis nach dem Update (SPEC 16.3, D-667, D-668):** Eine noch offene Seite der vorigen Version zeigt oben „Es gab ein Update. Bitte lade diese Seite neu …“ mit dem Knopf „Neu laden“, auch auf der Anmeldeseite. Seiten, die noch von v3.3.1 oder älter offen sind, kennen den Balken nicht; sie bekommen bei der Anmeldung die Meldung „Die App ist veraltet. Bitte neu laden.“

**Dokumentation und Tests:** Ganz oben in README DE/EN stehen sechs Schilder mit Zahlen zum Projekt, geschrieben von `npm run readme:stats` (SPEC 16.4, D-671). Neue Tests: `backend/test/v332.test.ts`, `web/test/v332.test.ts`, `e2e/v332.spec.ts`; erweitert `shared/test/letter.test.ts` und `shared/test/docs.test.ts`.

**Abhängigkeiten:** `svelte` 5.63.0, Lockfile neu (Stichtag 2026-12-20). Neuere `typescript`-, `typescript-eslint`-, `three`- und `vite`-Versionen sind jünger als drei Tage oder passen noch nicht zusammen und kommen mit einer späteren Version.

### Hinweise für Betreiber

- **Update wie immer** mit `sudo posteulen-update`. Die Migration `0039` läuft dabei automatisch; sie ändert keine Tabellen, sondern setzt nur als nicht lesbar gemeldete Begleitbriefe zu Küken auf „ungelesen“ zurück.
- **Adminpanel und Kontrollzentrum nach diesem Update einmal neu laden**, falls sie noch offen sind – der neue Hinweis erscheint erst ab dem nächsten Update von selbst.
- **Alte Einträge im Fehlerprotokoll** („Unerwarteter Fehler bei POST /api/letters/send“ mit `ECONNRESET`, „Entschlüsselung fehlgeschlagen“) bleiben stehen und können gelöscht werden.

## v3.3.1 – Ordnung auf der Stange

Eine selbst gewählte Reihenfolge der eigenen Eulen, Schutz gegen Zugriffe beim Serveranbieter, nachgewiesene Unterstützung von arm64-Servern samt Umzug zwischen den Architekturen und ein allgemeiner Test für Abstände (D-660 bis D-666). Eine Migration (`0038_v331.sql`).

**Eulen:**

- **Reihenfolge der eigenen Eulen (SPEC 8.10, D-663, D-664):** Neue Karte „Reihenfolge deiner Eulen“ in den Einstellungen mit sechs Möglichkeiten: „Nach Dienstalter (Standard)“, „Eulenkunde: vom Waldkauz zum Phönix“ (Art nach Preis, dann Weibchen vor Männchen, dann Name), „Eulenkunde: vom Phönix zum Waldkauz“, „Damen zuerst: vom Waldkauz zum Phönix“ (Geschlecht, Art nach Preis, Name), „Herren zuerst: vom Phönix zum Waldkauz“ (die genaue Umkehrung) und „Schnellste Schwingen zuerst“ (aktuelle Geschwindigkeit mit Motivation, Küken zuletzt). Die Wahl gilt sofort und auf allen Geräten in „Meine Eulen“ (Gruppen bleiben), bei der Eulenwahl im Editor (eigene vor Leiheulen), bei den Überbringern für Gold und Küken, bei den geliehenen Eulen im Postamt und im Eulenbasar.

**Oberfläche:**

- **Abstände (SPEC 14, D-665):** Die Karten „KI-Einstellungen“ im Adminpanel und „Export und Import“ im Kontrollzentrum halten wieder Abstand zur nächsten Karte, der Knopf „Wohnort übernehmen“ zur Karte darüber. Ein neuer allgemeiner Test prüft auf allen Seiten der App (Deutsch und Englisch, vier Breiten), im Adminpanel und im Kontrollzentrum, dass keine Karte, kein Rahmen und kein Kasten an seinem Nachbarn klebt.

**Server und Betrieb:**

- **Schutz gegen Zugriffe beim Serveranbieter (SPEC 16.2, D-660, D-661):** Installation und jedes Update entfernen den QEMU-Gastagenten (`qemu-guest-agent`), sperren seine Unit und schalten cloud-init nach der Einrichtung ab (`/etc/cloud/cloud-init.disabled`) – jeweils nur, wenn es das auf dem Server gibt; auf einem Raspberry Pi oder eigenen Rechner ändert sich nichts. Die Einbruchsprüfung kennt die Sperre.
- **arm64 (SPEC 16.1, D-662):** Der Installer erkennt amd64 und arm64 selbst, der Server baut die passende Fassung aus den Quellen; alle Abhängigkeiten gibt es für beide. Backups lassen sich zwischen beiden Architekturen in beide Richtungen übertragen. Der VM-Test prüft das auf Wunsch (`POSTEULEN_VM_ARM64=1 npm run test:vm`, dauert wegen der Emulation viele Stunden) mit einem Umzug vom amd64- auf einen arm64-Server und einem Backup zurück; die emulierte VM nutzt das CPU-Modell Neoverse N1, weil Node 26 mit QEMUs Modell „max“ manche Dateien falsch übersetzte (ein Fehler der Emulation, nicht von PostEulen oder echter ARM-Hardware).

**Dokumentation und Tests:** Hilfe DE/EN, Regelwissen des Erklärbärs, README DE/EN mit neuem Kapitel „Auf den Schultern von Riesen“ und Abschnitten zu Härtung und Umzug; bei der Wiederherstellung auf einem neuen Server wird `age` jetzt vor dem Entschlüsseln der Onion-Schlüssel installiert (auf einem frischen Server fehlte es; gefunden vom Umzugstest auf arm64). Neue Tests: `shared/test/v331.test.ts`, `backend/test/v331.test.ts` (Einstellung, Eulenwahl, Härtung in einem eigenen Namensraum), `e2e/v331.spec.ts`, `e2e/spacing-helpers.ts` (eingebunden in `e2e/layout.spec.ts`, `e2e/admin.spec.ts`, `e2e/v080.spec.ts`); der VM-Test prüft Gastagent und cloud-init vor und nach Installation und Update.

**Abhängigkeiten:** `svelte` 5.62.0, Override `minimatch` 11.0.19, Lockfile neu (Stichtag 2026-12-19). Svelte 5.62 meldet `use:`, `class:` und `{@const}` als veraltet; alle Komponenten nutzen jetzt Attachments, Klassen-Objekte und `{const … = $derived(…)}` (D-666). Neuere `typescript`-, `typescript-eslint`-, `three`- und `vite`-Versionen sind jünger als drei Tage oder passen noch nicht zusammen und kommen mit einer späteren Version.

### Hinweise für Betreiber

- **Update wie immer** mit `sudo posteulen-update`. Die Migration `0038` läuft dabei automatisch (neue Spalte `users.owl_order`, Standard „Nach Dienstalter“).
- **QEMU-Gastagent und cloud-init:** Das Update entfernt `qemu-guest-agent`, falls installiert, sperrt ihn und schaltet cloud-init ab, falls vorhanden. Die Funktion „Root-Passwort zurücksetzen“ in der Konsole des Anbieters wirkt danach nicht mehr – der Zugang per SSH-Schlüssel bleibt unverändert. Vor einem Umzug oder einer Vergrößerung der Festplatte über das Kundenmenü des Anbieters kann cloud-init nötig sein: `sudo rm /etc/cloud/cloud-init.disabled`, danach neu starten; das nächste Update schaltet es wieder ab.
- **Umzug auf einen arm64-Server (oder zurück):** wie jede Wiederherstellung (README, Abschnitt „Sicherungen“) – auf dem neuen Server installieren, Backup und Geheimnis-Datei einspielen; die Architektur spielt keine Rolle.

## v3.3.0 – Frischer Wind im Eulenturm

Neue Arten, Küken mit Überbringer, eine Mindestflugzeit, Eulengeschenke der Bots, eine Liveansicht in 3D ohne Kanten, KI über OpenAI oder OpenRouter und freiwillige Fehlerberichte zu nicht lesbaren Briefen (D-645 bis D-659). Eine Migration (`0037_v330.sql`).

**Eulen:**

- **Zwei seltene Arten (SPEC 9.2.2, Anhang B, D-645):** Zimtwangenkauz (48 km/h, 425 Energie, 22 % Erholung pro Stunde) und Moosohreule (44 km/h, 630 Energie, 23 %), beide für kurzes und langes Pergament, mit vollständigen Bildsätzen, Leckerlis (Zimtsterne, Lebkuchenkrümel) und Farben der Liveansicht. Es gibt sie weder in der Menagerie noch im Postamt und nie wild – nur als Eulengeschenk eines Bots und per Gutschein (auch bei „zufälliger Art“). Die Höchstzahl eigener Eulen wächst damit auf 23. Die Update-Nachricht verschweigt sie absichtlich (D-646).
- **Gutscheine für Küken (SPEC 13 Punkt 9, D-647):** Ein Gutschein für eine Eule bringt sie wahlweise erwachsen oder als Küken (nach 7 Tagen erwachsen); der Phönix kommt immer erwachsen.
- **Zahl der eigenen Eulen (SPEC 8.5, D-649):** Ganz unten unter „Meine Eulen“ steht, wie viele eigene Eulen man hat und wie viele höchstens erlaubt sind.
- **Küken fliegen nicht mehr selbst (SPEC 9.9, D-651):** Eine erwachsene Eule, die Gold tragen kann, bringt sie – eine eigene, die danach heimfliegt, oder eine Leiheule zum üblichen Preis. Muss ein Küken verschenkt werden und gibt es weder eine passende eigene Eule noch Gold für eine Leiheule, leiht das Postamt kostenlos eine; beim Los fliegt immer eine kostenlose Eule. Die Auswahl zeigt je Überbringer die Ankunft. Der Überbringer bekommt allein die Kilometer und bringt das Küken beim Umkehren zurück. In den Urlaub fliegen Küken weiter selbst.
- **Mindestflugzeit (SPEC 9.4.7, D-652):** Jede Teilstrecke zwischen zwei Halten dauert mindestens 5 Minuten in der Luft; kürzere werden zu einem natürlich gekrümmten Weg in normalem Tempo (Bogen, bei sehr nahen oder gleichen Orten eine Runde). Gilt für alle Flüge, auch Bots, Kükenüberbringer und Urlaub; Kilometer, Energie und Schlaf zählen auf dem ganzen Weg.

**Kontakte und Bots:**

- **Umzug mit Nachricht (SPEC 7.3, D-648):** Bestätigte Kontakte bekommen ohne Push eine Systemnachricht mit der Entfernung zum eigenen Wohnort.
- **Eulengeschenke der Events (SPEC 10.8, Anhang S, D-650):** eine oder mehrere Arten (je Spieler gleich verteilt), erwachsen oder als Küken, Namen vom Spieler, aus der Standardliste oder aus einer eigenen Liste des Events (jeder Name zuerst einmal); alles wird einmal beim Ausführen gelost und gespeichert. Ein Eulengeschenk kommt immer mit Brief, bei 2 oder 3 Arten mit eigenen Brieftexten je Art. Eulen aus Events ziehen auch bei voller Voliere ein. Ein Küken braucht als Überbringer eine Eule, die Gold trägt.
- **KI-Einstellungen (SPEC 10.5, 13 Punkt 5, D-655, D-656):** OpenAI und OpenRouter nebeneinander, je eigener verschlüsselter Key, durchsuchbare Modellliste, freie Eingabe und Verbindungstest. Ein aktiver Anbieter für alle KI-Funktionen, auf Wunsch einmaliger Rückgriff auf den anderen; Tageslimits gemeinsam. OpenRouter fragt standardmäßig nur Anbieter mit Zero Data Retention an und umgeht das nie selbst; Modelle mit Datenspeicherung werden deutlich gewarnt. An OpenRouter gehen weder `HTTP-Referer` noch `X-Title`.

**Liveansicht in 3D (SPEC 8.14, D-653, D-654):**

- Keine Kanten mehr in den Ecken großer und breiter Fenster (16:9, 21:9, 32:9, Vollbild): waagerechter Bildwinkel höchstens 100°, die geladene Fläche folgt der Form des Bildschirms, dem Gefälle unter der Eule und dem vorausberechneten Weg der nächsten zwei Minuten (auch Kurven und Runden kurzer Strecken); Auflösung nach Fläche und Gerät (starke Desktop-Geräte 3.072 Pixel), Dunst nur am Ende der geladenen Fläche.
- Fehlen Satellitenbilder, zeichnet die Ansicht das Gelände aus den Höhen im Stil der Spielkarte; Bilder blenden sich sanft ein, Höhen kommen bei Bedarf allein.

**Freiwillige Fehlerberichte (SPEC 8.4.2, 13 Punkt 7, D-657, D-658):**

- Unter einem Brief, den das eigene Gerät nicht anzeigen kann, steht „Fehlerbericht senden“. Ein Klick versucht es zuerst noch einmal (Tresor-Abgleich, Brief neu laden, dieselben Prüfungen; nichts wird zurückgesetzt). Ist der Brief danach lesbar, erscheint er mit einem Hinweis, ein Bericht bleibt möglich.
- Ein Einwilligungsfenster zeigt Zweck, Daten, Empfänger, Dauer und jeden einzelnen Wert. Gesendet wird nur nach Zustimmung. Der Bericht enthält nur Angaben aus einer abgeschlossenen, in App und Server streng geprüften Positivliste: Versionen, Browser- und Systemfamilie mit Hauptversion, Geräteart, Fehlercode, Schritt, Ursache, Zeiten auf die Minute, Zustand von Schlüsseln, Tresor und Speicher. Niemals enthalten sind Inhalte, Längen, Schlüssel, Signaturen, Namen, Kennungen, IP-Adressen oder User-Agent-Zeichenketten. Die Verschlüsselung bleibt unverändert.
- Grenzen: einer je Beteiligtem und Brief (auch parallel und nach dem Löschen), 10 je Konto und Tag, 120 je Stunde auf der Instanz. Die Fall-ID entsteht per HMAC aus der Brief-ID und ist für beide Seiten gleich. Berichte werden 30 Tage nach Eingang gelöscht.
- Im Adminpanel tragen solche Einträge „mit Fehlerbericht“ und werden nie zusammengefasst. Sie zeigen beide Seiten nebeneinander mit markierten Unterschieden und Hinweisen auf mögliche Ursachen (als Vermutung); Kopieren und JSON gibt es je Bericht und je Paar. „Alle Fehlermeldungen kopieren“ kopiert das ganze Protokoll als Text. Turmwächter erfahren nur, dass ein Bericht vorliegt. Die automatische Meldung nicht lesbarer Briefe bleibt unverändert.

**Dokumentation und Tests:** Datenschutzerklärung DE/EN mit neuem Abschnitt „Freiwillige Fehlerberichte“ und OpenRouter, Hilfe DE/EN, Regelwissen des Erklärbärs, README DE/EN, Startseite. Neue Tests: `shared/test/v330*.test.ts`, `backend/test/v330*.test.ts`, `web/test/v330*.test.ts`, `e2e/v330*.spec.ts` sowie Ergänzungen in `e2e/admin.spec.ts`. Die E2E-Tests der Geschenkregel und des Basar-Tauschs berücksichtigen die Geschenkfeiertage (D-659).

**Abhängigkeiten:** Override `minimatch` 11.0.16, Lockfile neu (Stichtag 2026-12-17); alle direkten Pakete sind weiterhin die neuesten. Neuere `svelte`-, `three`- und `vite`-Versionen sind jünger als drei Tage und kommen mit der nächsten Version.

### Hinweise für Betreiber

- **Update wie immer** mit `sudo posteulen-update`. Die Migration `0037` läuft dabei automatisch: neue Spalten für Gutscheine, Events, Flüge, Urlaub, Briefe, Konten und Fehlerprotokoll sowie die Tabelle `diagnosis_reports`. Ein Zurückspielen der vorigen Version braucht wie immer die Sicherung von vor dem Update.
- **KI:** Der Bereich im Adminpanel heißt jetzt „KI-Einstellungen“. Ein vorhandener OpenAI-Key und das Modell bleiben erhalten, OpenAI bleibt aktiv – **es ist nichts zu tun**. OpenRouter ist optional; der Server braucht dafür ausgehende Verbindungen zu `openrouter.ai` (Port 443). Die Admin-API heißt jetzt `/api/ai/…` statt `/api/openai/…` (nur relevant für eigene Skripte). Die Geheimnis-Datei bleibt unverändert; der Schlüssel für den OpenRouter-Key wird daraus abgeleitet.
- **Datenschutzerklärung:** Wer eine eigene Fassung pflegt, ergänzt OpenRouter (OpenRouter, Inc., USA; Zero Data Retention) und die freiwilligen Fehlerberichte (siehe die mitgelieferte Fassung unter „Datenschutz“).
- **Fehlerprotokoll:** Fehlerberichte erscheinen als eigene Einträge „mit Fehlerbericht“ und werden 30 Tage nach Eingang gelöscht, auch wenn der Eintrag noch steht. Neu: `GET /api/errors/export` (reiner Text aller Einträge).
- **Bots-Kontrollzentrum:** Bestehende und archivierte Events bleiben, wie sie sind. Neue Eulengeschenke brauchen einen Brief; mit Küken und eigener Bot-Eule muss diese Gold tragen. Exportdateien mit den neuen Feldern (`gift.species` als Liste, `chick`, `naming`, `names`, `speciesTexts`) lassen sich erst ab 3.3.0 importieren; ältere Dateien bleiben gültig.
- **Laufende Flüge:** Kükenflüge, die vor dem Update losgeflogen sind, enden nach der alten Regel; laufende Flugpläne behalten ihre geraden Teilstrecken. Die Mindestflugzeit gilt für alles, was nach dem Update geplant wird.

## v3.2.1 – Zwei lose Federn

Zwei Fehler, die beim Prüfen von 3.2.0 in den Ende-zu-Ende-Tests unter WebKit auffielen; beide gab es auch schon vorher (D-642, D-643). Keine Migration, keine neuen Jobs.

**Oberfläche:**

- **Erster Besuch (SPEC 15):** Die Seite lädt nicht mehr neu, wenn der erste Service Worker sie übernimmt. Wer gleich nach dem ersten Aufruf zu „Konto erstellen“ wechselte, solange sich der Service Worker noch aktivierte, bekam in Safari ein leeres Formular: WebKit meldet das Übernehmen per `clients.claim()` als Wechsel des Controllers. Neu geladen wird nur noch, wenn die Seite selbst eine neue Version gesehen hat (`web/src/lib/sw-updates.ts`).
- **Passwortwechsel (SPEC 5.6):** Die App meldet sich nach einem Passwortwechsel nicht mehr selbst ab. Die Live-Verbindung kündigte die Systemnachricht „Passwort geändert“ an, bevor die Antwort mit dem neuen Cookie da war; das Nachladen ging mit der alten Sitzung hinaus und bekam `401`. Anfragen, die während des Austauschs der Sitzung entstehen, warten jetzt auf das neue Cookie; eine, die schon knapp davor hinausging, wird nach einem `401` einmal mit der neuen Sitzung wiederholt; ein zweites `401` meldet weiterhin ab.

**Tests:** `web/test/sw-updates.test.ts` (erster Besuch, Übernahme während des Aktivierens, echte neue Version, wartende Version), `web/test/api.test.ts` (Anfragen während und knapp vor dem Passwortwechsel, zweites `401`, `401` außerhalb), beide mit Gegenprobe. E2E: Im WebKit-Profil warten Erwartungen bis zu 15 und Tests bis zu 90 Sekunden – gemessen hält WebKit im vollen parallelen Lauf beim ersten Zeichnen einer Seite 4 bis 8 Sekunden an (D-644); der Test „Die Eule landet“ rechnet die Landung von der Uhr der Seite statt von einem festen Zeitpunkt. VM-Test: Das Socket-Verzeichnis entsteht im `ExecStartPre` (seit 3.2.0), die Prüfungen von `sshd -T` und `ss` lesen die Ausgabe erst ein.

**Abhängigkeiten:** `@playwright/test` 1.66.1 (neue Browser-Builds), `fast-check` 5.0.1, Lockfile neu (Stichtag 2026-12-17); Node.js der Entwicklung 26.15.1. `typescript` bleibt bei 6.0.3 (D-11).

### Hinweise für Betreiber

- Keine Migration, keine neuen Pfade oder Rechte. Update wie immer mit `sudo posteulen-update`.

## v3.2.0 – Von außen geprüft

Antwort auf das erste externe Audit (16.12.2026, geprüft wurde v3.1.1; Bericht in `audits/`, Zusammenfassung im README unter „Von außen geprüft“; D-627 bis D-641). Befunde S-01 bis S-19, B-01 bis B-14 und D-01 bis D-25 sind behoben, bis auf die volle Prozesstrennung (S-01, Restrisiko in SPEC 3) und die Verschlüsselung der Bot-Briefe auf dem Server (S-10, D-637).

**Sicherheit im Browser:**

- **Lokale Kopie der Schlüssel (S-04, D-628):** Jeder Browser hält eine verschlüsselte Kopie der Tresor-Einträge seines Kontos in IndexedDB und vergleicht sie mit dem, was der Server liefert. Fehlt ein Eintrag auf dem Server, ist er älter oder nicht lesbar, gilt das wie ein geänderter Schlüssel: Warnung und Versandsperre, kein stilles Neu-Vertrauen. Beim Abmelden wird die Kopie gelöscht. Ein zweites Gerät, das einen Kontakt noch nicht kennt, kann dadurch einmal zu viel warnen – das ist gewollt.
- **Klartext nur von Bots (S-03, D-629):** Unverschlüsselte Briefe zeigt die App nur noch von Bots und als Systemnachricht. Ein unverschlüsselter Brief eines Menschen gilt als unlesbar (Grund `unsealed` im Fehlerprotokoll).

**Grenzen auf dem Server:**

- **Unix-Sockets statt offener Ports (S-12, D-630):** Backend, Adminpanel und Kontrollzentrum lauschen unter `/run/posteulen` auf Sockets, die nur Caddy öffnen kann (Gruppe `posteulen-web`); `trustProxy` gilt nur dort. Caddys eigene Verwaltung lauscht auf `/run/caddy/admin.sock` statt auf `localhost:2019` (S-02). Ohne Sockets (Entwicklung) bleibt es bei TCP auf 127.0.0.1.
- **Statusdateien gehören root (S-06, D-631):** Ergebnisse von Update-, osv.dev-, Blocklisten- und Einbruchsprüfung liegen in `/var/lib/posteulen-status` (root, für den Dienst nur lesbar). Die Schalter des Adminpanels schreibt weiter der Dienst, die Root-Helfer lesen sie nur nach Prüfung.
- **Root-Helfer gehärtet (S-05, D-632):** Backup, Check, osv.dev, Blocklisten, Einbruchsprüfung, „Ist in Ordnung“ und Wartungssicherung laufen mit `ProtectSystem=strict`, eigenen Schreibpfaden, `NoNewPrivileges` und eingeschränkten Adressfamilien; die Auslöser über Dateien (Tor, Wartungssicherung, „Ist in Ordnung“) haben eine Obergrenze. Der nächtliche Auto-Update bleibt ungehärtet, weil er Debian aktualisiert.
- **Einbruchsprüfung (S-07, D-633):** Der erste Grundzustand entsteht schon bei der Installation; Autostarts werden über eine genaue Liste eigener Dateien statt über Namensmuster erkannt; jedes „Ist in Ordnung“ steht im Journal.
- **SSH-Härtung wirkt sicher (S-08, D-634):** `/etc/ssh/sshd_config.d/00-posteulen.conf` statt `50-…`, geprüft mit `sshd -T`.
- **Momentaufnahmen außerhalb der Dienstdaten (S-19, D-635):** `/var/backups/posteulen/snapshots`, nur root; Dateien des Dienstes entstehen mit Umask 077, die Datenbank mit 0600.
- **Updates (S-17, S-18, D-640):** Als neueste Version gilt nur das neueste Tag mit gültiger Signatur, auch bei `--check`, das die Hinweise einer Version erst nach der Signaturprüfung zeigt. Zugangsdaten in Repository-Adressen erscheinen nie in Meldungen.
- **Geheimnis-Datei (S-14):** Der Dienst startet nur, wenn `secrets.json` eine echte Datei ist, für andere nicht lesbar und für die Gruppe weder beschreibbar noch ausführbar (0640 oder 0600); `configure.sh` setzt `0640 root:posteulen`.

**Konten und Verwaltung:**

- **Passwörter der Verwaltung (S-09):** Adminpanel und Kontrollzentrum prüfen neue Passwörter wie die App (Allerwelts-Passwörter, Muster, Wiederholungen).
- **Sitzungen (S-13, S-16, D-641):** Eine neue Anmeldung im Adminpanel oder Kontrollzentrum beendet die anderen Sitzungen dort; Live-Verbindungen der App prüfen ihre Sitzung bei jedem Herzschlag und enden mit ihr. Ein Passwortwechsel löscht alle Push-Abos des Kontos.
- **Notfallcodes (S-15):** Ein Notfallcode ohne Trennstrich wird nicht mehr als Code der App gelesen.
- **Löschen (B-06):** Mit einem Konto gehen auch alle Briefe mit seinem Erklärbär, seine Aufträge und geplanten Ereignisse (Trigger `bots_letters_gone`); Reste früherer Löschungen räumt die Migration weg.

**Spiel und Betrieb:**

- **Wartungsmodus (S-11, B-02, B-03, B-13, D-636):** keine Dauerlast mehr (die Warteschlange schläft während der Wartung, statt im 0-ms-Takt zu prüfen); auch KI-Antworten, Bot-Briefe, Push-Wiederholungen und alles, was Spieler nach einem Start sehen (Update-Nachricht, Abzeichen, Jubiläen, Feiertage), warten bis zum Ende. Beginn und Ende schreibt die Datenbank in einem Zug.
- **Tagesaufgaben (B-04):** Beim Aufholen nach einem Ausfall läuft eine Tagesaufgabe erst, wenn ihre Stunde erreicht ist.
- **Eulenbasar (B-01, B-10):** Eine getauschte Eule trägt unterwegs keinen alten Namen mehr; ein verschwundenes Gegenangebot bricht einen Tausch sauber ab. Jede Eule steht höchstens einmal im Basar (eindeutiger Index).
- **Bots (B-07, B-08, B-09, B-11, D-637, D-638):** Die Karte des Kontrollzentrums zeigt rastende Eulen nur auf 1° genau; eine Bot-Antwort entsteht auch nach einem neuen OpenAI-Key nur einmal; ein reines Geschenk blockiert keine spontane Antwort mehr; Hilfe, README und Erklärbär sagen klar, dass Briefe an Bots unverschlüsselt gespeichert und samt Filter an OpenAI gehen.
- **Briefe (B-05):** Doppelte Brief-Kennungen in einer Anfrage ergeben `400` statt `500`; das Token einer Lieferung gilt erst nach der Prüfung als verbraucht.
- **Fehlerprotokoll (B-14, D-639):** Technische Fehlermeldungen kommen nur noch als Kennung und Stelle ins Log, nie mit Inhalt.

**Dokumentation (D-01 bis D-25, D-627):**

- Die SPEC beschreibt nur noch den Ist-Zustand: keine Versionsvermerke, kein Änderungsanhang (Anhang F entfällt, Änderungen stehen nur hier), Tests in Abschnitt 17 nach Themen, der Stufenplan steht in `PROMPT.md`. Neu in SPEC 3: „Grenzen und Restrisiken“.
- Korrigiert u. a.: `bots-import` über `/var/tmp`, Größe der Bildquellen (rund 2,6 GB), 21 statt 50 Eulen beim Sonderstatus, 20 statt 200 Gold je Eule in der Hilfe, Beutel nach Sorten, Fortschrittsbeispiel „Schritt 5 von 12“, Bots-Kontrollzentrum in der lokalen Entwicklung (Port 8082), Startseitentext zu den Brieffreunden, keine Versionsgeschichte in Hilfe und Erklärbär, toter Wert `RELEASES_KEPT`.
- Neuer Ordner `audits/` für alle externen Prüfberichte; der Bauauftrag regelt, wie mit ihnen umzugehen ist („Externe Audits“).
- **Abhängigkeiten aktualisiert** (Stichtag 2026-12-16): `fastify` 5.12.10, `@fastify/cookie` 11.1.6, `svelte` 5.61.1, `vite` 8.4.4, `svelte-check` 4.8.1, `typescript-eslint` 8.76.0, `prettier` 3.10.3, `fast-check` 5.0.0; Lockfile neu erzeugt; `npm audit` ohne Funde; Node.js 26.15.0.
- Update-Nachricht, Hilfe (Wissen des Erklärbärs), Startseite, Datenschutzerklärung (lokale Kopie der Kontaktschlüssel im Browser), README, SPEC, PROMPT und Entscheidungsprotokoll auf Deutsch und Englisch aktualisiert.

**Tests:** `backend/test/v320.test.ts` (jeder Befund mit Gegenprobe: Warteschlange in der Wartung, Aufholen der Tagesaufgaben, Löschung, Basar, Sockets und `trustProxy`, Caddyfile, Sitzungen, Push-Abos, Notfallcodes, Geheimnis-Datei, Log, Deploy-Skripte), `web/test/v320.test.ts` und `web/test/vault.test.ts` (lokale Kopie, fehlende und ältere Einträge, Klartext nur von Bots), `shared/test/docs.test.ts` (SPEC ohne Versionsgeschichte, Texte für Spieler ohne Versionen, eine Versionsnummer überall, jedes Audit in beiden READMEs); VM-Test mit Sockets, Caddy-Verwaltung, Statusdateien, SSH und gehärteten Units.

### Hinweise für Betreiber

- **Migration 0036** läuft beim Update von selbst: eindeutiger Index für Angebote im Eulenbasar (doppelte Angebote derselben Eule fallen weg, das neueste bleibt), Trigger für Bot-Briefe, Aufräumen verwaister Bot-Briefe, alte Eulennamen auf laufenden Tauschflügen werden geleert.
- **Caddy wird einmal neu gestartet** (nicht nur neu geladen): Das Update legt die Gruppe `posteulen-web` an und `/etc/systemd/system/caddy.service.d/posteulen.conf` (Gruppe, Verwaltungs-Socket `/run/caddy/admin.sock`, Reload über den Socket). Wer Caddy selbst per API steuert, nutzt künftig diesen Socket.
- **Sockets statt Ports:** Das Backend lauscht unter `/run/posteulen` (angelegt von systemd). Eigene Caddy-Snippets in `/etc/posteulen/local/`, die direkt `127.0.0.1:3001` bis `3009` ansprechen, auf die Sockets umstellen.
- **Statusdateien umgezogen:** `server-info`, `auto-update`, `osv`, `blocklists` und `ioc` wandern von `/var/lib/posteulen` nach `/var/lib/posteulen-status`; das Update zieht sie selbst um. `server-load` bleibt, wo es ist.
- **Momentaufnahmen umgezogen:** neue nach `/var/backups/posteulen/snapshots` (nur root). Alte in `/var/lib/posteulen/snapshots` bleiben für einen Rückfall lesbar und verschwinden nach 7 Tagen. Wer Sicherungen mit `rsync` abholt, nimmt `--exclude snapshots/` dazu (siehe README).
- **SSH:** Wer die Härtung bei der Installation gewählt hat, findet sie jetzt in `/etc/ssh/sshd_config.d/00-posteulen.conf`; `50-posteulen.conf` wird entfernt. Die Einbruchsprüfung meldet das einmal als geänderte SSH-Konfiguration – mit „Ist in Ordnung“ übernehmen. Dasselbe gilt für die neuen und geänderten systemd-Units dieser Version.
- **Geheimnis-Datei:** `/etc/posteulen/secrets.json` bekommt `0640 root:posteulen`. Wer sie von Hand anders gesetzt hat: Der Dienst startet nicht mit einer Datei, die andere lesen oder die Gruppe beschreiben darf.
- **Root-Helfer gehärtet:** Wer eigene Drop-ins für `posteulen-*.service` pflegt, prüft, ob sie Pfade brauchen, die jetzt schreibgeschützt sind.
- Update wie immer mit `sudo posteulen-update`.

## v3.1.1 – Ortskundige Eulen

Wünsche des Auftraggebers (SPEC Anhang F, D-619 bis D-626).

**Neu:**

- **Wohnort per Ortsname:** Bei der Registrierung und beim Umzug steht über der Karte das Feld „Ort suchen“. Wer „Bamberg“, „Muenchen“ oder „Milano“ tippt, bekommt bis zu 8 Treffer mit Region und Land; ein Tipp (oder Enter) setzt den Pin mitten in den Ort und zentriert die Karte darauf. Grundlage ist eine eigene Ortsliste aus GeoNames (CC BY 4.0): rund 60.600 Orte ab 1.000 Einwohnern im Kartenausschnitt mit deutschem und englischem Namen, auf 0,01° gerundet und an Land gerückt (`shared/src/map/places-data.ts`, erzeugt mit `node tools/places/build.ts`). Die Liste lädt erst beim Tippen als eigener Chunk (etwa 0,6 MB komprimiert), gesucht wird nur im Browser – der Server erfährt wie bisher nur den Pin.
- **Bilder aus der App auf der Startseite:** neue Box „So sieht PostEulen aus“ zwischen „Über PostEulen“ und „Über diese Instanz“ mit fünf Handy-Bildern (Übersicht, Briefwechsel, Karte, Liveansicht in 3D, Menagerie) in der Sprache der Seite; nachgeladen beim Scrollen, nicht im Service Worker.

**Geändert:**

- **Liveansicht in 3D:** Kamera 40° statt 35° geneigt – auf dem Handy rund 6,9 statt 8,6 km über Grund bei gleicher Sicht –, Höhen 1,5- statt 1,3-fach überhöht. Berge und Täler wirken deutlich plastischer.
- **README:** fünf gleich große Bilder vom Handy in Deutsch und Englisch (neu: Übersicht, Liveansicht in 3D über dem Lauterbrunnental, Menagerie; die Eulenübersicht entfällt).
- **Installer und Update:** Die Zeile mit Drehsymbol und Zeit wird auf die Breite des Terminals gekürzt. Bisher brach sie in schmalen Terminals um und erschien dann jede Sekunde neu, statt sich zu überschreiben.
- **Abhängigkeiten aktualisiert – jetzt ab 3 Tagen Alter** (bisher 14; Stichtag 2026-12-13): `fastify` 5.12.9, `svelte` 5.61.0, `valibot` 1.6.0, `vite` 8.4.2, `@sveltejs/vite-plugin-svelte` 7.3.3, `svelte-check` 4.8.0, `eslint` 10.17.0, `typescript-eslint` 8.75.0, `prettier` 3.10.2, `@playwright/test` 1.66.0, `@types/node` 26.6.12, `@fontsource/*` 5.3.1; Override `minimatch` 11.0.13; Lockfile neu erzeugt; `npm audit` ohne Funde; Node.js 26.15.0.
- Update-Nachricht, Hilfe (Wissen des Erklärbärs), README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; Rechtstexte unverändert (keine neuen Datenflüsse).

**Tests:** `shared/test/v311.test.ts` (Normalisierung, Reihenfolge der Treffer, echte Ortsliste, Kamera), `backend/test/v311.test.ts` (Fortschrittszeile in 120 bis 10 Spalten, Terminalbreite), `e2e/v311.spec.ts` (Wohnort per Ortsname bei Registrierung und Umzug, auf Deutsch und Englisch); angepasst `shared/test/v310.test.ts`, `shared/test/v142.test.ts`, `e2e/readme.spec.ts`.

### Hinweise für Betreiber

- **Keine Migration**, keine neuen Jobs, Units oder Verbindungsziele; CSP unverändert.
- Die Ortsliste wird mit der App ausgeliefert (etwa 1,8 MB, komprimiert etwa 0,6 MB) und nur geladen, wenn jemand einen Ort sucht. Der Quellenvermerk „GeoNames (CC BY 4.0)“ steht in der Suche und in der Hilfe.
- **Abhängigkeiten:** neue npm-Versionen (siehe `DEPENDENCIES.md`); die Regel für neue Versionen ist jetzt „ab 3 Tagen Alter“. Updates auf dem Server selbst kommen wie bisher ohne Wartezeit, sobald eine signierte Version erscheint.
- Update wie immer mit `sudo posteulen-update`.

## v3.1.0 – Über Berg und Tal

Wünsche des Auftraggebers (SPEC Anhang F, D-605 bis D-618).

**Neu:**

- **Liveansicht in 3D:** Das Satellitenbild des BKG liegt jetzt auf Wunsch auf dem Gelände – gesehen schräg über der Schulter der Eule (Kamera 35° geneigt, Höhen 1,3-fach überhöht, Sicht 6–10 km je nach Bildschirm, Eule etwas unter der Mitte). Die Eule fliegt gezeichnet 250 m über dem höchsten Gelände voraus und folgt dieser Höhe vorausschauend und gedämpft (`shared/src/live/camera.ts`); Route, Tempo, Flugzeit und alle Spielregeln bleiben unverändert. Höhen aus den **Terrain Tiles** im Open-Data-Angebot von AWS (Terrarium-PNG, Zoom 12, direkt vom Original-Speicherort `elevation-tiles-prod.s3.amazonaws.com`; die EU-Kopie antwortet mit 403), umgerechnet in ein Höhenraster im Raster des Bildes (EPSG:3035, `shared/src/live/terrain.ts`, mit exakter Umkehrung der LAEA in `laea.ts`), damit das Bild ohne Nähte auf dem Gelände liegt. Gezeichnet mit **three.js** (Teil der App, eigener Chunk, erst bei Bedarf geladen, nicht im Service Worker vorgehalten), 8 × 8 Teilstücke mit drei Detailstufen, sanfte Schattierung und Dunst in der Ferne.
- **2D bleibt:** Runder Knopf „3D“/„2D“ in der Ansicht; ohne WebGL 2, bei fehlenden Höhen, nach einem Fehler oder auf zu langsamen Geräten (unter 20 Bildern/s weniger Detail, unter 12 Bildern/s für 6 s zurück zu 2D) wechselt die Ansicht von selbst in die flache und sagt es ruhig. Höchstens 30 Bilder/s, höchstens 4 Höhenabrufe zugleich, 48 Höhenkacheln im Speicher. Schließen, Ausblenden und Widerruf beenden alle Abrufe und Bilder und geben Grafikkontext, Texturen und Speicher frei.
- **Eigene Zustimmung für die Höhen:** ein Hinweis mit drei gleichwertigen Knöpfen „In 3D erlauben“, „Nur 2D erlauben“, „Lieber nicht“; ohne sie keine einzige Anfrage an AWS. Gespeichert nur im Browser (`posteulen.live-terrain-consent.<Konto-ID>`, 28 Tage, dazu `posteulen.live-mode.<Konto-ID>`), in den Einstellungen allein widerrufbar („Nur die Höhendaten widerrufen“). Quellenvermerk der Höhen in der Ansicht mit Link auf alle Quellen; die vollständige Liste in Hilfe und Datenschutzerklärung.
- **Briefentwürfe:** „Als Entwurf speichern“ unter dem Schreibfeld – Text, Empfänger, Eule, Rast, ASCII-Modus und geplante Ankunft, ein Entwurf je Chat, ein neuer ersetzt den alten. Beim Öffnen des Chats (auch auf einem anderen Gerät) kommt er zurück, „Entwurf verwerfen“ wirft ihn weg, Absenden löscht ihn immer. Ende-zu-Ende-verschlüsselt mit dem Tresorschlüssel (XChaCha20-Poly1305, gebunden an Konto und Chat, auf 4 KiB gepolstert); der Server sieht nur Größe und Zeitpunkt. Gelöscht auch mit „Alle Briefe verbrennen“, beim Entfernen oder Löschen eines Bots, mit dem Konto und 365 Tage nach dem letzten Speichern.
- **Erkrankte Eule als Einblendung:** Wird eine eigene Eule krank, zeigt die App sie einmal bei der nächsten Gelegenheit mit dem Bild „Krank“ (bzw. „Krank Nacht“) wie eine Ankunft; `GET /api/chats` meldet dafür `system.sick`.
- **Kontrollzentrum: ein Text für alle:** Ist bei einem Brief-Event nur eine der vier Fassungen ausgefüllt, fragt das Kontrollzentrum, ob sie für alle vier gelten soll; mit funktionierendem OpenAI-Key wird sie dabei in die andere Sprache übersetzt (`POST /api/bots/:id/translate`, zählt im Tageslimit der Bots), sonst übernommen. Das Event wird direkt gespeichert.

**Geändert:**

- **Schärfere Handschrift auf großen Bildschirmen:** Auf Bildschirmen mit höchstens 1,5 Bildpunkten je CSS-Pixel stehen die Briefbögen gerade und ohne Schattenfilter. Ursache der Unschärfe der „Playwrite DE VA“: Ein gedrehter Bogen im Filter wird als Ebene ohne Subpixel-Glättung gezeichnet, und die feinen Haarstriche verschwammen.
- **Abhängigkeiten aktualisiert** (Stichtag 2026-12-01): `@playwright/test` 1.65.2, `globals` 17.15.0; neu `three` 0.187.0 und `@types/three` 0.187.0; Lockfile neu erzeugt; `npm audit` ohne Funde; Node.js 26.15.0, tz-Datenbank 2026f und Natural Earth 5.1.2 weiterhin aktuell.
- Update-Nachricht, Hilfe (Wissen des Erklärbärs), Datenschutzerklärung (AWS als zweiter Anbieter der Liveansicht, Briefentwürfe), Startseite, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Tests:** `shared/test/v310.test.ts` (Höhen, Projektion, Kamera, simulierte Flüge an der Zugspitze, über Flachland und Wasser, Entwürfe), `web/test/v310.test.ts` (Höhenabruf und -speicher, Wächter der Bildrate, Engine in 3D, Zustimmungen), `backend/test/v310.test.ts` (Entwürfe, Krankheit mit Bild, Übersetzung), `e2e/v310.spec.ts` (Zustimmung, 2D ohne AWS, 3D über Zugspitze, Flachland und Meer mit Screenshots, Freigabe beim Schließen und im Hintergrund, Rückfälle, Entwürfe, Einblendung der kranken Eule) und angepasste Tests (u. a. `e2e/v080.spec.ts` mit dem Ein-Text-Ablauf).

### Hinweise für Betreiber

- **Migration 0035** (`letter_drafts`) läuft beim Update von selbst; bestehende Daten bleiben unberührt.
- **CSP:** Die App der Spieler auf ihrer Web-Domain erlaubt in `connect-src` zusätzlich `https://elevation-tiles-prod.s3.amazonaws.com` (Höhendaten der Liveansicht in 3D). Onion-Seiten, Adminpanel, Kontrollzentrum und Tor-only-Instanzen bleiben ohne fremde Quelle. Wer die Caddyfile von Hand angepasst hat, prüft die Header (`posteulen-update` setzt sie wie immer).
- **Neues Verbindungsziel – nur im Browser:** Nach Zustimmung fragen Browser der Spieler Höhenkacheln direkt bei AWS (USA) an. Der Server baut keine neue Verbindung auf; keine neuen Jobs, Units oder Ports. Die Datenschutzerklärung nennt AWS jetzt als zweiten Anbieter – wer eigene Rechtstexte pflegt, ergänzt das.
- **Abhängigkeiten:** neue npm-Versionen und das neue Paket `three` (siehe `DEPENDENCIES.md`).
- Update wie immer mit `sudo posteulen-update`.

## v3.0.1 – Federn im Farbtopf

Wünsche des Auftraggebers (SPEC Anhang F, D-598 bis D-604).

**Neu:**

- **Zeitgrenzen der Liveansicht:** Eine Liveansicht dauert höchstens 5 Minuten (danach freundlicher Hinweis, sofort wieder zu öffnen), je Konto gibt es höchstens 60 Minuten am UTC-Tag. Gezählt wird nur im Browser (`localStorage` `posteulen.live-time.<Konto-ID>`) und nur, solange die Ansicht wirklich läuft – nicht im Hintergrund, nicht beim Zustimmen, höchstens 5 s je Prüfschritt. Beim Öffnen eine ruhige Zeile „Heute noch … Liveansicht, jeweils bis zu 5 Minuten am Stück.“ (kein Countdown); ist die Zeit aufgebraucht, endet die Ansicht mit der Uhrzeit, ab der es weitergeht, und der Knopf fehlt bis zum nächsten Tag.
- **Eule in den Farben ihrer Art:** In der Liveansicht trägt die Eule ungefähr das Gefieder ihrer Art (`shared/src/live/plumage.ts`); der Schatten unter ihr ist weg, Form und Flügelschlag bleiben.

**Geändert:**

- **Höchstens drei Empfänger** je Brief (vorher fünf), mit eigenen Eulen und Leiheulen; laufende Flüge mit mehr Empfängern fliegen zu Ende.
- **Rettungsstation:** Die zwei wilden Eulen stammen immer aus der günstigeren und der teureren Hälfte der Arten (19 Arten: 9 günstige bis 29 Gold, 10 teure ab 32 Gold). Wird eine gesund und geht, rückt eine aus derselben Hälfte nach – so ist immer eine Eule da, die schnell, und eine, die langsam gesund wird. Wilde Eulen aus der Zeit davor bleiben; stammen beide aus derselben Hälfte, kommt die nächste aus der anderen.
- **Kernregel 0** (SPEC 0.2) geschärft: Bei jeder Version werden als erster Schritt sämtliche Komponenten und Abhängigkeiten auf die neueste zulässige Version gebracht. `PROMPT.md` beschreibt dazu, dass beim Neuerzeugen des Lockfiles auch `node_modules` gelöscht werden muss.
- **Abhängigkeiten aktualisiert** (Stichtag 2026-11-30): `svelte-check` 4.7.9; Lockfile neu erzeugt (u. a. `fast-json-stringify` 7.3.11, `find-my-way` 9.10.2, `svelte-eslint-parser` 1.13.0); `npm audit` ohne Funde; Node.js 26.15.0, tz-Datenbank 2026f und Natural Earth 5.1.2 weiterhin aktuell.
- Update-Nachricht, Hilfe (Wissen des Erklärbärs), Datenschutzerklärung (gezählte Zeit im Browser), README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Tests:** `web/test/v301.test.ts` (Ende nach 5 Minuten, Hintergrund zählt nicht, schlafendes Gerät, Ende bei aufgebrauchter Tageszeit, Zeitspeicher je Konto und Tag, Farben je Art), `backend/test/v301.test.ts` (immer eine günstige und eine teure wilde Eule, Nachrücken aus derselben Hälfte, Altbestand; vierter Empfänger abgewiesen), `e2e/v301.spec.ts` (Restzeit-Zeile, Farbe und kein Schatten, Ende nach 5 Minuten, Tageszeit aufgebraucht, Knopf am nächsten Tag zurück); Testwelt der Engine nach `web/test/live-world.ts`, E2E-Hilfen nach `e2e/live-helpers.ts` ausgelagert.

### Hinweise für Betreiber

- **Keine Migration**, keine neuen Jobs, Units, Ports oder Verbindungsziele; die Caddyfile ändert sich nicht.
- **Abhängigkeiten:** neue npm-Versionen (siehe `DEPENDENCIES.md`), keine neuen Pakete.
- Update wie immer mit `sudo posteulen-update`.

## v3.0.0 – Mit den Eulen über den Wolken

Wünsche des Auftraggebers (SPEC Anhang F, D-585 bis D-597).

**Neu:**

- **Liveansicht:** Eigene Eulen und Leiheulen im Flug (auch auf dem Heimweg und auf Urlaubsreisen) lassen sich bei Tageslicht von oben begleiten – Knopf „Liveansicht“ in „Meine Eulen“, im Postamt und in der Liste unter der Karte. Vollbild fürs Handy, Eule in der Mitte, Flugrichtung oben, Nordnadel, zeitbasierte Bewegung in echter Geschwindigkeit. Bilder: Sentinel-2-Europamosaik des BKG (WMS, EPSG:3035, JPEG), direkt im Browser abgerufen, große überlappende Ausschnitte mit Doppelpufferung, frühestens alle 5 Sekunden, bei Fehlern wachsende Pausen bis 5 Minuten, Abbruch nach 45 Sekunden; Halt im Hintergrund. Vorher eine Datenschutzabfrage mit gleichwertigen Knöpfen; die Zustimmung gilt 28 Tage je Konto im Browser und lässt sich in den Einstellungen widerrufen. Eine mitgelieferte Abdeckungsmaske (`tools/live/coverage.ts`) entscheidet ohne Anfrage, ob es Bilder gibt. Ende bei Dunkelheit, Landung, Schlaf, Rast oder über offenem Meer; Quellenvermerk mit Jahr und Link zum BKG. Nie über Tor.
- **Standardauftrag in `PROMPT.md`:** Aufräumen eingepflegter Lieferdaten, SPEC/PROMPT als Endstand, README, Erklärbär, Startseite und Hilfe in beiden Sprachen, Rückfragen mit Optionen und Empfehlung, Signierbefehle – gilt jetzt bei jeder Version ohne eigene Erwähnung.

**Geändert:**

- **Pergament nach der Länge:** Über 800 Zeichen wird ein Brief von selbst zum langen Pergament; die Auswahl entfällt, der Zähler nennt das Pergament.
- **Lange Briefwechsel:** ab 11 Briefen zuerst die letzten 10 (und alle ungelesenen), jeder Tipp auf den Keller-Knopf 30 ältere (`?more=<n>`); bis zum ersten Laden der Hinweis „Die Eulen suchen deine Briefe zusammen und sortieren sie …“. Gilt auch für Systemnachrichten und Bots.
- **Abmelden:** nur noch die Rückfrage „Möchtest du dich wirklich abmelden?“, ohne Hinweis auf gelöschte Schlüssel.
- **API:** `GET /api/owls` liefert je Eule `live` (Flugsegmente bzw. Urlaubsreise), `GET /api/edition` zusätzlich `viaTor`.
- **Abhängigkeiten aktualisiert** (Stichtag 2026-11-28): `sharp` 0.35.6, `vite` 8.4.0, `eslint` 10.16.0, `@types/node` 26.6.11; Lockfile neu erzeugt; `npm audit` ohne Funde; Node.js 26.15.0.
- Update-Nachricht, Hilfe (Wissen des Erklärbärs), Startseite, Datenschutzerklärung, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Tests:** `shared/test/live.test.ts` (Projektion, Abdeckung, Tageslicht, Bewegung, Ausschnitte, Wartezeiten, Zustimmung), `backend/test/v300.test.ts` (`live` in `/api/owls` für Flüge, Leiheulen und Urlaub, CSP nur auf der Web-Domain, `viaTor`), `web/test/v300.test.ts` (Ablauf der Liveansicht mit falscher Uhr: ein Abruf zur Zeit, Doppelpufferung, gleichmäßige Bewegung, Abstand, Wartezeiten, Ende ohne Reste, Pause), `e2e/v300.spec.ts` (Zustimmung vor jeder Anfrage, Ablehnen, Erlauben, Widerruf, 28 Tage, Nacht/Meer/zu Hause, Fehler und Wiederholung, Landung, Karte); angepasst `v142`, `app`, `texts-headers`, `help`, `v132` und mehrere E2E-Tests (Pergament, Abmelden, Briefladen).

### Hinweise für Betreiber

- **Content-Security-Policy:** Nur die Web-Domain der App erlaubt jetzt zusätzlich `connect-src https://sgx.geodatenzentrum.de` (Satellitenbilder der Liveansicht, im Browser der Spieler und nur nach deren Zustimmung). Adminpanel, Kontrollzentrum und alle Onion-Seiten bleiben unverändert streng. Das Update schreibt die Caddyfile neu und lädt Caddy neu.
- **Keine neuen Verbindungsziele des Servers**, keine Migration, keine neuen Jobs oder Units.
- **Abhängigkeiten:** neue npm-Versionen (siehe `DEPENDENCIES.md`), keine neuen Pakete.
- Update wie immer mit `sudo posteulen-update`.

## v2.0.2 – Kerzen im Eulenturm

Wünsche des Auftraggebers (SPEC Anhang F, D-577 bis D-584).

**Neu:**

- **Abhängigkeiten bei jeder Version:** Neue Kernregel 0 der SPEC – jedes Update bringt alle Abhängigkeiten und eingebundenen Bausteine auf den neuesten zulässigen Stand (14-Tage-Regel, indirekte Pakete per neu erzeugtem Lockfile, Sicherheitskorrekturen sofort). Reine Aktualisierungsversionen braucht es dadurch nicht.
- **Feiertage zum Verschenken:** Vom 21. bis 24. Dezember und von Karfreitag bis Ostersonntag (UTC) entfällt die Grenze von einem Geschenk bzw. Tausch je 14 Tage; die Aktivitätsbedingungen bleiben, danach zählt das letzte Geschenk. Zu Beginn eine Systemnachricht an alle (🎄 bzw. 🥚), Hinweise in „Meine Eulen“ und im Eulenbasar.
- **Wartungsmodus im Adminpanel:** Ankündigung (Standard 48 Stunden vorher), Beginn (oder sofort) und Ende planen, höchstens 72 Stunden. Ab der Ankündigung ein Banner ohne Wegklicken in App und Kontrollzentrum; während der Wartung Hinweisseiten statt App und Kontrollzentrum (`503 maintenance`), getrennte Live-Verbindungen, die Eulenwelt ruht und holt danach alles in der richtigen Reihenfolge nach, Sicherung gleich nach dem Trennen; Wartungstage zählen als aktive Tage.
- **Bilder ohne Metadaten überall:** ein Baustein (`backend/src/media/images.ts`) für alle Bilder, der das Ergebnis mit einem eigenen Parser auf EXIF, GPS, XMP, IPTC, ICC und Textblöcke prüft; für künftige Bilder zwischen Menschen eine Bereinigung im Browser vor dem Verschlüsseln vorbereitet.

**Geändert:**

- **Kilometer bei jeder Landung:** Der Kilometerstand wächst schon bei der Zustellung beim Empfänger, nicht erst bei der Heimkehr (Abzeichen ebenso).
- **Abhängigkeiten aktualisiert** (Stichtag 2026-11-25): u. a. `fastify` 5.12.8, `svelte` 5.59.2, `vite` 8.3.8, `vitest` 5.1.2, `@playwright/test` 1.65.1, `eslint` 10.15.0, `typescript-eslint` 8.74.0, `prettier` 3.10.1 (der Code ist neu formatiert), `web-push` 4.0.0 (jetzt ein reines ES-Modul, benannte Importe), `altcha-lib` 2.10.0, `@hpke/*`, `suncalc` 2.1.4; Lockfile neu erzeugt; Node.js 26.15.0 in der Entwicklung.
- Update-Nachricht, Hilfe, Startseite, Erklärbär, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Behoben:**

- **Import von Bots:** Bilder aus einer ZIP-Datei wurden ungeprüft übernommen und konnten Metadaten behalten. Jetzt wird jedes bereinigt.
- **`minimatch`** (nur Entwicklung): GHSA-3924-r96c-gp9w, per Override auf 11.0.10.

**Tests:** `shared/test/v202.test.ts` (Osterformel, Feiertage, `giftBlock` an Feiertagen, Metadaten-Parser für JPEG, PNG und WebP), `backend/test/v202.test.ts` (Kilometer beim Empfänger, Systemnachricht, Geschenke an und nach Feiertagen, Basar, Wartung mit 503, Nachholen, Sicherung, aktive Tage, Bilder und Import), `web/test/v202.test.ts` (`fitInside`), `e2e/v202.spec.ts` (Wartungsbanner, Hinweisseite, Basar an Feiertagen); angepasst `routes`, `v02`, `v03`, `v201` und drei Web-Tests.

### Hinweise für Betreiber

- **Migration 0034:** neue Spalte `flights.km_credited` und Tabelle `maintenance`; läuft beim Update automatisch.
- **Neue Units:** `posteulen-maintenance-backup.path` mit `posteulen-maintenance-backup.service` (Sicherung zu Beginn einer Wartung, Grund `wartung`); das Update installiert und startet sie selbst.
- **Neuer täglicher Job** `gift_holiday` (00:00 UTC). Wer das Update während der Feiertage einspielt, dessen Spieler bekommen die Feiertagsnachricht beim Start.
- **Abhängigkeiten:** viele npm-Pakete in neuen Versionen (siehe `DEPENDENCIES.md`); keine neuen Pakete, keine neuen Verbindungsziele.
- Update wie immer mit `sudo posteulen-update`.

## v2.0.1 – Laternen über dem Basar

Wünsche des Auftraggebers (SPEC Anhang F, D-569 bis D-576).

**Neu:**

- **Küken jederzeit verschenken:** Jedes Küken, das beim Spieler geschlüpft ist, hat auf seiner Karte den Knopf „Verschenken“ – sobald es benannt ist und das Pflicht-Küken seines Geleges unterwegs ist. Das ist ohne die Regel für Geschenke möglich, zählt nicht als Geschenk und lässt Gold, Eulen und Basar-Angebote unberührt. Jedes Küken nur einmal: ein geschenkt bekommenes bleibt, bis es erwachsen ist; kehrt ein verschenktes um, darf es erneut verschenkt werden.
- **Ankunft beim Verschenken:** Der Dialog für Eule und Küken zeigt nach der Wahl des Kontakts „Ankunft bei [Kontakt]: ca. [Zeit]“; nach dem Abschicken steht die Zeit in der Einblendung und in einem Hinweis oben in „Meine Eulen“. Geschenkte Eulen bleiben bis zur Ankunft auf der Karte des Schenkenden (das war schon so und ist jetzt getestet).
- **Bild des Eulenbasars:** unter der Überschrift, je Jahreszeit bei Tag und bei Nacht (Weihnachten, Winter, Vorfrühling, Frühling, Sommer, Herbst; im November das Winterbild).
- **Passwortvorschlag überall:** auch beim Passwortwechsel in den Einstellungen und beim Setzen des Passworts im Adminpanel und im Bots-Kontrollzentrum (Pflichtwechsel nach dem ersten Login und freiwillig).
- **Prüfung auf Einbruchsspuren:** Einmal am Tag vergleicht der Server sich mit seinem Grundzustand (erster Lauf): offene Ports, ausführbare Dateien und Programme in temporären Ordnern, Konten mit Root-Rechten oder Anmelde-Shell, SSH-Schlüssel und sudo-Konfiguration, Autostart außerhalb von Paketen, veränderte Dateien im PostEulen-Release und in Debian-Paketen (`dpkg --verify`). Neue Funde stehen im Fehlerprotokoll und unter „Server der Instanz“ im Adminpanel; „Ist in Ordnung“ übernimmt sie in den Grundzustand. Ohne Netz, ohne neue Pakete, keine Spielerdaten.

**Geändert:**

- „Unterwegs oder beschäftigt“ statt „Unterwegs und beschäftigt“ in „Meine Eulen“.
- Abstand zwischen „Neues Passwort wiederholen“ und „Speichern“ im Pflichtwechsel von Adminpanel und Kontrollzentrum.
- Update-Nachricht, Hilfe, Startseite, Regelwissen des Erklärbärs, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Behoben:**

- **Falsche Eule im Namensdialog:** Nach einem Kauf fragte der Dialog nach der ersten unbenannten Eule der Liste – etwa einer eingetauschten Waldohreule statt des gerade gekauften Virginiauhus. Jetzt fragt er nach der gekauften bzw. eingetauschten Eule, danach nach den übrigen.
- **Tor-only-Instanz:** Die App zeigte beim ersten Laden (im Tor Browser bei jedem Start) kurz die Weltkarte, bevor die Zwiebeln kamen. Jetzt bleibt der Hintergrund neutral, bis die Art der Instanz bekannt ist.
- **iPad mit iPadOS 16:** Die untere Leiste rutschte beim Scrollen manchmal etwa ein Drittel nach oben (bekannter Safari-Fehler nach dem Schließen der Bildschirmtastatur, WebKit 254861). Ein kleiner Wächter setzt sie zurück, sobald sie mehr als 40 px vom unteren Rand abweicht (nicht beim Tippen und nicht im Zoom).
- **Küken-Geschenke:** Ein Transport-Token der Eulen-Route konnte nicht mehr für die Gelege-Route verwendet werden und umgekehrt (vorher theoretisch möglich, ein fremdes offenes Gelege zu schließen).

**Tests:** `backend/test/v201.test.ts` (Küken: nur nach dem Pflicht-Küken, ohne Geschenkregel und ohne Gift-Tag, nicht weiterverschenkbar, Token-Bindung; Karte des Schenkenden bis zur Ankunft; Einbruchsspuren: Datei lesen, bestätigen, Panel-API, Root-Helfer mit Grundzustand, Funden, Höchstzahl und Fehlschlag, Units), `shared/test/v201.test.ts` (`canGiftChick`, Basar-Jahreszeiten und Bilder, Passwortvorschlag), `web/test/v201.test.ts` (Korrektur der unteren Leiste, Ziel des Namensdialogs), `e2e/v201.spec.ts` (Namensdialog nach Kauf, Ankunft beim Verschenken, Küken-Knopf, Basar-Bild in DE und EN, Tor-only ohne Weltkarte), ergänzt `e2e/admin.spec.ts` (Vorschlag und Abstand im Pflichtwechsel, Einbruchsspuren mit „Ist in Ordnung“), angepasst `e2e/v150.spec.ts`, `backend/test/v153.test.ts`. Der VM-Test prüft Grundzustand, Fund und Bestätigung auf dem echten Server.

### Hinweise für Betreiber

- **Neue Units:** `posteulen-ioc.timer` (täglich 06:45 UTC plus bis zu 30 Minuten Zufall) mit `posteulen-ioc.service` und `posteulen-ioc-accept.path` mit `posteulen-ioc-accept.service`; das Update installiert und startet sie selbst. Sie laufen nach einem Rückfall auf eine ältere Version nicht.
- **Neues Verzeichnis `/var/lib/posteulen-ioc`** (nur root): der Grundzustand. Der erste Lauf nimmt ihn auf und meldet nichts. Was danach neu ist – auch Änderungen von dir (ein neuer SSH-Schlüssel, ein selbst installierter Dienst, ein neues Konto) –, erscheint als Auffälligkeit; bestätige es im Adminpanel mit „Ist in Ordnung“. Ist dir ein Fund unbekannt, untersuche den Server sofort.
- Wer eine Admin-Info eingerichtet hat: Neue Funde stehen im Fehlerprotokoll und gehen damit wie alle Einträge auch an die Turmwächter.
- Keine Migration, keine neuen Pakete, npm-Abhängigkeiten oder Verbindungsziele. 12 neue Bilder (Eulenbasar).
- Update wie immer mit `sudo posteulen-update`.

## v2.0.0 – Markttag im Eulenturm

Wünsche des Auftraggebers (SPEC Anhang F, D-561 bis D-568).

**Neu:**

- **Der Eulenbasar:** Ganz unten unter „Meine Eulen“ führt „Eulenbasar betreten“ auf eine neue Seite (`/app/eulen/basar`). Spieler tauschen dort ihre Eulen eine gegen eine, ohne Gold und völlig anonym – keine Namen, keine Orte, keine Spieler-IDs in den Antworten. Bei jedem Besuch liegen bis zu 4 zufällige Angebote anderer aus (passende zuerst); jeder kann bis zu 3 eigene machen: eine erwachsene, benannte Eule (zu Hause oder in unter 48 Stunden zurück) gegen Art und/oder Geschlecht, nie der Phönix. Angebote gelten 14 Tage mit rückwärts laufendem Balken, lassen sich ändern (Frist bleibt) und zurückziehen; untauschbar gewordene verschwinden mit Systemnachricht, ebenso alle, wenn das Tauschrecht fehlt. Zugang wie beim Verschenken (Sonderstatus immer); ein Tausch zählt für beide als Geschenk.
- **Nach dem Tausch:** Beide Eulen gehören sofort dem neuen Halter und warten auf ihren Namen. Eine Eule unterwegs erledigt erst ihren Auftrag (Antworten gehen an den früheren Halter), dann fliegt sie nach den Flugregeln zum neuen Zuhause und behält Kilometer, Abzeichen und Motivation. Auf der Karte des neuen Halters erscheint sie erst nach zufälligen 5–25 % des Wegs, Zeiten in der Eulenübersicht stehen auf die Stunde gerundet. Push an den Anbieter beim Tausch und an den neuen Halter bei der Landung, dazu das Ankunftsbild.

**Geändert:**

- **Schlankere Systemnachrichten:** „Gold angekommen“ nur noch ohne Begleitbrief; keine eigenen Nachrichten mehr für Antwortbriefe einer Leiheule, den Lohn aus dem Postamt, Beilagen eines Bots im Beutel und die Rückkehr einer gesunden Eule aus der Rettungsstation. Ältere Nachrichten dieser Art bleiben lesbar.
- **Einblendungen der Eulenbilder:** schließen sich erst 5 Sekunden, nachdem das Bild geladen ist (spätestens nach 30 Sekunden); mehrere Ankünfte ohne Brief erscheinen nacheinander statt nur der letzten; beim Freilassen fliegt die Eule mit dem Bild „Frei“ davon.
- **Gelangweilte Eulen** zeigen das Bild „Langeweile“ nur noch zu Hause und beim Brüten; in der Rettungsstation, im Postamt, bei einer Rast und auf der Insel steht ihre leere Stange.
- **Kleinerer Bild-Build:** Bilder, die nur als Einblendung erscheinen, gibt es nicht mehr in 160 px (310 Dateien weniger).
- Regel für Geschenke nennt jetzt auch das Tauschen; Update-Nachricht, Hilfe (neuer Abschnitt „Der Eulenbasar“), Startseite, Briefe und Regelwissen des Erklärbärs, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert. PROMPT und SPEC L.10: Befehle zum Signieren erst, wenn das Update vollständig fertig ist.

**Tests:** `backend/test/v200.test.ts` (Angebote: Grenzen, Wunsch, Anzeige ohne Spielerdaten, Ablauf, Löschung, Ändern und Zurückziehen; Tausch: Besitzwechsel, versteckter Flug, Geschenksperre, Push und Nachrichten, Eule unterwegs, 48-Stunden-Grenze, Sonderstatus, Kontolöschung), `shared/test/v200.test.ts` (reine Regeln, Texte in beiden Sprachen, Bildarten), `e2e/v200.spec.ts` (Tür und Hinweis, anonymer Tausch mit Benennen, gelangweilte kranke Eule mit leerer Stange), ergänzt `e2e/v03.spec.ts` (Bild „Frei“ beim Freilassen), angepasst `backend/test/owls.test.ts`, `stage4.test.ts`, `v07.test.ts`, `v080.test.ts`, `v130.test.ts`, `v140.test.ts`.

### Hinweise für Betreiber

- **Migration `0033_v200.sql`** (Schema-Version 33): neue Tabelle `bazaar_offers`, neue Spalte `flights.reveal_at`, die Tabelle `homecomings` wird mit der zusätzlichen Art `trade` neu angelegt (Inhalt bleibt). Bestehende Daten bleiben unverändert.
- Keine neuen Pakete, Dienste, Zeitgeber oder Verbindungsziele. Das gebaute Release wird etwas kleiner (weniger Bilddateien).
- Update wie immer mit `sudo posteulen-update`.

## v1.5.3 – Frischer Wind unter den Flügeln

Wünsche des Auftraggebers (SPEC Anhang F, D-555 bis D-560).

**Neu:**

- **Passwortvorschlag bei „Konto erstellen“:** Unter dem Passwortfeld steht jetzt „Wie wäre es z. B. mit: …“ mit einer Passphrase aus vier Wörtern – großer Anfangsbuchstabe, ein gewürfelter Trenner (`-`, `/`, `!`, `?`, `&`, `.` oder keiner), etwa 54 Bit. Deutsch aus der Wortliste des Auftraggebers, Englisch aus der EFF Large Wordlist (je 7.776 Wörter). Gewürfelt nur im Browser (`crypto.getRandomValues`) und bei jedem Laden neu; der Vorschlag erreicht nie den Server.
- **Admin-Info per Systemnachricht:** Im Adminpanel lassen sich bis zu drei Spieler eintragen (dauerhaft oder befristet), die Neuigkeiten aus dem Panel als Systemnachricht bekommen – ohne Push: jeden neuen Eintrag im Fehlerprotokoll mit allen Einzelheiten (auch aus den Root-Skripten), jede Nachricht der Nutzer mit Text (ohne Absender), eine Stunde vor jedem Event des Bots-Kontrollzentrums, was es enthält, und montags um 08:00 UTC einen Wochenbericht mit den Zahlen des Panels. Beginn und Ende in spielpassender Sprache („Post aus dem Eulenturm“, „Abschied aus dem Eulenturm“); die Nachrichten verschwinden nach 90 Tagen und sofort, wenn der Zugang endet.
- **Täglicher Abgleich mit osv.dev:** Der Server fragt einmal am Tag die öffentliche Schwachstellen-Datenbank osv.dev, ob die npm-Pakete der installierten Version bekannte Sicherheitslücken haben. osv.dev erfährt dabei die Adresse des Servers und die Paketversionen, nichts über Nutzer oder Inhalte. Ergebnis unter „Server der Instanz“ (mit Link je Fund), neue Funde im Fehlerprotokoll; ein fehlgeschlagener Abgleich ist nie eine Entwarnung. Schalter im Adminpanel (Standard an; aus = „nicht geprüft“).

**Geändert:**

- **Karte deutlich flüssiger:** Den Hintergrund zeichnet die Karte jetzt auf ein Canvas statt als SVG; Namen, Städte und Marker bleiben SVG. Weit herausgezoomt zeichnet sie Land, Seen, Grenzen und Flüsse in gröberen Detailstufen (im Browser berechnet, keine größeren Kartendaten), und während einer Geste liegt eine Übersicht der Umgebung unter dem Bild. Gemessen mit vierfach gedrosselter CPU: Herauszoomen über 14 Mausrad-Schritte dauerte vorher etwa 15 Sekunden mit einzelnen Frames bis 5 Sekunden, jetzt etwa 1,5 Sekunden mit einem einzigen langen Frame am Ende.
- **Bots-Kontrollzentrum:** Texte eines gelaufenen Events lassen sich nur noch nach erneuter Eingabe des Passworts (und gegebenenfalls des Codes) speichern – eine Änderung kann viele KI-Aufrufe auslösen.
- **Sicherheitskorrektur in den Entwicklungswerkzeugen:** `minimatch` (indirekt über ESLint) per `overrides` von 11.0.4 auf 11.0.9 (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75). Die laufende App ist nicht betroffen (`npm audit --omit=dev`: 0 Funde).
- Update-Nachricht, Hilfe, Startseite, Regelwissen des Erklärbärs, Datenschutzerklärung (Nachrichten an den Admin gehen auch an die Admin-Info), README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Behoben:**

- **Karte bei Registrierung und Umzug:** Ein Tipp, bevor die Kartendaten geladen waren, wurde mit der vorläufigen Weltansicht umgerechnet und konnte einen falschen Ort wählen. Jetzt zählt er erst, wenn die Karte da ist.
- **Rettungsstation:** Eine gesund gepflegte wilde Eule, die in die Freiheit fliegt, zeigte das Bild „Tagflug“ bzw. „Nachtflug“ (eine Eule mit Post). Jetzt erscheint wie beim Abhauen gelangweilter Eulen das Bild „Frei“ bzw. „Frei Nacht“ – bei allen Arten.

**Tests:** `backend/test/v153.test.ts` (Passwort beim Bearbeiten gelaufener Events, Admin-Info: Eintragen, Höchstzahl, Widerrufen und Ablauf mit Aufräumen, Weiterleitung neuer Fehlerprotokoll-Einträge und Nachrichten, Event-Hinweis eine Stunde vorher, Wochenbericht, beide Sprachen; osv.dev: Paketliste, Antwort, Ergebnisdatei, Schalter, Root-Helfer mit Fake-Anfrage; Migration 0032), `shared/test/v153.test.ts` (Passphrase, Detailstufen), `e2e/v153.spec.ts` (Passwortvorschlag, Bild „Frei“), ergänzt `e2e/admin.spec.ts` (osv.dev, Admin-Info) und `e2e/v080.spec.ts` (Passwort beim Bearbeiten), angepasst an die Canvas-Karte `e2e/account-helpers.ts`, `e2e/account.spec.ts` (Karte erst gezeichnet, im Bild und ruhig, dann tippen), `e2e/owls.spec.ts`, `e2e/v07.spec.ts`, `e2e/v120.spec.ts`. Der VM-Test prüft `posteulen-osv.service` und wartet vor der Prüfung „Schalter an: Tor läuft wieder“ auf die freie Update-Sperre (fiel die stündliche Prüfung in diesen Moment, startete Tor erst nach dem Zeitfenster des Tests).

### Hinweise für Betreiber

- **Migration `0032_v153.sql`** (Schema-Version 32): neue Tabelle `admin_info_recipients` und ein Index für die Admin-Info-Nachrichten. Bestehende Daten bleiben unverändert.
- **Neuer Zeitgeber `posteulen-osv.timer`** (täglich 06:15 UTC plus bis zu einer Stunde Zufall) mit `posteulen-osv.service`; das Update installiert und startet beide selbst. Er läuft nach einem Rückfall auf eine ältere Version nicht.
- **Neues Ziel für ausgehende Verbindungen:** einmal am Tag `https://api.osv.dev` (HTTPS, Port 443). Wer das nicht möchte, schaltet den Abgleich im Adminpanel unter „Server der Instanz“ ab.
- Keine neuen Bilder, Pakete oder npm-Abhängigkeiten. Die Wortlisten des Passwortvorschlags liegen im Repository (DEPENDENCIES.md).
- Update wie immer mit `sudo posteulen-update`.

## v1.5.2 – Gut sichtbar beigelegt

Wünsche des Auftraggebers (SPEC Anhang F, D-546 bis D-554).

**Neu:**

- **„Mit dabei“ im Briefwechsel:** Was mit einem Brief kommt, steht bei beiden Seiten einheitlich auf einem deutlichen Schild oben auf dem Bogen – „Mit dabei: 2,5 Gold“, „… die Eule Hedwig“, „… das Küken Pip“, „… eine Eule (Schneeeule)“ bei Geschenken von Bots, „… 3 Eulenkekse“, „… Leckerlis“, „… Mehlwürmer“ aus Events von Bots (vorher stand bei Beutel-Gaben nichts am Brief). Die API liefert je Brief `enclosure` statt `coverGold`.
- **Geschenk-Hinweis mit Zeitpunkt:** Hält nur ein Geschenk der letzten zwei Wochen vom Verschenken ab, steht in der Eulenübersicht „Du hast in den letzten zwei Wochen schon Gold oder eine Eule verschenkt. Ab dem [Tag] um [Uhrzeit] kannst du wieder etwas verschenken.“ statt des allgemeinen Satzes über aktive Spieler. Profil `giftAgainAt`, Fehler `gift_recent`.
- **Bots-Kontrollzentrum – gelaufene Events bearbeiten:** Unter „Vergangene Events“ der Knopf „Texte bearbeiten“: Texte, Bilder und Kontext eines Events, das schon lief. Nur ungelesene Briefe bekommen die Änderung; Briefe, die die KI persönlich auf einen Spielerbrief angepasst hatte, passt sie mit dem neuen Text neu an (ohne KI: neuer Text, und die Spielerbriefe warten wieder auf eine Antwort).
- **Bots-Kontrollzentrum – gelaufene Events vollständig löschen:** Knopf „Endgültig löschen“ mit deutlicher Warnung und erneuter Eingabe des Passworts (bei Zwei-Faktor-Anmeldung mit Code). Es verschwinden alle Briefe des Events, Bot-Eulen unterwegs samt Ladung, die Antworten der Spieler bis zum nächsten Event-Brief und die spontanen Antworten des Bots; Eulen von Spielern mit einer solchen Antwort kehren um. Angekommene Geschenke, ein Umzug und die Tageszähler bleiben.

**Behoben:**

- **Caddy wurde nach einer Installation grundlos neu geladen:** Der erste Abgleich des Tor-Schalters wartete, bis die Installation fertig war, und lud Caddy dann neu – offene Verbindungen endeten dabei abrupt (HTTP/2 GOAWAY). Das war die Ursache des wiederkehrenden Fehlers „Konto nach Neuaufbau“ im VM-Test. `tor.sh apply` lädt Caddy jetzt nur noch neu, wenn sich die Caddyfile geändert hat (`configure.sh --reload-if-changed`); von Hand aufgerufen lädt `configure.sh` wie bisher immer neu.
- Der Begleitbrief zu einer Eule, die ein Bot verschenkt, nannte den Namen der Bot-Eule, die ihn brachte, statt der geschenkten Eule. Jetzt steht dort die Art der neuen Eule (sie hat noch keinen Namen).

**Geändert:**

- **SPEC für Updates leichter zu lesen:** Abschnitt 0 enthält Lesehinweise für Neubau und Update, 15 Kernregeln und eine Lesekarte (Abschnitt → Code). Das Entscheidungsprotokoll (Anhang N, rund ein Fünftel der SPEC) steht jetzt in `ENTSCHEIDUNGEN.md` und wird bei Updates nur durchsucht. PROMPT: Bei Folgeversionen liest der Agent Abschnitt 0 und die betroffenen Abschnitte vollständig, vom CHANGELOG nur den obersten Abschnitt; der VM-Test läuft vor dem Signieren des neuen Tags.
- **Sicherheitskorrektur in den Entwicklungswerkzeugen:** `cross-spawn` (indirekt über ESLint) von 7.0.6 auf 7.1.2 (GHSA-ghv9-86vm-4v8m, betrifft nur Windows; Ausnahme von der 14-Tage-Regel für Sicherheitskorrekturen). Die laufende App ist nicht betroffen.
- Update-Nachricht, Hilfe, Regelwissen des Erklärbärs, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; die Vorschau im Kontrollzentrum spricht wie der Briefwechsel von „Mit dabei“.

**Tests:** `backend/test/v152.test.ts` (Bearbeiten nur ungelesener Briefe, erneute KI-Anpassung und Rückfall ohne KI, vollständiges Löschen nur nach erneuter Anmeldung, Antworten und Eulen unterwegs, angekommene Geschenke bleiben, Beigaben, Geschenk-Hinweis), `shared/test/v152.test.ts`; ergänzt `e2e/v080.spec.ts` (Kontrollzentrum) und `e2e/v130.spec.ts` (Hinweis mit Zeitpunkt); angepasst `backend/test/v080.test.ts`, `e2e/owls.spec.ts`, `e2e/stage4.spec.ts`.

### Hinweise für Betreiber

- **Migration `0031_v152.sql`** (Schema-Version 31): neue Spalten `central_bot_deliveries.language` und `central_bot_deliveries.rewrite` (mit Index). Bestehende Daten bleiben unverändert.
- `deploy/configure.sh` und `deploy/tor.sh` geändert (siehe „Behoben“); das Update spielt beide wie immer selbst ein.
- Keine neuen Bilder, Abhängigkeiten, Dienste oder Ziele für ausgehende Verbindungen.
- Update wie immer mit `sudo posteulen-update`.

## v1.5.1 – Pünktlich wie ein Eulenwecker

Wünsche des Auftraggebers (SPEC Anhang F, D-535 bis D-545).

**Neu:**

- **Geplante Zustellung:** Neue Einstellung bei den Briefen (Standard aus). Ist sie an, gibt es bei Briefen an Menschen, beim Gold verschicken und beim Verschenken einer Eule oder eines Kükens die Wahl „Ankunft“: „So früh wie möglich“ (immer vorgewählt) oder „Später ankommen lassen“ mit Datum und Uhrzeit, höchstens drei Tage später als möglich. Die Eule fliegt sofort los und hält 10–30 km vor dem (ersten) Empfänger an Land ein Nickerchen, bis es Zeit für die letzten Kilometer ist – sie kommt auf etwa eine Minute genau an. Eulenübersicht und Karte zeigen das Nickerchen; zieht der Empfänger um, wartet sie bei seinem neuen Wohnort. Nicht bei Briefen an Bots und nicht mit Gast-Eulen. Das Warten zählt nicht als geflogene Kilometer.
- **Kostenpflichtige Fütterungen ausblenden:** Neue Einstellung bei den Briefen (Standard aus). Eulenkeks, Lieblingsleckerli und Mehlwurm verschwinden dann, solange sie Gold kosten würden – bei eigenen Eulen, Gast-Eulen und in der Rettungsstation. Mit Vorrat im Beutel (oder Sonderstatus) bleiben sie; Kaufen und Leihen von Eulen sind nicht betroffen.
- **Mehlwürmer im Beutel:** Bots können einem Brief 1–10 Mehlwürmer beilegen, Gutscheine bringen 1–50. Solange welche im Beutel sind, kostet der Mehlwurm eines Kükens nichts. Der Beutel-Hinweis nennt alle drei Vorräte.
- **Weihnachtsbilder der Zweiteulen:** Eulen mit zweitem Aussehen tragen in der Weihnachtszeit eigene Weihnachtsbilder – bei Tag, bei Nacht und beim Nickerchen zu Hause.

**Geändert:**

- Der VM-Test (`npm run test:vm`) löscht seinen Laufordner unter `~/.cache/posteulen-vm` am Ende selbst und räumt liegen gebliebene zu Beginn weg (vorher blieben je Lauf bis zu 25 GB liegen). PROMPT: Reste von Tests ohne Rückfrage wegräumen.
- Update-Nachricht, Hilfe, Regelwissen des Erklärbärs, Startseite (ein Satz im Infotext), README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert. Die gelieferten Bilder (Ordner „Zweiteulen Weihnachten“) sind nach Anhang B umbenannt in `images/` eingepflegt (Tippfehler bereinigt) und der Lieferordner gelöscht.

**Tests:** `shared/test/v151.test.ts` (geplante Ankunft in der Simulation, Wartepunkt, Neuplanung, Küken; Zweitbilder zu Weihnachten), `backend/test/v151.test.ts` (Brief, Gold und Geschenk mit geplanter Ankunft, `flights/earliest`, Grenzen, Umzug während des Wartens, Mehlwürmer aus Beutel und Gutschein, Einstellungen, Migration 0030 mit Bestandsdaten), `e2e/v151.spec.ts`; ergänzt `backend/test/v080.test.ts` (Mehlwürmer als Bot-Beilage), angepasst `v02.test.ts`, `v03.test.ts`, `v131.test.ts`, `shared/test/constants.test.ts`, `e2e/db-helpers.ts`; `e2e/owls.spec.ts`, `v03.spec.ts`, `v0100.spec.ts` und `v142.spec.ts` lassen jetzt in der Weihnachtszeit (ab dem 1. Advent) die Weihnachtsbilder und das Weihnachtspergament zu.

### Hinweise für Betreiber

- **Migration `0030_v151.sql`** (Schema-Version 30): neue Spalten `users.bag_mealworms`, `users.hide_paid_care`, `users.scheduled_delivery` (beide Einstellungen aus) und `central_bot_events.gift_mealworms`; die Tabelle `vouchers` wird für die Gutscheinart `mealworms` neu angelegt (vorhandene Gutscheine bleiben erhalten). Laufende Flüge sind nicht betroffen.
- **Neue Bilder:** 60 Weihnachtsbilder der Zweiteulen (je Art Tag, Nacht und Schlaf); der Build erzeugt daraus wie immer WebP-Dateien. Keine neuen Abhängigkeiten, keine neuen Dienste, keine neuen Ziele für ausgehende Verbindungen.
- Update wie immer mit `sudo posteulen-update`.

## v1.5.0 – Mehlwürmer und Mondschein im Nest

Wünsche des Auftraggebers (SPEC Anhang F, D-525 bis D-534).

**Neu:**

- **Küken-Pflege:** Küken haben nur noch zwei Knöpfe – **Streicheln** (kostenlos, beliebig oft) und einmal am Tag einen **Mehlwurm** (0,1 Gold, immer in Gold, nie aus dem Beutel, ohne Energie; Buchung „Mehlwurm“). Beide heben die Motivation einmal am Tag und ergeben zusammen einen gepflegten Tag. Wasser, Eulenkeks und Leckerli gibt es nur noch für erwachsene Eulen (`400 owl_chick_care`). Eigene Einblendungen „Küken füttern“ und „Küken streicheln“.
- **Drei Küken-Bilder je Art:** Ein Küken bekommt beim Einzug (Schlupf, Ankunft als Geschenk) das Bild, das unter den übrigen Küken derselben Art des Spielers am seltensten ist, und behält es (`owls.chick_look`, API `chickLook`). Vorhandene Küken bekamen ihr Bild beim Update reihum.
- **Küken bei Nacht:** Alle drei Küken-Bilder gibt es auch bei Nacht; Abflug und Ankunft eines Kükens zeigen sein eigenes Bild bei Tag oder Nacht.
- **Verschenkpflicht, die niemand übersieht:** Solange ein Küken verschenkt werden muss, steht oben auf jeder Seite ein roter Hinweis, einmal am Tag erscheint eine große Einblendung mit dem Bild des Kükens, der verbleibenden Zeit und „Jetzt Küken verschenken“, und jeden Tag (statt nur am Vortag) kommt eine Erinnerung im Systemchat. Die Karte „🐣 Wichtig: Ein Küken verschenken“ steht ganz oben unter „Meine Eulen“, rot umrandet; die Texte sagen deutlicher, dass eines verschenkt werden muss.
- **Jubiläum der Eulenpost:** Bei 1.000, 5.000, 10.000, 50.000, 100.000 und 1.000.000 Briefen zwischen Menschen (danach alle 500.000) bekommt jedes Konto eine feierliche Systemnachricht der Betreiber – mit Dank für das Vertrauen und der Bitte um Spenden und Verbesserungsvorschläge (Link auf die Nachricht an den Admin). Ohne Push.

**Geändert:**

- **Startseite:** Im Infotext entfällt der Satz über OpenAI und den Vorfilter der Bots (Datenschutz, Hilfe und der Hinweis in jedem Bot-Chat nennen beides weiterhin).
- Update-Nachricht, Hilfe, Erklärbär (Brief von Tag 7 und Regelwissen), Startseite, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert. Die gelieferten Bilder (Ordner „Kükeninteraktion“, „Nachtküken“, „Zweit und Drittküken“) sind nach Anhang B umbenannt in `images/` eingepflegt und die Lieferordner gelöscht.

**Tests:** `shared/test/v150.test.ts`, `backend/test/v150.test.ts` (Küken-Aussehen samt Migration, Mehlwurm und Streicheln, Gelege im Profil, tägliche Erinnerungen, Meilensteine), `e2e/v150.spec.ts`; angepasst `backend/test/stage4.test.ts`, `v02.test.ts`, `v03.test.ts`, `shared/test/constants.test.ts`, `e2e/stage4.spec.ts`, `layout.spec.ts`, `screenshots.spec.ts`, `e2e/db-helpers.ts`.

### Hinweise für Betreiber

- **Migration `0029_v150.sql`** (Schema-Version 29): neue Spalten `owls.chick_look` und `clutches.notice_on`; vorhandene Küken bekommen ihr Küken-Bild reihum.
- **Jubiläum beim Update:** Hat deine Instanz schon 1.000 oder mehr Briefe zwischen Menschen gezählt, bekommen beim ersten Start einmal alle Konten die Jubiläumsnachricht zur höchsten bereits erreichten Marke. Danach kommt jede neue Marke genau einmal.
- **Neue Bilder:** 140 Küken-Bilder (je Art Küken 2 und 3, drei Nachtbilder, Füttern und Streicheln); der Build erzeugt daraus wie immer WebP-Dateien. Keine neuen Abhängigkeiten, keine neuen Dienste.
- Update wie immer mit `sudo posteulen-update`.

## v1.4.3 – Ein zweites Schloss am Eulenturm

Wünsche des Auftraggebers (SPEC Anhang F, D-505 bis D-524).

**Neu:**

- **Zwei-Faktor-Anmeldung** (TOTP nach RFC 6238, z. B. mit KeePassXC, Aegis oder FreeOTP) für Spieler (Einstellungen), Adminpanel und Bots-Kontrollzentrum: Einschalten mit Passwort, QR-Code bzw. Schlüssel zum Abtippen und dem ersten Code; danach einmalig zehn Notfallcodes. Ein Code (oder Notfallcode) ist dann bei jeder Anmeldung nötig und vor Passwortwechsel, Kontolöschung und Ein-/Ausschalten. Ausschalten geht auch mit einem Notfallcode. Ein Spielerkonto ohne App und Notfallcode bleibt ausgesperrt – niemand kann es zurücksetzen; Adminpanel und Kontrollzentrum setzt `posteulen-cli admin-reset` bzw. `bots-reset` zurück. Das Geheimnis liegt verschlüsselt, die Notfallcodes nur als HMAC in der Datenbank.
- **Vorfilter für die Bots:** Jeder Brief eines Spielers geht vor jeder KI-Antwort zuerst allein und ohne Zusammenhang an die KI, die nur Sätze und Absätze über Drogen, Sexualität und Gewalt entfernt. Nur diese bereinigte Fassung (einmal je Brief gespeichert) sieht die KI danach – für Antwort, angepasste Briefe, Verlauf und Zusammenfassung. Bleibt nichts übrig, antwortet der Bot nicht darauf. Gilt für den Erklärbär und alle Bots des Kontrollzentrums, auch im KI-Test.
- **Automatische Updates jede Nacht** nach der Sicherung: `apt-get full-upgrade` und `posteulen-update`, Neustart nur, wenn Debian ihn verlangt; im Adminpanel abschaltbar; Fehler verständlich im Fehlerprotokoll.
- **„Server der Instanz“** (bisher „Server-Auslastung“) im Adminpanel: zusätzlich Laufzeit, wartende Updates für Debian und PostEulen (stündlich geprüft), die automatischen Updates mit Schalter und letztem Lauf und eine tägliche Prüfung öffentlicher Blocklisten für Spam, Werbung und Tracking (nicht bei Tor-only).
- **Fortschrittsbalken** bei Installation und Update: „Schritt x von y“ mit verständlichem Satz, lange Schritte mit Drehsymbol und Zeit.
- **Bots-Kontrollzentrum:** Das Geschlecht der eigenen Bot-Eule ist wählbar.

**Geändert:**

- **Rettungsstation:** wieder zwei wilde Eulen je Konto.
- **Briefe schreiben:** Lässt sich ein Brief nicht abschicken, springt die Seite zur Fehlermeldung.
- Update-Nachricht, Hilfe, Erklärbär-Wissen, Startseite, Datenschutzerklärung (Zwei-Faktor-Anmeldung, Vorfilter), README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert. Für diese Version lagen keine Dateien zum Einpflegen im Entwicklungsordner.

**Tests:** `shared/test/v143.test.ts`, `backend/test/v143.test.ts` (TOTP mit den Testvektoren aus RFC 6238, Zwei-Faktor-Anmeldung für Spieler und Panels, Vorfilter, Server-Infos, Skripte), `e2e/v143.spec.ts`; angepasst `e2e/admin.spec.ts`, `stage4.spec.ts`, `v131.spec.ts`, `backend/test/v130.test.ts`, `bots.test.ts`, `v080.test.ts`, `v083.test.ts`, `admin.test.ts`, `routes.test.ts`, `v02.test.ts`, `v03.test.ts`, `shared/test/v142.test.ts`. Der VM-Test prüft zusätzlich Zeitgeber, Server-Infos, Blocklisten, abgeschaltete automatische Updates und `posteulen-cli report`.

### Hinweise für Betreiber

- **Automatische Updates sind ab jetzt eingeschaltet:** Jede Nacht nach der Sicherung (gegen 02:30 UTC) installiert der Server die Updates für Debian und PostEulen selbst und startet neu, wenn Debian es verlangt (z. B. neuer Kernel). Wer das nicht möchte, schaltet es im Adminpanel unter „Server der Instanz“ ab. Eine Sicherung von Hand (`sudo systemctl start posteulen-backup`) löst keine Updates aus.
- **Neue Units:** `posteulen-nightly.service` (vom bisherigen `posteulen-backup.timer` gestartet), `posteulen-autoupdate.service`, `posteulen-check.timer` (stündlich) und `posteulen-blocklists.timer` (täglich). Die Prüfung der Blocklisten fragt DNS-Blocklisten ab und lädt einmal am Tag etwa 12 MB Werbe- und Tracking-Listen (GitHub, oisd.nl); sie entfällt auf Tor-only-Instanzen.
- **Migration `0028_v143.sql`** (Schema-Version 28): neue Spalte `letters.ai_text` und Tabelle `two_factor`. Ältere Briefe an Bots werden beim ersten Gebrauch bereinigt – das kostet einmalig ein paar zusätzliche KI-Aufrufe aus dem Tageslimit.
- **Neue Abhängigkeit:** `uqr` (MIT) für den QR-Code. Keine neuen Pakete auf dem Server.
- Die Zwei-Faktor-Anmeldung des Adminpanels bzw. Kontrollzentrums setzt `sudo posteulen-cli admin-reset` bzw. `bots-reset` mit zurück.
- Update wie immer mit `sudo posteulen-update` – die Fortschrittsanzeige gibt es ab dem nächsten Update auch schon während des Ladens.

## v1.4.2 – Zwillingsfedern

Wünsche des Auftraggebers (SPEC Anhang F, D-491 bis D-504).

**Neu:**

- **Zweites Aussehen:** Hat ein Spieler mehrere Eulen derselben Art, zeigt jede zweite eigene Bilder bei Tag und bei Nacht (auch in der Weihnachtszeit; Phönix ohne). Die Eule bekommt ihr Aussehen beim Einzug (das unter den übrigen Eulen dieser Art seltenere) und behält es. 40 neue Bilder `<Bildname>-Zweit.png` und `-Zweit-Nacht.png`.
- **Speicherschranke für die Datenbank:** Ist auf der Partition der Datenbank höchstens 3 GB frei, können Spieler keine Briefe und keine Nachricht an den Admin mehr schicken, offene Registrierung geht nur mit Einladungscode, und alle sehen ein Banner, dass im Eulenturm Platz geschaffen werden muss. Ab 4 GB frei steht ein Hinweis im Fehlerprotokoll; erst über 4 GB ist alles von selbst wieder wie vorher. Beide Werte im Adminpanel (neue Karte „Speicherplatz für die Datenbank“).
- **Nur im Tor-Netz:** `install.sh --tor-only` installiert PostEulen ohne Domain – App, Adminpanel und Bots-Kontrollzentrum nur unter ihren Onion-Adressen, Firewall nur SSH, keine Zertifikate. Für VMs und Raspberry Pi ohne DNS, Domain und feste IP. Dort gibt es keine Benachrichtigungen (auch nicht in Hilfe, Startseite und Datenschutzerklärung), Tor lässt sich nicht abschalten, und der Hintergrund zeigt verstreute Zwiebeln statt der Weltkarte. Keine nachträgliche Umstellung auf eine Domain.

**Geändert:**

- **Langeweile:** Eulen eines Spielers, der noch nie einen bestätigten Kontakt zu einem anderen Menschen hatte, langweilen sich nie; der Leerlauf beginnt mit dem ersten Kontakt bei null.
- **Bildbeschreibungen:** überall höchstens etwa vier Wörter (bisher teils ganze Sätze aus der Bildbeschreibung).
- **Karte:** Ziehen und Zoomen bewegen nur das fertige Bild (CSS-Transform, einmal je Frame); Namen und Symbole werden erst am Ende der Geste neu berechnet – deutlich flüssiger auf älteren Handys.
- **Rettungsstation:** Knopf „Eintreten“ direkt unter dem Bild, Begrüßung darunter (wie Postamt und Menagerie).
- Update-Nachricht, Hilfe, Erklärbär-Wissen, Startseite, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; der gelieferte Ordner „Zweiteulen“ ist eingepflegt und gelöscht.

**Tests:** `shared/test/v142.test.ts`, `backend/test/v142.test.ts`, `e2e/v142.spec.ts`; Tür der Rettungsstation in `e2e/v140.spec.ts`; angepasst `backend/test/v140.test.ts`, `admin.test.ts`, `routes.test.ts`, `shared/test/constants.test.ts` und die E2E-Tests mit Bildbeschreibungen. Der VM-Test startet zusätzlich eine zweite, frische VM für `--tor-only` (Installation, zweiter Lauf, abgelehnte Domain, Update, Konto über die Onion-Seite).

### Hinweise für Betreiber

- **Migration `0027_v142.sql`:** neue Spalten `users.human_contact_at` und `owls.look`. Konten mit Kontakten (oder Briefen) zu Menschen werden erkannt; bei allen anderen beginnt der Leerlauf der Eulen bei null. Je Spieler und Art bekommt jede zweite Eule (nach Besitzbeginn) das zweite Aussehen.
- **Speicherplatz:** Standard 3 GB Schranke und 4 GB Warnschwelle; auf sehr kleinen Platten im Adminpanel anpassen. Der Platz wird höchstens einmal pro Minute gemessen, kein neuer Zeitgeber.
- **Neue Bilder:** 40 Zweitbilder im Release (gebaut wie alle Bilder). Keine neuen Pakete, keine neuen npm-Abhängigkeiten.
- **Tor-only** gilt nur für neue Installationen (`--tor-only`); bestehende Instanzen bleiben, wie sie sind.
- Update wie immer mit `sudo posteulen-update`.

## v1.4.1 – Aufgeräumte Volieren

Wünsche des Auftraggebers (SPEC Anhang F, D-483 bis D-490): PostEulen soll dauerhaft auch auf kleinen vServern mit 1 GB RAM und 20 GB Festplatte laufen. Auf einer seit v0.2 laufenden Instanz belegten Releases und Update-Repository zusammen 8,5 GB bei einer Datenbank von 20 MB.

**Neu:**

- **Wichtiges Ziel in SPEC 2.3:** dauerhafter Betrieb auf kleinen vServern (1 GB RAM, 20 GB Festplatte); was der Betrieb ablegt, wächst nur mit den Spieldaten.
- **Schlanke Releases:** Nach dem Build werden die Bildquellen (`images/`, rund 1,8 GB) und die Zwischenbilder (`web/src/generated/owl-images/`) entfernt; Backend, Migrationen, Shared-Dateien, Produktionsabhängigkeiten und die drei `dist`-Verzeichnisse bleiben. Ein Release ist danach rund 250 MB groß. Bereits aufbewahrte Releases werden beim Update nachträglich verkleinert.
- **Staging:** Neue Versionen werden in `/opt/posteulen/staging` gebaut; erst der fertige Build wird ein Release. Was ein gescheitertes Update hinterlässt (Staging oder neues Release), wird immer entfernt – auch nach einem kaputten Build oder einem Rückfall.
- **Kein dauerhaftes Repository mehr:** Installation und Update laden nur die eine benötigte, signierte Version flach in ein vorübergehendes Repository – erst leicht ohne Dateiinhalte für Signatur, Versionsnummer und `--check`, erst nach allen Prüfungen den vollen Stand (Signatur dort erneut geprüft) – und löschen es sofort nach dem Auspacken. Abgelehnte Versionen (unsigniert, älter) laden keine Bilder mehr.
- **Kleiner Startklon** für die Installation: `git clone --depth=1 --filter=blob:none --sparse …` und `git -C posteulen sparse-checkout set deploy`.
- **Eigener npm-Downloadcache** des Builds (`/var/cache/posteulen/npm`), vor und nach jedem Build geleert.

**Geändert:**

- **Aufbewahrte Releases:** nur noch das aktive und das vorige (bisher die letzten 3); beide sind vor der Bereinigung geschützt. Aufgeräumt wird vor jedem Build, nicht erst nach einem erfolgreichen Update.
- **`install.sh --ref`** nimmt Tags, Branches und Commits mit vollständiger Kennung (40 Zeichen).
- **Meine Eulen:** „Zu Gast bei dir“ steht jetzt zwischen „Bereit für Post“ und „Unterwegs und beschäftigt“.
- **Einstellungen:** Abstand zwischen „Urlaubsmodus“ und „Statistik“.
- Update-Nachricht, Hilfe, Erklärbär-Wissen, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert.

**Tests:** `backend/test/v141.test.ts` (Verkleinern, Bereinigen, Staging, flacher Abruf mit Signaturprüfung, Reihenfolge der Schritte), `e2e/v141.spec.ts`; VM-Szenario mit kaputtem Build (Test-Tag `…-vmtest.4`), Prüfungen auf schlanke Releases nach Installation, Update von der vorigen Version, abgelehnten Versionen, Rückfall, kaputtem Build, `--rollback` und Neuinstallation aus dem kleinen Startklon; angepasst `backend/test/v03.test.ts`, `v100.test.ts`.

### Hinweise für Betreiber

- **Das erste Update auf 1.4.1 räumt auf:** Es löscht alle Releases außer dem laufenden und dem vorigen, entfernt aus beiden die Bildquellen und – nach dem erfolgreichen Update – das frühere Update-Repository `/opt/posteulen/repo`. Auf einer lange laufenden Instanz werden so mehrere GB frei. Schlägt das Update fehl, bleibt das Repository erhalten, und die alte Version läuft wie gewohnt weiter.
- **Platz für das Update:** Das Update selbst wird noch mit dem bisherigen Verfahren geholt (es lädt die neuen Bilder einmal ins alte Repository) und packt die neue Version noch neben die alten Releases aus; dafür braucht es rund 2,5 GB frei. Danach beginnt das Aufräumen, bevor gebaut wird. Spätere Updates brauchen kurzzeitig etwa 4 GB.
- **Zurück auf 1.4.0 oder älter:** Nach einem `posteulen-update --rollback` auf eine solche Version vor dem nächsten Update einmal `sudo /opt/posteulen/current/deploy/install.sh` ausführen – die alten Versionen erwarten das Repository.
- **`/root/.npm`** wird nicht mehr benutzt und kann gelöscht werden (`sudo rm -rf /root/.npm`), sofern dort nichts Eigenes liegt.
- Neues Verzeichnis `/opt/posteulen/staging` (außerhalb eines Laufs leer). Keine Migration, keine neuen Pakete, keine neuen npm-Abhängigkeiten.
- Update wie immer mit `sudo posteulen-update`.

## v1.4.0 – Ferien für die Eulen

Wünsche des Auftraggebers (SPEC Anhang F, D-467 bis D-482).

**Neu:**

- **Urlaubsmodus (Einstellungen):** bis zu 3 Urlaube je Kalenderjahr, je 1 Tag bis 6 Wochen, sofort oder bis 3 Monate im Voraus (geplante lassen sich absagen und zählen dann nicht). Alle eigenen Eulen samt Küken fliegen direkt zur Eulenpflegestation auf der Insel Inchlonaig im Loch Lomond und sind genau zum Ende wieder zu Hause; Nachzügler folgen, sobald sie frei sind; vorzeitiges Ende schickt alle sofort heim; ein Umzug lenkt die Reise um. Während des Urlaubs keine Inaktivität, keine Krankheit, keine Langeweile, kein Motivationsverlust. Hinweis oben in der App, Reise auf Eulenkarten und Karte (Insel mit Anzahl). Infotext der Startseite, Hilfe, FAQ und README erklären die Pause ohne Nachteile.
- **Gelangweilte Eulen:** Eine eigene erwachsene Eule, die 21 Tage lang nicht von einem Flug zu einem Menschen heimkommt (krank, brütend, verliehen und im Urlaub zählt nicht), langweilt sich: Systemnachricht und neues Bild „Langeweile“ bis zum nächsten Abflug zu Menschen. Nach 7 weiteren Tagen fliegt sie für immer in die Freiheit (Systemnachricht und einmal das neue Bild „Frei“). Die letzte erwachsene Eule haut nie ab.
- **Höchstzahl eigener Eulen = Zahl der Arten (21):** dann kein Kauf, kein Geschenk, kein Gutschein für eine Eule, Eulen von Bots und geheilte wilde Eulen der Rettungsstation fliegen in die Freiheit, schlüpfende Küken müssen alle verschenkt werden (an Kontakte mit Platz, sonst bleiben sie); wöchentliche Systemnachricht. Wer schon mehr hatte, behält alle.
- **Tor für Adminpanel und Bots-Kontrollzentrum:** je eine eigene, dauerhafte Onion-Adresse im selben Tor-Dienst, mit eigenen Schaltern im Adminpanel, Cookies ohne Secure, Rechenaufgabe bei jeder Anmeldung und eigener Wartezeit nach Fehlversuchen (blockiert nie die Anmeldung im Web).
- **„Über diese Instanz“:** die sechs Adressen (Startseite, Adminpanel, Kontrollzentrum – im Web und im Tor-Netz).
- **Leitprinzip „Kein Sog“** in SPEC 2.5 und PROMPT.

**Geändert:**

- **Knöpfe unter Eulen:** was gerade nicht geht, wird ausgeblendet statt ausgegraut und durchgestrichen (eigene Eulen, Gast-Eulen, Rettungsstation); die Geschenkregel steht einmal über den Karten.
- **Verleih:** an das Eulenpostamt statt an die Menagerie („An das Postamt verleihen“), je Eule einmal pro Kalenderquartal.
- **Freilassen** schon ab mehr als 5 eigenen Eulen (bisher 20).
- **Leiheulen** starten mit 75–100 % ihrer Energie (bisher 60–100 %).
- **Postamt und Menagerie:** Knopf zum Eintreten direkt unter dem Bild, Einleitung darunter.
- **Chatliste:** ein 🦉 je rastender Eule eines Kontakts (`owlsResting` statt `owlResting`).
- **„Weiterfliegen lassen“** zeigt das Bild der Gast-Eule, wie sie ohne Brief davonfliegt.
- Update-Nachricht, Hilfe, Erklärbär-Wissen und -Briefe, Startseite, Datenschutzerklärung (Urlaubszeiten), README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; die gelieferten Ordner „Eulen fliegen in die Freiheit“ und „gelangweilte Eulen“ sind eingepflegt und gelöscht.

**Tests:** `shared/test/v140.test.ts`, `backend/test/v140.test.ts`, `e2e/v140.spec.ts`, VM-Szenario mit den Onion-Adressen von Adminpanel und Kontrollzentrum; angepasst u. a. `backend/test/owls.test.ts`, `v02.test.ts`, `v03.test.ts`, `v085.test.ts`, `v090.test.ts`, `v100.test.ts`, `v130.test.ts`, `v131.test.ts`, `v132.test.ts`, `shared/test/constants.test.ts`, `game.test.ts`, `e2e/owls.spec.ts`, `stage4.spec.ts`, `v03.spec.ts`, `v0100.spec.ts`, `v130.spec.ts`.

### Hinweise für Betreiber

- **Migration `0026_v140.sql`** (Schema-Version 26): baut die Tabelle `owls` neu auf (neuer Zustand `vacation`; alle abhängigen Daten – Pflegetage, Abwesenheiten, Rettungsfälle, Flüge – bleiben erhalten), neue Spalten für Leerlauf, Langeweile und Verleih-Quartal, neue Tabellen `vacations` und `owl_vacations`, neue Spalten `users.idle_ref`, `users.owl_limit_notice_at`, `clutches.gift_all`, `homecomings.kind`. Sie läuft beim Update automatisch; das Update legt vorher wie immer eine Sicherung an.
- **Neuer täglicher Job** `boredom` (06:00 UTC: Langeweile und wöchentliche Nachricht zur Höchstzahl) und neue Ereignisse `vacation_start`, `vacation_end`, `vacation_owl_home`.
- **Tor:** Das Update richtet zwei weitere Onion-Dienste ein (Adminpanel, Kontrollzentrum). Ihre Schlüssel liegen dauerhaft in `/etc/posteulen/onion-admin` und `/etc/posteulen/onion-bots` und gehören ab jetzt zur Sicherung `posteulen-onion-*.tar.age` – bitte die nächste Sicherung wie gewohnt außerhalb des Servers aufbewahren. Neue lokale Listener: Caddy 127.0.0.1:3006/3007, Backend 127.0.0.1:3008/3009. Eigene Regeln aus `/etc/posteulen/local/admin-*.caddy` und `bots-*.caddy` gelten auch für die Onion-Seiten. Beide Seiten lassen sich im Adminpanel unter „Tor-Netz“ einzeln abschalten.
- **Neue Bilder:** 84 Dateien `images/<Art>-Langeweile(-Nacht).png` und `<Art>-Frei(-Nacht).png`; der Build erzeugt die Größen wie immer.
- Keine neuen Pakete, keine neuen npm-Abhängigkeiten.
- Update wie immer mit `sudo posteulen-update`.

## v1.3.2 – Ein Blick in den Keller und bis zum Mond

Wünsche des Auftraggebers (SPEC Anhang F, D-456 bis D-466).

**Neu:**

- **Ein-/Aus-Knopf:** Ganz rechts in der Statusleiste, hinter dem Fragezeichen, meldet ein Power-Symbol nach der Rückfrage „Möchtest du dich wirklich abmelden? Dabei werden alle Schlüssel auf diesem Gerät gelöscht.“ ab. Der Abschnitt „Abmelden“ in den Einstellungen bleibt.
- **Mond und Krone:** Ab 384.400 km (Erde–Mond) trägt eine eigene Eule statt der Weltkugel einen Mond 🌙, ab 1.000.000 km eine Krone 👑 – jeweils einmal mit feierlicher Systemnachricht (`owl_moon`, `owl_crown`).
- **Lange Briefwechsel:** Ab 30 Briefen schickt der Server zuerst nur die letzten 25 (und alle ungelesenen); ganz oben lädt „Ältere Briefe im Keller suchen“ den ganzen Verlauf. Ebenso Systemnachrichten und Bot-Chats.
- **„Über diese Instanz“:** neue Box ganz unten auf der Startseite mit Konten insgesamt und vorhanden, aktiven Konten der letzten 30 Tage, Briefen zwischen Menschen und der Summe der Eulen in Spielerbesitz (öffentlich über `GET /api/instance`, höchstens alle 10 Minuten neu gezählt).
- **Cursor im ersten Feld:** Startseite (Nutzername), Adminpanel und Bots-Kontrollzentrum (Passwort) – nur auf Geräten ohne Touchscreen.

**Geändert:**

- **Statusleiste:** Goldstand nur als Zahl hinter der Münze („⛀ 13,9“, mit Sonderstatus „⛀ ∞“).
- **Namen des Tagesangebots** bleiben bis zum Tageswechsel in der Sprache ihres ersten Würfelns; geliehene Eulen, Küken und wilde Eulen behielten ihren Namen schon vorher.
- **Installationsanleitung über die Onion-Adresse:** nennt die normale Adresse der Instanz statt der Onion-Adresse.
- **Sperbereule:** Ihr Lieblingsleckerli heißt jetzt „Moosbeeren“ (englisch „frosted cranberries“), mit neuem Bild und angepasster Beschreibung in der Menagerie.
- **Einstellungen:** Abstand zwischen „Statistik“ und „Gold und Buchungen“.
- **API:** Eulenliste und Rettungsstation liefern `badge` (`globe`/`moon`/`crown`/`null`) statt `globetrotter`; Chats und Systemnachrichten liefern `older` und kennen `?all=1`.
- Update-Nachricht, Hilfe, Erklärbär-Wissen, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; die gelieferte Datei `Sperbereule mit gefrorener Cranberry.png` ist eingepflegt und gelöscht.

**Tests:** `shared/test/v132.test.ts`, `backend/test/v132.test.ts`, `web/test/instance.test.ts`, `e2e/v132.spec.ts`; angepasst `shared/test/v130.test.ts`, `backend/test/v130.test.ts`, `e2e/owls.spec.ts`, `e2e/v131.spec.ts`.

### Hinweise für Betreiber

- **Migration `0025_v132.sql`** (Schema-Version 25): neue Spalten `owls.moon_announced`, `owls.crown_announced` und `menagerie_user_offers.language`. Sie läuft beim Update automatisch. Beim ersten Start verkündet der Server Mond und Krone für Eulen, die die Grenze schon überschritten haben.
- **Neuer öffentlicher Endpunkt** `GET /api/instance` (Rate-Limit normal) für die Box „Über diese Instanz“; er zeigt dieselben Zähler wie das Adminpanel, ohne Onion-Konten und ohne Aufschlüsselung nach Arten. Wer eine eigene Instanz betreibt, sollte wissen, dass diese Zahlen damit öffentlich sind.
- **Ersetztes Bild:** `images/Sperbereule-Leckerli.png`; der Build erzeugt die Größen wie immer neu.
- Keine neuen Dienste, keine neuen Pakete, keine neuen npm-Abhängigkeiten.
- Update wie immer mit `sudo posteulen-update`.

## v1.3.1 – Nachtwache im Nest und ein Beutel voller Kekse

Wünsche des Auftraggebers (SPEC Anhang F, D-439 bis D-455).

**Neu:**

- **Nachtbilder:** Brüten bei Nacht (`Brueten-Nacht`) und wieder gesund bei Nacht (`Gesund-Nacht`) je Art (nicht der Phönix); gezeigt, solange es am Wohnort dunkel ist, sonst wie bisher das Tagbild.
- **Beutel:** Eulenkekse und Leckerlis für den Beutel eines Spielers – von Bots (1–10 je Brief, nur mit Brief; Systemnachricht) oder von Gutscheinen des Admins (1–50). Solange der Beutel welche hat, kosten Füttern bzw. Lieblingsleckerli nichts (eigene Eulen, Leiheulen, Gast-Eulen, Rettungsstation); Leckerlis passen zu jeder Art. Oben im Postamt, bei „Meine Eulen“ und in der Rettungsstation steht „In deinem Beutel befinden sich noch … Eulenkekse und … Leckerlis.“; die Knöpfe zeigen „aus dem Beutel“.
- **Paare:** Eine weibliche eigene Eule legt nach der Heimkehr doppelt so oft Eier, wenn ein eigener erwachsener Eulenmann derselben Art an mindestens 2 der letzten 7 UTC-Tage mehr als 6 Stunden gemeinsam mit ihr einsatzbereit zu Hause war, und ebenfalls doppelt so oft, wenn sie auf der Reise bei einem Empfänger mindestens 2 Stunden neben einem einsatzbereiten Eulenmann ihrer Art gerastet hat; beides zusammen dreimal so oft.
- **Sonderstatus (Adminpanel):** Spieler per Nutzername dauerhaft oder bis zu einem Zeitpunkt privilegieren und jederzeit widerrufen: unbegrenztes Gold („∞ Gold“, nichts wird abgebucht, der gewohnte Kontostand bleibt), keine Regel für Geschenke, kein Mindestrest bei Überweisungen, mehr als 50 eigene Eulen; höchstens 20 Gold je Eule bleibt. Systemnachricht bei Erteilen und Ende.
- **Passwortprüfung** bei Registrierung und Passwortwechsel (in der App, der Server sieht das Passwort nie): nicht den Nutzernamen enthalten (Vergleich wie bei Namen), nicht auf einer Liste von 9.966 häufigen Passwörtern mit 15–64 Zeichen (aus SecLists, MIT), keine einfachen Muster (höchstens 3 verschiedene Zeichen, Wiederholungen, Folgen auf Alphabet, Ziffern und Tastaturreihen).
- **KI:** Erklärbär und Bots des Kontrollzentrums erfahren, mit welcher Eule (Name, Art, Geschlecht) ein Brief des Spielers ankam, und dürfen darauf eingehen.

**Geändert:**

- **Löschfrist:** neue Konten 180 Tage (bisher 365); bestehende Konten behalten ihre Frist; wählbar weiter 30, 90, 180 und 365 Tage.
- **Rettungsstation:** eine wilde Eule statt drei (wer noch drei hat, bekommt erst eine neue, wenn alle versorgt sind); neue wilde Eulen brauchen Artpreis × 4 × 0,7–1,3 Hilfen (vorhandene behalten ihre Zahl); eigene kranke Eulen 6–25 Hilfen (bisher 5–20); Reihenfolge Wasser, Streicheln, Medizin, Füttern, Leckerli; Abstand zwischen Infoblock und „Kranke Eulen“.
- **Knöpfe unter Eulen:** jede Zeile füllt die ganze Breite, Text zentriert – die Knöpfe bilden ein Rechteck (Eulenkarten, Gast-Eulen, Rettungsstation, Postamt, Menagerie). Heute schon erledigte Pflege bleibt mit demselben Text, ausgegraut und durchgestrichen; den Grund liest der Screenreader vor.
- **Hilfeseite** ohne eigenen Hilfe-Link oben rechts.
- **Namen (Anhang D):** aus der deutschen männlichen Liste Eli und Kiki, aus der deutschen weiblichen Liste Neo, Niko, Pino, Rio und Wendelin gestrichen.
- **Leiheulen:** Eine Namenskollision ändert nur noch den Namen, nicht Geschlecht, Energie oder Motivation – dieselbe Eule in beiden Sprachen.
- Update-Nachricht, Hilfe, Erklärbär-Wissen, Startseite, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; die gelieferten Ordner `Nachtbrüter/` und `Gesund bei Nacht/` sind eingepflegt und gelöscht.

**Tests:** `shared/test/v131.test.ts`, `backend/test/v131.test.ts`, `e2e/v131.spec.ts`, Ergänzungen in `backend/test/v080.test.ts` und `backend/test/bots.test.ts`; bestehende Tests an die neuen Regeln angepasst.

### Hinweise für Betreiber

- **Migration `0024_v131.sql`** (Schema-Version 24): neue Tabellen `privileged_users`, `owl_unready`, neue Spalten `users.bag_biscuits`, `users.bag_treats`, `owls.mate_met`, `flights.gold_paid`, `flights.owl_sex`, `central_bot_events.gift_biscuits`, `central_bot_events.gift_treats`; `vouchers` neu aufgebaut (Arten `biscuits`, `treats`, Spalte `count`). Sie läuft beim Update automatisch; kranke und brütende Eulen werden als „nicht bereit“ übernommen.
- **Neue Bilder** (40 Dateien in `images/`): je Art `…-Brueten-Nacht.png` und `…-Gesund-Nacht.png`.
- **Neue Datendatei:** `shared/src/security/common-passwords-data.ts` (erzeugt mit `node tools/passwords/build.ts`, Quelle SecLists, MIT-Lizenz, in DEPENDENCIES.md). Sie wird nur beim Erstellen eines Kontos und beim Passwortwechsel nachgeladen.
- Das Adminpanel hat einen neuen Abschnitt „Sonderstatus für Spieler“ – die einzige Stelle, an der der Admin auf einzelne Konten wirkt. Wer ihn bekommt, sieht nur der Admin.
- Keine neuen Dienste, keine neuen Pakete, keine neuen npm-Abhängigkeiten.
- Update wie immer mit `sudo posteulen-update`.

## v1.3.0 – Die Eulenrettungsstation öffnet ihr Tor

Fehlerbehebung beim Kontowechsel auf gemeinsam genutzten Geräten und Wünsche des Auftraggebers (SPEC Anhang F, D-418 bis D-438).

**Behoben – Kontowechsel und Schlüsselverwaltung:** Auf einem gemeinsam genutzten Gerät (Beobachtung: älteres iPad, erst Konto A, dessen Sitzung serverseitig ablief, dann Konto B) konnte ein gültiger Brief beim Empfänger als „nass geworden“ erscheinen und danach eine Schlüsselwarnung auftauchen; nach einem Neuladen war der Brief lesbar.

- *Ursachen (nachvollzogen):* (1) Der Chat prüfte Briefe, sobald der Tresor **geladen** war, nicht erst, wenn die Schlüssel aller Kontakte **gebunden** waren – fehlte die Bindung noch, wurde ein gültiger Brief als unlesbar gemeldet (reproduziert). (2) `accountGeneration` schützte nur einzelne Ergebnisse: Abläufe von Konto A (Tresor-Synchronisation, Schlüsselprüfung beim Anzeigen, Chat-Laden, Unlesbarkeitsmeldung) liefen nach einer Wartephase mit dem inzwischen globalen Zustand weiter und schickten ihre Anfragen mit dem Cookie von B – etwa das Markieren von Kontakten als „getrennt“ im Tresor von B, Unlesbarkeitsmeldungen für Briefe von B oder Schlüsselvergleiche gegen einen fremden Tresorzustand. (3) Jede verspätete 401-Antwort von A löste eine globale Abmeldung aus und konnte B zurücksetzen; die zugehörige Bereinigung konnte die gerade gespeicherten Schlüssel von B in IndexedDB löschen. (4) Ein zweiter Tab oder eine aus dem bfcache wiederhergestellte Seite behielt das alte Konto im Speicher, während das Cookie schon B gehörte; der Server konnte das nicht erkennen.
- *Korrektur:* Kontokontext aus Konto-ID und Generation für alle asynchronen Abläufe mit `AbortController` und Prüfung nach jedem `await`; 401 beendet nur den eigenen Kontext; serverseitige Bindung an die erwartete Konto-ID (`409 account_mismatch`, ohne Wirkung); Profil und Schlüssel nur gemeinsam und nur für dieselbe Konto-ID; Schlüsselspeicher in einer Warteschlange, mit Abschluss der Transaktion und Löschen nur für die eigene Konto-ID; Tresor mit getrenntem „geladen“/„synchronisiert“, Synchronisationen nacheinander, Versionskonflikte ohne Überschreiben; Briefprüfung wartet auf die Schlüssel („Der Brief wird gerade entsiegelt …“) und meldet nur aus der neuesten Ladeanfrage; Live-Verbindung und Zeitgeber enden mit dem Kontext; Abgleich zwischen Tabs (BroadcastChannel bzw. `storage`, ohne Schlüssel oder Token) und Prüfung nach bfcache. Echte Schlüsselabweichungen sperren den Versand weiter, Bindungen und Schlüsselhistorien bleiben erhalten.

**Neu:**

- **Eulenrettungsstation** (Übersicht, ⚕): ersetzt Krankenpflege und Eulenarzt. Kranke eigene Eulen ziehen ein (unter „Meine Eulen“ mit leerer Stange) und brauchen 5–20 Hilfen; dazu immer drei wilde kranke Eulen (nie Phönix oder Virginiauhu). Fünf Hilfen je einmal am Tag (Streicheln beliebig oft), Medizin, Wasser und Streicheln kostenlos. Geheilte wilde Eulen fliegen in die Freiheit oder bleiben als Posteule. Bilder nach Jahreszeit (mit Vorfrühling) und Tag/Nacht.
- **Statistik** in den Einstellungen: Briefe, Tage seit Kontoerstellung, aktive Tage, Kilometer zwischen Menschen, Interaktionen je Art.
- **ASCII-Modus:** einzelne Briefe in Schreibmaschinenschrift für beide Seiten.
- **Weltkugel 🌍** hinter dem Namen von Eulen mit mehr als 40.030 km, mit feierlicher Systemnachricht.
- **Namen nach Geschlecht** für Leiheulen, Küken und wilde Eulen (neue Listen, Anhang D); Geschlecht der Leiheulen schon im Angebot sichtbar.
- **Hilfe** über das Fragezeichen neben dem Sprachfähnchen, ganz unten in den Einstellungen und im Erklärbär-Chat.

**Geändert:**

- „Eulen“ heißt in Übersicht und Überschrift „Meine Eulen“ (unten weiter „Eulen“); neue Sortierung: bereite Eulen nach Besitzbeginn, übrige nach Beginn der Abwesenheit. Die Rettungsstation nimmt den Platz der Hilfe-Kachel ein.
- Der Phönix wird nie krank.
- Gold und Eulen verschenken nur noch aktive Spieler, alle zwei Wochen einmal.
- Tausendertrennzeichen überall (Punkt bzw. Komma).
- Neuer Spendentext auf Startseite und im README; Hinweis, dass PostEulen auch im Graustufenmodus funktioniert (für Kinder).
- Update-Nachricht, Hilfe, Erklärbär, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; der gelieferte Ordner `Eulenrettungsstation/` ist eingepflegt und gelöscht.

**Tests:** neue Tests in `web/test/` (Kontext, API, Schlüsselspeicher mit verzögerter IndexedDB-Nachbildung, Tresor, 680-Zeichen-Brief), `shared/test/v130.test.ts`, `backend/test/v130.test.ts`, `e2e/v130.spec.ts` (Kontowechsel ohne Neuladen mit verspäteten Antworten und zweitem Tab in WebKit und Chromium, Oberfläche); bestehende Tests angepasst.

### Hinweise für Betreiber

- **Migration `0023_v130.sql`** (Schema-Version 23): neue Tabellen `rescue_cases`, `rescue_wild`, `user_stats`, `activity_days`, neue Spalten `users.last_gift_day`, `users.ascii_mode`, `owls.globe_announced` und Trigger für die Statistik. Sie läuft beim Update automatisch. Dabei werden Eulen in Krankenpflege oder beim Eulenarzt sofort gesund, unbehandelte kranke Eulen kommen in die Rettungsstation, ein kranker Phönix wird gesund. Beim ersten Start zählt der Server Statistik und Tageslog einmal aus den gespeicherten Briefen und Flügen nach und verkündet die Weltkugel für Eulen, die schon mehr als 40.030 km geflogen sind.
- **Neue Bilder** (108 Dateien in `images/`): je Art Krank, Krank-Nacht, Medizin, Gesund sowie die Rettungsstation außen und innen je Jahreszeit; der Build erzeugt sie wie immer.
- Keine neuen Dienste, keine neuen Pakete, keine neuen npm-Abhängigkeiten.
- Der Server antwortet Anfragen eines alten Tabs, dessen Cookie inzwischen einem anderen Konto gehört, mit `409 account_mismatch`; im Fehlerprotokoll erscheint dazu nichts.
- Der Abschnitt „Wer bezahlt das eigentlich?“ nennt die Kosten von posteulen.de. Wer eine eigene Instanz betreibt, passt `shared/src/texts/about.ts` und das README an.
- Update wie immer mit `sudo posteulen-update`.

## v1.2.4 – Kilometerzähler und ein Gruß vom Schalter

Wünsche des Auftraggebers zu Startseite, Eulen, Postamt, Benachrichtigungen und Adminpanel (SPEC Anhang F, D-406 bis D-417).

**Neu:**

- **Kilometer eigener Eulen:** In der Eulenübersicht steht unter dem Namen jeder eigenen Eule (auch Küken), wie weit sie insgesamt geflogen ist, z. B. „Sperbereule · weiblich · 1.234 km“. Gezählt wird beim Ende jedes Flugs die Summe der Flugabschnitte des Flugplans (mit Halten, Umwegen und Umkehr); die Flüge vor dem Update werden beim ersten Start einmal nachgerechnet. Leih- und Gast-Eulen zeigen keine Kilometer.
- **Postamt:** Statt „Heute im Angebot …“ begrüßt der Schalter: „Herzlich willkommen! Möchtest du eine Eule leihen? Im Moment sind … reisebereit.“ – mit den Eulen, die heute noch angeboten und nicht geliehen sind. Jede Leiheule hat eine Beschreibung (Texte des Auftraggebers, ins Englische übertragen). Die Teams stehen in der Reihenfolge des Auftraggebers.
- **Neue Pushes:** Kontakt verbunden (an den, der zuerst hinzugefügt hat), Spendenbitte, eigene Eule krank geworden.
- **Push öffnet die passende Seite:** Briefwechsel, Eulenübersicht, Adressbuch oder Systemnachrichten – nur nach der Art des Pushs, ohne IDs in der Nutzlast; eine offene App wechselt ohne Neuladen dorthin.
- **Push-Wiederholung:** Vorübergehend gescheiterte Pushes (Netzwerk, DNS, 408, 429, 5xx) bleiben ausstehend und werden nach 1, 5, 30, 120 und 360 Minuten erneut versucht, höchstens 24 Stunden lang; nach einem Neustart sofort. Abgelehnte Endpunkte, 404/410, andere 4xx und der Test-Push werden nicht wiederholt. Ins Fehlerprotokoll kommt erst das endgültige Scheitern.
- **Startseite:** neuer Abschnitt „Wer bezahlt das eigentlich?“ (englisch „Who pays for all this?“) mit den Kosten des Projekts und einem Link auf die Spendenseite (`[Text](donate)` als einziger Link nach außen in der Markdown-Teilmenge); ebenso im README.

**Geändert:**

- **Langes Pergament kostenlos.** Ob ein langer Brief geht, entscheidet nur die Eule.
- **Eulenarten:** nur noch kurzes Pergament tragen zusätzlich Ostkreischeule, Südliche Weißgesichtseule, Mähnenkauz, Waldohreule und Schleiereule; Sumpfohreule 10 Gold; Schleiereule Geschwindigkeit 1,3 (32,5 km/h) und Erholung 1,3; Sperbereule Erholung 1,2; Waldkauz Erholung 0,9, Geschwindigkeit 1,0 (25 km/h) und 430 Energie. Bestehende Eulen übernehmen die neuen Werte (Energie über 430 wird beim Anzeigen gekappt); laufende Flüge behalten ihren Plan.
- **Brief mit Rast:** ein Push „Eine Eule hat Post gebracht und rastet bei dir.“ statt zweier – auch bei Eulen der Bots.
- **„Neue Post!“** erscheint nur noch bei ungelesenen Briefen; Systemnachrichten zeigen ihren Zähler in der Chatliste. Systemnachrichten lösen außer den Ereignissen aus SPEC 11.2 keinen Push aus.
- **Startseite:** „Selbstverständlich gibt es auch keine In-App-Käufe.“ fett; im Infotext die heimkehrende Südliche Weißgesichtseule statt des Gruppenbilds; ohne Anmeldung richten sich Tag, Nacht, Weihnachtszeit und Jahreszeit der Bilder nach Uhr, Kalender und Zeitzone des Geräts statt nach Berlin (Orte der Zeitzonen aus der tz-Datenbank, neues Werkzeug `tools/zones/build.ts`).
- **Einstellungen:** Benachrichtigungen gleich unter „Abmelden“.
- **Adminpanel:** Der Verlauf der Rundnachrichten behält jeden Eintrag 180 Tage.
- **SPEC:** Anhang B nach Preis sortiert.
- Update-Nachricht, Hilfe, Erklärbär, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; die gelieferte Datei `TexteLeiheulen.txt` ist eingepflegt und gelöscht.

**Tests:** neue Tests in `shared/test/v124.test.ts`, `backend/test/v124.test.ts` und `e2e/v124.spec.ts`; bestehende Tests an die neuen Werte angepasst; voller `npm test`.

### Hinweise für Betreiber

- **Migration `0022_v124.sql`** (Schema-Version 22): neue Spalten `owls.km_flown` und `notifications.push_attempts`. Sie läuft beim Update automatisch. Beim ersten Start rechnet der Server die Kilometer aus allen gespeicherten Flügen einmal nach (gemerkt in `meta.km_backfill`); das dauert auf großen Instanzen einen Moment.
- Keine neuen Dienste, keine neuen Pakete, keine neuen npm-Abhängigkeiten, keine neuen Bilder.
- Der Abschnitt „Wer bezahlt das eigentlich?“ nennt die Kosten von posteulen.de. Wer eine eigene Instanz betreibt, passt `shared/src/texts/about.ts` an.
- Update wie immer mit `sudo posteulen-update`.

## v1.2.3 – Ein frisch gefegter Eingang

Wünsche des Auftraggebers zur Startseite und zum README (SPEC Anhang F, D-401 bis D-405).

**Neu:**

- **Infotext auf der Startseite:** Unter den Links steht in einer eigenen Box der Text „Über PostEulen“ (englisch „About PostEulen“) mit fünf Abschnitten – Eulen und Flug, ein guter erster Messenger für Kinder, Sicherheit, PostEulen ohne App-Store aufs Handy, Hilfe. Fünf Bilder in halber Textbreite, abwechselnd rechts und links: Schreibtisch nach Jahreszeit, Gruppenbild, Menagerie und Eulenpostamt (jeweils Tag, Nacht, Weihnachtszeit; ohne Anmeldung Berlin) und der fressende Elfenkauz. Auf dem Handy stehen die Bilder in voller Breite über ihrem Text. Die Installationsanleitung nennt die Adresse, unter der die Seite aufgerufen wurde.
- **Markdown für feste Texte:** Der Infotext liegt als Markdown in `shared/src/texts/about.ts`; eine kleine, eigene Teilmenge (`shared/src/markdown.ts`) wird als Elemente gerendert, nie als HTML, Links nur auf Seiten der App.

**Geändert:**

- **Box „Anmelden“:** Überschrift mittig, „Anmelden“ links, „Konto erstellen“ rechts, der Inhalt senkrecht mittig in der Box.
- **Linkbox** (Hilfe, Datenschutz, Impressum, Spenden, Quelltext, Tor-Netz) so breit wie die übrige Seite, Links gleichmäßig verteilt.
- **README:** Im Kinderkapitel steht, dass es keine In-App-Käufe und keine andere Möglichkeit gibt, echtes Geld auszugeben, und dass jeder das Gold täglich automatisch bekommt; ebenso in Hilfe (FAQ „Was kostet PostEulen?“) und Erklärbär-Wissen.
- Hilfe, README und Erklärbär nennen den Ort der Links „Tor-Netz“ und „Spenden“ neu (Linkleiste unter der Anmeldung statt „ganz unten“).
- Szene und Bildbeschreibung der Orte gemeinsam in `web/src/lib/places.ts`.
- Update-Nachricht, Hilfe, Erklärbär, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; die gelieferte Datei `Text Startseite.txt` ist eingepflegt und gelöscht.

**Tests:** auf Wunsch nur das Betroffene – Lint, Typprüfung, Unit-Tests von `shared` und die Update-Nachrichten, Build, E2E der Startseite (neu `e2e/v123.spec.ts`), Layout in vielen Breiten, App-Hülle, Barrierefreiheit der öffentlichen Seiten und Ortsbilder in beiden Profilen. Kein vollständiger `npm test`, kein VM-Test.

### Hinweise für Betreiber

- Keine Migration (Schema-Version bleibt 21), keine neuen Dienste, keine neuen Pakete, keine neuen Abhängigkeiten, keine neuen Bilder.
- Der Infotext nennt die Brieffreunde von posteulen.de (Erklärbär, Eulenforscher, entfernte Tante). Wer eine eigene Instanz mit anderen Bots betreibt, passt `shared/src/texts/about.ts` an.
- Update wie immer mit `sudo posteulen-update`.

## v1.2.2 – Trockene Füße im Atlas

Korrekturversion nach Hinweisen des Auftraggebers (SPEC Anhang F, D-396 bis D-400).

**Behoben:**

- **Karte:** Bäume, Gipfel, Hügel und die übrigen Symbole der Atlas-Ebene stehen nur noch an Land – nicht mehr auf Meeren, Seen und Stauseen (z. B. Bottnischer Meerbusen, Hudson Bay, Onega-, Ladoga- und Baikalsee, Rybinsker Stausee) und ohne über das Ufer zu ragen. Das Kartenwerkzeug gibt jeder Fläche am Wasser eine kleine Land/Wasser-Maske mit (aus Natural Earth, Land ohne Seen); der Browser zeichnet ein Symbol nur, wenn Fuß, Seiten und Spitze auf Land stehen. Namen von Gebirgen, Wäldern und Landschaften, die auf dem Wasser lagen, stehen jetzt auf Land (die Skandinavische Taiga in Västerbotten statt auf dem Meerbusen).
- **Begleitbrief zu Gold von Bots:** Schickt ein Bot des Kontrollzentrums Gold mit Brief, nennt der Begleitbrief den Betrag des Events statt „0,0 Gold“. Die Gutschrift und die Buchung waren schon vorher richtig.
- **Eulenübersicht:** Leerzeichen zwischen dem Namen einer Leiheule und „(Leiheule)“.
- **Adminpanel:** Abstand zwischen „Server-Auslastung“ und „Statistik“ wie zwischen allen anderen Karten.
- Update-Nachricht, Hilfe, Erklärbär, README, SPEC und PROMPT auf Deutsch und Englisch aktualisiert; im Repository liegt kein unbenutztes Bild (506 Bilddateien, alle in Gebrauch).

### Hinweise für Betreiber

- Keine Migration (Schema-Version bleibt 21), keine neuen Dienste, keine neuen Pakete, keine neuen Abhängigkeiten.
- Die Kartendaten der Atlas-Ebene werden etwas größer (gut 30 KiB komprimiert).
- Update wie immer mit `sudo posteulen-update`.

## v1.2.1 – Neue Türen, neue Fenster

Wünsche des Auftraggebers zu Menagerie, Eulenübersicht, Briefwechsel, Bots-Kontrollzentrum und Adminpanel (SPEC Anhang F, D-387 bis D-395).

**Neu:**

- **Server-Dashboard im Adminpanel:** ganz oben drei bunte Ringe (Grün bei 0 % bis Rot bei 100 %, einmal ganz herum) für die durchschnittliche Prozessorauslastung (alle Kerne zusammen) und Arbeitsspeicherbelegung der letzten 7 Tage sowie die aktuelle Belegung der Festplatte mit den Spieldaten. Gemessen wird alle 10 Minuten von einem eigenen, sparsamen systemd-Timer (`posteulen-stats.timer`, Dienstbenutzer, ohne Netz); der Hauptdienst bleibt unverändert gehärtet. Admin-API `GET /api/server-load`.
- **Menagerie mit Eingang:** draußen das neue Außenbild, die Einleitung und der Knopf „Menagerie betreten“; drinnen (`/app/menagerie/innen`) das Innenbild bei Tag, bei Nacht und in der Weihnachtszeit über der Kaufliste.
- **Eulenübersicht nach Einsatzbereitschaft:** „Bereit für Post“ (eigene und Leiheulen gemischt, die mit der vollsten Energie in Prozent zuerst), darunter „Unterwegs und beschäftigt“ (die mit der frühesten voraussichtlichen Rückkehr zuerst). Leiheulen tragen „(Leiheule)“ hinter dem Namen.
- **Schreibtisch über dem Briefwechsel:** statt des festen Bilds ein Schreibtisch am Fenster, draußen die Jahreszeit am Wohnort – Weihnachtszeit, Winter (bis Ende Februar), Frühling (ab März), Sommer (ab Juni), Herbst (ab September), November (bis zum ersten Advent) –, jeweils bei Tag und bei Nacht.
- **Virginiauhu** fliegt mit 65 km/h (vorher 85 km/h).
- **Bots-Kontrollzentrum:** „Charakter und Hintergrund“ fasst 16.000 Zeichen (vorher 8.000).
- **Bilder:** neue Außenbilder der Menagerie, vier Innenbilder der Menagerie, zwölf Schreibtischbilder, neue Tagflugbilder von Virginiauhu und Waldohreule; `Briefwechsel.png` entfällt. 506 Bilddateien, keine fehlt.
- Hilfe, Erklärbär, README, SPEC, PROMPT und Update-Nachricht auf Deutsch und Englisch aktualisiert.

### Hinweise für Betreiber

- Keine Migration (Schema-Version bleibt 21), keine neuen Pakete, keine neuen Abhängigkeiten.
- `npm audit`: Laufzeit 0 Funde; in den Entwicklungswerkzeugen ein neuer hoher Hinweis zu `picomatch` 4.0.7 ohne verfügbare Korrektur (betrifft nur den Build, siehe `DEPENDENCIES.md`).
- **Neuer Zeitgeber** `posteulen-stats.timer` (mit `posteulen-stats.service` und dem Skript `/usr/local/sbin/posteulen-server-load`): `configure.sh` richtet ihn bei Installation und Update ein und schaltet ihn ein. Er schreibt alle 10 Minuten eine Zeile nach `/var/lib/posteulen/server-load` (höchstens gut 7 Tage, etwa 50 KB). Prozessor und Arbeitsspeicher erscheinen im Adminpanel 10 bis 20 Minuten nach dem Update. Kontrolle: `systemctl list-timers posteulen-stats.timer`.
- Update wie immer mit `sudo posteulen-update`.

## v1.2.0 – Ein Atlas für die Eulen

Die Karte bekommt das Aussehen eines handgezeichneten historischen Atlas, dazu Wünsche des Auftraggebers zu Postamt, Briefen und Bildern (SPEC Anhang F, D-379 bis D-386).

**Neu:**

- **Karte als historischer Atlas:** warmes Pergament mit Papierkörnung, feine Sepia-Küsten mit Wellenlinien im Wasser, gestrichelte Landesgrenzen, Gradnetz, gedämpft blaue Flüsse und Seen, schraffierte Gebirge, Mittelgebirge als Hügel, olivgrüne Baumgruppen, Heiden, Feuchtgebiete und Wüsten. Funktionen, Koordinaten, Marker, Tag/Nacht und alle Spiel-Ebenen bleiben unverändert.
- **Namen nach Zoom:** Ozeane, Meere, Buchten, Flüsse, Seen, Gebirge, Wälder und Landschaften erscheinen je nach Zoomstufe, ohne sich zu überlappen – im Westeuropa-Ausschnitt deutlich dichter (z. B. Norddeutsches Tiefland, Lüneburger Heide, Mecklenburgische Seenplatte, Harz, Eifel, Thüringer Wald, Erzgebirge, Schwarzwald, Schwäbische Alb, Bayerischer Wald, Alpen, Rhein, Donau, Main, Elbe, Weser, Oder, Bodensee). Kartenschrift EB Garamond: Länder in gesperrten Großbuchstaben, Städte aufrecht, Natur und Gewässer kursiv. Deutsch und Englisch.
- **Legende:** „Nacht“ ohne Erklärung in Klammern, „Reisende Eulen“ statt „Deine Eulen unterwegs“.
- **Eulenpostamt mit Eingang:** Zuerst Ortsbild, Einleitung und der Knopf „Eulenpostamt betreten“; drinnen (`/app/postamt/innen`) das Innenbild des Eulenteams des Tages bei Tag, bei Nacht und in der Weihnachtszeit, darunter Leiheulen und Angebot.
- **Briefe:** Zeit, Pergamentart, überbringende Eule und Status stehen unter dem Pergament statt darauf.
- **Bilder:** Eulen schauen nachts im Dunkeln grummelig (alle 21 Arten), Weihnachtsschlaf der Zypern-Zwergohreule, 16 Innenbilder des Postamts. Es fehlen keine Bilder mehr.
- Hilfe, Erklärbär, README, SPEC, PROMPT und Update-Nachricht auf Deutsch und Englisch aktualisiert.

### Hinweise für Betreiber

- Keine Migration (Schema-Version bleibt 21), keine neuen Dienste, keine neuen Pakete auf dem Server.
- Neue Abhängigkeit im Web-Build: `@fontsource/eb-garamond` 5.3.0 (OFL). Die Web-App wird durch die Atlas-Daten (etwa 230 KiB komprimiert, geladen mit der Karte), die Kartenschrift und die neuen Bilder größer.
- Update wie immer mit `sudo posteulen-update`.

## v1.1.0 – Der Eulenturm wird weihnachtlich

Vorbereitungen auf die Weihnachtszeit und Wünsche des Auftraggebers (SPEC Anhang F, D-365 bis D-378).

**Neu:**

- **Weihnachtspergament:** Briefe, die vom ersten Advent bis zum Ende des zweiten Weihnachtsfeiertags geschrieben werden (Ortszeit am Wohnort des Absenders), liegen dauerhaft auf einem von vier Briefpapier-Paaren (A eigene Briefe, B Gegenüber). Das Paar ist je Briefwechsel fest ausgelost und auf beiden Seiten gleich; dunkle Papiere bekommen helle Tinte.
- **Schreibfeld wie der Brief:** Das Textfeld zeigt Handschrift und Pergament des eigenen Briefs, in der Weihnachtszeit das Weihnachtspergament.
- **Neue Handschrift** für empfangene Briefe: Playwrite DE VA (Vereinfachte Ausgangsschrift) statt Playwrite DE Grund.
- **Ankunftsbilder** erscheinen bei der ersten Gelegenheit (offene App, Start, Anmeldung) statt erst im Chat (`GET /api/arrivals`).
- **Nacht- und Weihnachtsbilder:** Eulen hellwach bei Nacht, wenn es am Wohnort dunkel ist; in der Weihnachtszeit Weihnachtsbilder für Eulen, Postamt und Menagerie; Gruppenbild bei Tag, Nacht und Weihnachten (ohne Anmeldung: Berlin). Bild oben auf der Briefwechsel-Seite.
- **Große Eulenbilder** über die ganze Kartenbreite (Eulen und geliehene Eulen im Postamt), am Desktop zwei Karten nebeneinander; unterwegs der **nächste Halt mit Uhrzeit** und die Rückkehrzeit.
- **Postamt-Teams:** Jedes Konto bekommt täglich eines von vier Teams (A–D, je fünf Arten), nie dasselbe wie am Vortag; alle Eulen des Teams sind leihbar.
- **Zwei neue Arten:** Ostkreischeule (47 Gold, Team A) und Zypern-Zwergohreule (15 Gold, Team B).
- **Rast** auch 6 und 12 Stunden.
- **Adminpanel:** Zahl der über die Onion-Adresse erstellten Konten (gezählt ab 1.1.0).
- Virginiauhu 68 Gold, Lieblingsleckerli Speckmäuse.
- Hilfe, Erklärbär, README, SPEC, PROMPT und Update-Nachricht auf Deutsch und Englisch aktualisiert.

### Hinweise für Betreiber

- Migration `0021_v110.sql` (Schema-Version 21): neue Spalten `letters.christmas`, `menagerie_user_offers.team`, `users.via_onion`. Sie läuft beim Update automatisch; vorhandene Briefe bleiben auf normalem Pergament, vorhandene Konten zählen als über die normale Domain erstellt.
- Ein neuer Server-Schlüssel wird aus der vorhandenen Geheimnis-Datei abgeleitet (nichts zu tun).
- Keine neuen Pakete auf dem Server, keine neuen Dienste. Die Web-App ist durch die zusätzlichen Bildgrößen größer (Bilder werden weiter nur bei Bedarf geladen).

## v1.0.0 – Die große Turmprüfung

Wartungsversion mit Schwerpunkt Sicherheit: keine neuen Funktionen (SPEC Anhang F, D-354 bis D-364).

**Geschlossene Lücken** (jede mit einem Test, der ohne die Korrektur fehlschlägt, `backend/test/v100.test.ts`):

- **Versteckte Lesebestätigung:** Die API verriet dem Absender über `arrivalSeen`, ob der Empfänger die Ankunft eines Briefs schon gesehen hatte. Jetzt erfährt das nur der Empfänger.
- **Passwortwechsel:** Ein Login, der vor einem Passwortwechsel begonnen hatte, ließ sich bis zu einer Minute danach noch mit dem alten Passwort abschließen (Konten, Adminpanel, Kontrollzentrum). Login-Versuche sind jetzt an den Passwort-Datensatz gebunden.
- **Fehlerprotokoll:** Jedes Konto konnte mit erfundenen Meldungen „Brief nicht lesbar“ Einträge im Fehlerprotokoll erzeugen. Protokolliert wird nur noch, was einen echten ungelesenen Brief betrifft.
- **Tor-Zugang:** Eine einzelne Person konnte alle Tor-Nutzer vom Anmelden und Schreiben aussperren. Jetzt verlangt jeder Login über Tor das Captcha (statt einer gemeinsamen Wartezeit), Anmelde-Anfragen haben ein eigenes Budget, und teure Aktionen angemeldeter Konten zählen je Konto. Die Registrierung bleibt bei 5 je Stunde für alle Tor-Nutzer zusammen.
- **Update-Skript:** `posteulen-update` spielte auch eine ältere, echt signierte Version ein. Jetzt nur noch mit `--allow-downgrade`; der Weg zurück bleibt `--rollback`.
- **Update und Tor-Helfer:** Lief gerade der Tor-Helfer (nach dem Umschalten im Adminpanel oder direkt nach der Installation), brach `posteulen-update` mit „Es läuft bereits ein Update“ ab. Jetzt wartet es bis zu 10 Minuten auf die Sperre.
- **Sicherung und Rückfall:** Die Skripte arbeiteten als root im Datenverzeichnis des Dienstes; ein gekaperter Dienst hätte sich darüber fremde Verzeichnisse übereignen lassen können. Jetzt arbeiten sie dort als Dienstbenutzer.

**Außerdem:**

- Direkte Abhängigkeiten aktualisiert (`@fastify/cookie` 11.1.5, `altcha-lib` 2.8.0, `svelte` 5.57.3, Entwicklungswerkzeuge); `npm audit`: Laufzeit 0 Funde.
- Alle deutschen und englischen Texte Korrektur gelesen: Leiheulen kehren „ins Eulenpostamt“ zurück, Hilfe und Erklärbär ohne Versionsgeschichte, einheitliche Prozentangaben im Englischen, kleinere Unstimmigkeiten.
- SPEC und PROMPT beschreiben nur noch den aktuellen Stand (Änderungsanhänge älterer Versionen und überholte Entscheidungen gestrichen); Widersprüche zum Code behoben (Zahl der Listener, Bots bei der Registrierung, Sprache der Panels, Konstanten in Anhang A).
- Update-Nachricht an alle Konten.

### Hinweise für Betreiber

- Keine Migration, keine neuen Pakete auf dem Server, keine neuen Dienste.
- Geändert sind `deploy/backup.sh`, `deploy/update.sh`, `deploy/posteulen-update` und `deploy/lib.sh`. Das Update auf 1.0.0 läuft noch mit dem Update-Befehl der installierten Version; der Schutz vor älteren Versionen gilt ab dem Stand 1.0.0.
- Über Tor löst die App jetzt bei jeder Anmeldung die Rechenaufgabe – das dauert einen Augenblick länger als im Clearnet.
- Update wie immer mit `sudo posteulen-update`.

## v0.10.1 – Frisch gefegt im Postamt

Kleinigkeiten aus 0.10.0 (SPEC Anhang AC, D-346 bis D-353).

- **Virginiauhu:** eigene Bilder für Brüten und Küken; die Bildliste ist vollständig.
- **Eulenübersicht:** „Deine Eulen“ stehen über den Leiheulen. Eulen, die gerade unterwegs sind, zeigen
  keine Tragfähigkeit mehr – nur, was sie gerade tun.
- **Eulenwahl:** Die Leiheulen des Tages erscheinen nur noch, wenn keine andere Eule den Brief tragen kann
  (z. B. keine einsatzbereit ist oder alle nur das kurze Pergament tragen). Sonst leiht man im Postamt.
- **Briefwechsel:** Empfangene Briefe zeigen „Empfangen am TT.MM.JJJJ um hh:mm“, eigene „Abgeschickt am …“.
  Wann das Gegenüber geschrieben hat, ist nicht mehr zu sehen.
- **Postamt:** Titel, Bild, Einleitung, dann „Deine Leiheulen“ (nur wenn es welche gibt), zuletzt das
  Leihangebot.
- **Gestaltung:** Seitentitel und Zwischenüberschriften außerhalb von Karten stehen zentriert auf einem
  Schild in voller Inhaltsbreite; die Ortsbilder von Postamt und Menagerie sind so breit wie die Inhalte.
- **Doku:** Hilfe, Erklärbär, README, SPEC und PROMPT; Update-Nachricht an alle Konten.

### Hinweise für Betreiber

- Keine Migration, keine neuen Pakete, keine Änderung an Skripten oder Diensten.
- Neue Bilder in `images/`: `Virginiauhu-Brueten.png`, `Virginiauhu-Kueken.png` (werden beim Build
  umgerechnet; der Build warnt nicht mehr über fehlende Bilder).
- Update wie immer mit `sudo posteulen-update`.

## v0.10.0 – Ein Postamt für den Eulenturm

Schwerpunkt: Eulenpostamt und Tragfähigkeit der Eulen (SPEC Anhang AB, D-328 bis D-345).

- **Eulenpostamt:** neue Kachel „Postamt“ an der Stelle von „Finanzen“. Dort stehen die Leiheulen des
  Tages mit Werten, Tragfähigkeit und Leihgebühr, darunter die geliehenen Eulen mit allen Knöpfen (pflegen,
  Brief schreiben, Gold verschicken). Die Menagerie ist nur noch zum Kaufen und Verleihen da.
- **Ortsbilder:** Menagerie und Postamt zeigen oben ein Bild – bei Tag oder Nacht am Wohnort.
- **Tragfähigkeit:** nur kurzes Pergament (Kanincheneule, Elfenkauz), kurzes und langes (Waldkauz,
  Schleiereule, Sumpfohreule, Waldohreule, Südliche Weißgesichtseule, Maskeneule, Haubenkauz, Mähnenkauz)
  oder alles inkl. Gold (Bartkauz, Sperbereule, Schneeeule, Brillenkauz, Milchuhu, Riesenkauz,
  Riesenfischuhu, Virginiauhu, Phönix). Gilt für die Eulen der Spieler, der Server prüft es; Bot-Eulen
  tragen weiter alles. Kaufliste, Leihangebot, Eulenkarten und Eulenwahl zeigen es an.
- **Leiheulen**, die Gold tragen, kosten 0,2 Gold; alle anderen weiter 0,1. Die Auswahl bleibt zufällig.
- **Preise:** Phönix 150 Gold (vorher 100). Der Virginiauhu ist eine normale Art für 60 Gold: kaufen,
  leihen, an die Menagerie verleihen, Eier.
- **Füttern:** Eulenkeks und Lieblingsleckerli je einmal am Tag immer, danach erneut, solange die Energie
  gerade nicht voll ist – jedes Mal bezahlt; die Motivation steigt weiter nur einmal am Tag.
- **Gold verschicken** per Knopf an einer einsatzbereiten Gold-Eule (eigen oder geliehen), sobald genug
  Gold da ist. Goldstand oben rechts; tägliches Gold und Buchungen in den Einstellungen, wo „Abmelden“ jetzt
  ganz oben steht.
- **Grummelig:** Eulen mit 80 % Motivation zeigen zu Hause das grummelige Bild.
- **Doku:** Hilfe (neue Abschnitte „Eulenpostamt“ und „Was eine Eule tragen kann“), Erklärbär, README,
  SPEC und PROMPT; Update-Nachricht an alle Konten.

### Hinweise für Betreiber

- Keine Migration, keine neuen Pakete, keine Änderung an Skripten oder Diensten.
- Neue Bilder in `images/`: `Menagerie-Tag.png`, `Menagerie-Nacht.png`, `Postamt-Tag.png`,
  `Postamt-Nacht.png` (werden beim Build umgerechnet). Für den Virginiauhu fehlen noch
  `Virginiauhu-Brueten.png` und `Virginiauhu-Kueken.png` – bis dahin Platzhalter (der Build warnt).
- Laufende Flüge, Leihen und Gelege bleiben unverändert; die Tragfähigkeit gilt für neue Sendungen.
- Update wie immer mit `sudo posteulen-update`.

## v0.9.0 – Eulen auf verborgenen Pfaden

Schwerpunkt: PostEulen im Tor-Netz (SPEC Anhang AA, 16.5, D-309 bis D-327).

- **Onion-Dienst:** PostEulen ist parallel zur Domain als Onion-Adresse erreichbar – dieselbe App mit
  denselben Konten, Briefen und Spielständen; eine Sitzung je Konto gilt für die ganze Instanz. Die
  Onion-Seite spricht `http` (Tor verschlüsselt selbst) über einen lokalen Caddy-Listener; die API kommt
  über einen zweiten, lokalen Eingang des Backends.
- **Einrichtung automatisch** bei Installation und Update (auch nachträglich): Paket `tor` aus Debian,
  eigene Instanz `tor@posteulen`, Schlüssel maßgeblich in `/etc/posteulen/onion` (nie überschrieben,
  Teil jeder Sicherung). Die Adresse bleibt bei erneuter Installation, Update, Rückfall und
  Wiederherstellung gleich.
- **Strenge Limits über Tor:** alle Tor-Besucher zählen wie eine IP; dazu Proof of Work und
  Verbindungsgrenzen von Tor.
- **Adminpanel:** Schalter „Zugang über das Tor-Netz“ (Standard an; stoppt Tor auf dem Server ganz),
  Zustand und Adresse; Fehler von Tor im Fehlerprotokoll. Neue Statistik: Eulen der Spieler je Art (ohne
  Leih- und Bot-Eulen, mit Küken).
- **Startseite:** Link „Tor-Netz“ in der Fußzeile (erst nach erfolgreicher Einrichtung); die normale Seite
  sendet `Onion-Location`, damit der Tor Browser die Onion-Adresse anbietet.
- **www und IPv4/IPv6:** `www.<domain>` leitet per 308 auf die Domain um, wenn www im DNS auf den Server
  zeigt. Installation und Update prüfen A- **und** AAAA-Einträge je Name und zeigen alle Probleme am Ende
  gesammelt in einem deutlichen Hinweis – ohne abzubrechen.
- **Pergament:** „kleines“ und „großes“ Pergament heißen jetzt „kurzes“ und „langes“ Pergament (beide
  Sprachen; Länge und Preis unverändert).
- **Bilder:** zehn Eulenbilder ersetzt (Bartkauz-Abflug, Mähnenkauz-Heimkehr Tag und Nacht,
  Riesenfischuhu-, Schneeeulen- und Sumpfohreulen-Flugbilder, Schneeeule-Abflug).
- **Doku:** Hilfe und FAQ zum Tor-Netz, Erklärbär-Wissen, Datenschutzerklärung (Tor-Zugang), README,
  SPEC und PROMPT; Update-Nachricht an alle Konten.

### Hinweise für Betreiber

- **Neues Paket `tor`** (aus Debian). Das Update installiert es selbst, richtet die Instanz `tor@posteulen`
  ein und zeigt am Ende die Onion-Adresse. Hat PostEulen Tor installiert, wird `tor@default` maskiert.
  Es muss **kein Port** geöffnet werden; Tor braucht ausgehende Verbindungen ins Tor-Netz.
- **Neue systemd-Units:** `posteulen-tor.path`, `posteulen-tor-apply.service`, `posteulen-tor-failed.service`
  und die Ergänzung `/etc/systemd/system/tor@posteulen.service.d/posteulen.conf`.
- **Sicherungen:** zusätzlich `posteulen-onion-…tar.age` in `/var/backups/posteulen` (7 Tage). Wer Sicherungen
  extern abholt, bekommt sie mit `rsync` automatisch mit. Wiederherstellung auf einem neuen Server: vor der
  Installation nach `/etc/posteulen` entpacken (README, Abschnitt 5).
- **www:** Wer `www.<domain>` nutzen möchte, legt dafür A/AAAA-Einträge an; ohne Eintrag gibt es nur einen
  Hinweis. Wird www erst später eingetragen: `sudo /opt/posteulen/current/deploy/configure.sh`.
- Keine Datenbank-Migration. Datenschutzerklärung um den Tor-Zugang ergänzt – wer eigene Rechtstexte pflegt,
  bitte nachziehen.
- Neue Bilder in `images/` (werden beim Build umgerechnet).
- Ein Rückfall auf 0.8.x hält Tor nur an (Schlüssel bleiben); das nächste Update startet es wieder.
- Update wie immer mit `sudo posteulen-update`.

## v0.8.5 – Post aus der Leserschaft

Version mit vielen Anregungen der Nutzerinnen und Nutzer (SPEC Anhang Z, D-291 bis D-308).

- **Briefe schreiben:** Die Eulenwahl steht von Anfang an im Editor und bleibt beim Tippen; die
  Leiheulen des Tages stehen immer mit zur Wahl. Jede einsatzbereite Eule hat in der Eulenübersicht
  „Brief schreiben“ (Dialog mit bis zu 5 Kontakten oder einem Bot).
- **Rast:** vorgewählt 2 Stunden mit eigener Eule, 24 Stunden mit Leiheule; eine eigene Wahl bleibt beim
  Wechsel, bei einer Gast-Eule entfällt das Feld. Die Vorschau rechnet mit derselben Rast wie der Versand.
- **Gast-Eulen:** Die Antwort erklärt den tatsächlichen Weg (zuerst die übrigen Briefe), ohne Namen.
  Statt einer Systemnachricht zeigt die Chatliste ein Eulensymbol hinter dem Namen; der Push bleibt.
- **Menagerie:** Angebot je Konto und Tag (Sperre der Vortage je Konto); abgeschlossene Leihen werden bis
  zum Tageswechsel ausgeblendet und zählen weiter. Am Update-Tag gilt noch das gemeinsame Angebot.
- **Eulen:** leere Stange bei Rast; Infoblock am Seitenende; Neuladen alle 5 Minuten bei fliegenden Eulen;
  „21 Minuten“ statt „21 Min..“. Freilassen nur bei mehr als 20 eigenen Eulen (Server prüft).
- **Küken:** 5 Tage für Namen und Geschenk (Erinnerung einen Tag vorher); wartende Gelege werden verlängert.
- **Karte:** Flugspuren und „Zzz“ entfernt; „Deine Eulen unterwegs“ nennt die Rast mit Datum und Uhrzeit.
- **Briefwechsel:** Bilder von Bots fensterfüllend; Abstand unter dem Verlauf; Textfelder nur in der Höhe ziehbar.
- **Löschfrist:** Altersbereinigung nur noch montags 04:00 UTC (auch nach Wahl einer kürzeren Frist);
  Verbrennen wirkt sofort.
- **Kontrollzentrum:** Karte passt ins Fenster, Mausrad scrollt die Seite am Zoom-Ende, Legende und Formen je
  Zustand. Events werden 36 Monate nach dem Versand mit Zustellungen und ungenutzten Bildern gelöscht.
- **Sonstiges:** Startseite verlinkt „Quelltext“ statt der Versionsnummer; neues quadratisches Abflugbild der
  Maskeneule; README und Hilfe zur Datensparsamkeit (Pseudonym, VPN/Tor, Adminpanel ohne Einblick);
  Datenschutzerklärung zur wöchentlichen Löschung und zu Bot-Events; Update-Nachricht mit Dank an alle.

### Hinweise für Betreiber

- Migration `0020_v085.sql` (Tabelle `menagerie_user_offers`, Küken-Fristen offener Gelege auf 5 Tage, Entfernen
  des alten Tagesjobs `menagerie_offer`), läuft automatisch.
- Briefe nach Ablauf ihrer Frist werden nur noch montags um 04:00 UTC gelöscht – sie bleiben also bis zu knapp
  sieben Tage länger in der Datenbank (Datenschutzerklärung angepasst; wer eigene Rechtstexte pflegt, bitte
  nachziehen). Bot-Events älter als 36 Monate verschwinden beim ersten 04:00-Lauf nach dem Update.
- Neues Bild `images/Maskeneule-Abflug.png` (wird beim Build umgerechnet). Keine neuen Pakete.
- Update wie immer mit `sudo posteulen-update`.

## v0.8.4 – Ein Gast aus Übersee

Kleine Version (SPEC Anhang Y, D-288 bis D-290).

- Neue Eulenart **Virginiauhu**: nicht käuflich, nur als Bot-Eule, Bot-Geschenk oder per Gutschein.
- Das Ankunftsbild einer Eule erscheint beim Öffnen eines Chats nur noch einmal.
- README: Kinder brauchen kein eigenes Handy.

### Hinweise für Betreiber

- Keine Migration, keine neuen Pakete. Update wie immer mit `sudo posteulen-update`.

## v0.8.3 – Glatt gestrichenes Pergament

Pflegeversion (SPEC Anhang X, D-277 bis D-287).

- **Kontrollzentrum:** Bilder bis 5 MB, Bot-Namen bis 30 Zeichen. Die Karte ist jetzt die des Spiels
  (ziehen, Mausrad, zwei Finger, Tastatur, Knöpfe) und lädt alle 5 Minuten neu. Zu jedem Event steht die
  erste und letzte Ankunft bei einem Spieler (vorher geschätzt, danach echt).
- **Uhrzeiten:** Adminpanel und Kontrollzentrum zeigen alle Zeiten in der Zeitzone des Geräts (mit Hinweis).
- **Bot-Eulen:** rastende Bot-Eulen lassen sich kostenlos pflegen; ihre Motivation ist ausgeblendet und
  steigt höchstens bis 1,2 (höhere bleibt).
- **Briefe:** sehr lange Briefe stehen gerade und laufen nicht mehr aus dem Bild; kurze bleiben leicht schräg.
- **KI der Bots:** wer geschrieben hat, bekommt immer den angepassten Folgebrief; die KI kennt die letzten
  15 Briefe (ältere als Zusammenfassung). Der KI-Test im Kontrollzentrum arbeitet wie der echte Betrieb
  (Folgebrief, voriger Brief als Verlauf).
- Typfehler in einem Test aus 0.8.2 behoben.

### Hinweise für Betreiber

- Migration `0019_v083.sql` (Ankunftszeit je Bot-Zustellung, Pflege von Bot-Eulen), läuft automatisch.
- Keine neuen Pakete. Update wie immer mit `sudo posteulen-update`.

## v0.8.2 – Frisch geputztes Gefieder

Pflegeversion (SPEC Anhang W, D-263 bis D-276).

- **IPv4 und IPv6:** Installation und jedes Update gleichen die Firewall für IPv4 und IPv6 ab und prüfen
  jeden Hostnamen (`<domain>`, `admin.`, `bots.`) über jede eigene Adresse mit gültigem Zertifikat
  (Abgleich mit A/AAAA; fehlende Zertifikate per Caddy-Reload nachgeholt, sonst Warnung, kein Rückfall).
- **Briefwechsel:** eigene Briefe nach Sendezeit, empfangene nach Ankunft sortiert; beim Öffnen erscheinen
  die Ankunftsbilder aller neuen Eulen nacheinander; **keine Lesebestätigung** mehr (nur „zugestellt“).
- **Nicht lesbare Briefe:** Absender sieht „Die Eule hat den Brief unterwegs verloren.“, Empfänger „… so
  nass geworden …“; der Admin bekommt die konkrete technische Ursache im Fehlerprotokoll.
- **Rast:** Systemnachricht und Push, wenn eine fremde Eule beim Nutzer rastet (mit Ende der Rast);
  neuer Knopf „Weiterfliegen lassen“ schickt sie ohne Brief vorzeitig weiter.
- **Adminpanel:** zeitlich befristete Banner für alle Konten (Deutsch, optional Englisch, ausblendbar).
- **Einstellungen:** Regler „Links in Briefen anklickbar“ (Standard an).
- Kleinigkeiten: Kontaktnamen ohne Leerzeichen am Anfang/Ende; kein „Fliegt nicht zurück.“ bei Leiheulen;
  Hilfe und README nennen die eine gültige Sitzung je Konto als Sicherheitsmerkmal.

### Hinweise für Betreiber

- Migration `0018_v082.sql` (Spalte `users.links_clickable`, Tabelle `banners`), läuft automatisch.
- Die Firewall wird beim Update für IPv6 freigegeben (`IPV6=yes` in `/etc/default/ufw`, Regeln für
  22/80/443 tcp und 443/udp). Hat der Server eine IPv6-Adresse, sollten `<domain>`, `admin.<domain>` und
  `bots.<domain>` auch AAAA-Einträge haben – die Funktionsprüfung warnt sonst bzw. bei fremden Adressen.
- Keine neuen Pakete. Update wie immer mit `sudo posteulen-update`.

## v0.8.1 – Korrektur für das Update auf 0.8

Korrektur (SPEC Anhang V, D-261, D-262).

- **Fehler behoben:** PostEulen 0.8.0 startete nicht, wenn auf dem Server gerade eine eigene Eule zu
  Tante oder Onkel unterwegs war („Cannot read properties of undefined (reading 'replace')“ im Journal);
  das Update rollte dann automatisch auf 0.7.2 zurück. Solche Eulen kehren jetzt einfach um. Ein Fehler beim
  Abbau verhindert den Start nicht mehr (Eintrag im Fehlerprotokoll, neuer Versuch beim nächsten Start).
- Nach einem Rückfall auf eine Version ohne Kontrollzentrum erscheint keine irreführende DNS-Warnung zu
  `bots.<domain>` mehr.
- Test für die Lage auf dem Server ergänzt; der Brief-E2E-Test wartet auf die Sicherheitsnummer.

### Hinweise für Betreiber

- Wer beim Update auf 0.8.0 zurückgerollt wurde: einfach `sudo posteulen-update` – es spielt 0.8.1 ein.
  Alle Hinweise zu 0.8.0 (DNS-Eintrag `bots.<domain>`, Erstpasswort des Kontrollzentrums, Migration 0017)
  gelten weiter.
- Keine neue Migration, keine neuen Pakete.

## v0.8.0 – Das Bots-Kontrollzentrum

Große Version (SPEC Anhang U, S, T; Entscheidungen D-223 bis D-260).

- **Bots-Kontrollzentrum** unter `bots.<domain>`: eigener Zugang (Passwort, Cookie, Sitzungen, Abmeldung
  nach 12 Stunden), Übersicht mit Statistik (abgeschickt, zugestellt, gelesen, Antworten; insgesamt und
  30 Tage) und Weltkarte der Bot-Eulen unterwegs, je Bot geplante Events, Archiv und Einstellungen, Vorschau
  und KI-Test, Export und Import als ZIP (versioniertes JSON mit stabilen IDs, Bilder dabei). Deutsch und
  Englisch.
- **Zentrale Bots:** eine Identität, Persönlichkeit, Konfiguration und Eventplanung für alle; je Spieler
  eigener Briefwechsel, eigenes Gedächtnis, eigene Zustellung. Zustände Entwurf, aktiv, pausiert; Löschen
  atomar mit Namensbestätigung und Systemnachricht an Spieler mit Kontakt.
- **Events:** Umzug, Brief an alle (Erstkontakt- und Folgefassung, Deutsch und Englisch, bis zu zwei
  Bilder), Gold- oder Eulengeschenk, Kontext für die KI; einmalig, kein Brief doppelt (eindeutig je Event
  und Spieler), Archiv mit Zahlen.
- **Antworten:** Die KI passt den nächsten geplanten Brief an (der geplante Inhalt bleibt verbindlich);
  spontane Antwort nur, wenn vier Wochen nichts geplant ist; ohne KI geht der geplante Brief unverändert.
  Spielerbriefe gelten erst als beantwortet, wenn die Antwort losgeflogen ist.
- **Eulen der Bots** fliegen wie alle Eulen (Schlaf, Wasser, Rast, Antwort mitgeben, Rückflug, Umzug), je
  Spieler eine eigene Instanz; Motivation 0,5–20, Rast 0–168 Stunden; der nächste Brief wartet auf die
  eigene Bot-Eule. Bots wohnen weltweit auf Land (neue grobe Weltmaske 0,1°).
- **Bilder:** JPEG, PNG, WebP bis 2 MB, auf dem Server zu WebP ohne Metadaten umgewandelt, einmal
  gespeichert und nur verlinkt.
- **Tante und Onkel** sind restlos entfernt (Programm, Datenbank, Aufträge, Texte, Dokumentation); ihr
  geschenktes Gold bleibt. Der Abbau läuft bei jedem Start, also auch nach einem Rückfall erneut.
- **Spieler:** Bots erscheinen erst mit ihrem ersten Brief (der Erklärbär ausgenommen); ein Brief pro
  Kalendertag an jeden Bot; „Alle Bots entfernen“ hält auch künftige Bots fern; Bilder unter Bot-Briefen;
  rastende Bot-Eulen als Gast (Antwort mitgeben, keine Pflege).
- **KI:** eigenes Tageslimit für den Erklärbär (200) und eines für alle anderen Bots (500); der Erklärbär
  antwortet weiter mit höchstens 500 Zeichen, die anderen Bots ohne feste Grenze.
- **Adminpanel** auf Englisch umschaltbar.
- Tests: `backend/test/v080.test.ts`, `shared/test/worldmask.test.ts`, `e2e/v080.spec.ts`, VM-Test mit
  Kontrollzentrum. SPEC, PROMPT, README, Hilfe, Erklärbär-Wissen und Datenschutzerklärung de/en angepasst.

### Hinweise für Betreiber

- **Neuer DNS-Eintrag:** `bots.<domain>` (A/AAAA) auf den Server. Ohne ihn läuft alles andere; das Update
  warnt nur, dass `bots.<domain>` (noch) nicht antwortet.
- **Erstpasswort des Kontrollzentrums** wird beim Update einmalig angezeigt – notieren! Spätere Updates
  ändern es nicht; neu erzeugen mit `sudo posteulen-cli bots-reset`.
- **Datenbank-Migration `0017_v080.sql`** (Schema 17): neue Tabellen der Bots, Neuaufbau von `flights`
  und `ai_usage`, neue Spalten. Läuft beim Update automatisch. Beim ersten Start werden Tante und Onkel aus
  allen Konten entfernt.
- **Neue Abhängigkeit zur Laufzeit:** `sharp` (war schon für den Build da).
- **Sicherungen:** täglich zusätzlich `posteulen-bots-*.zip` in `/var/backups/posteulen/` (unverschlüsselt,
  0600, 7 Tage). Wer die Sicherungen abholt, bekommt sie mit.
- Neues Kontingent für die KI der Bots im Adminpanel (Standard 500 Aufrufe am Tag).
- Datenschutzerklärung: neuer Absatz zu den Bots des Kontrollzentrums – wer eigene Rechtstexte pflegt,
  sollte ihn übernehmen.
- Update wie gewohnt: `sudo posteulen-update`. Danach bekommt jedes Konto die Update-Nachricht zu 0.8.0.

## v0.7.2 – Heimkehr ans Fensterbrett

Pflegeversion (SPEC Anhang R, Entscheidungen D-216 bis D-222).

- **Fehler behoben – unsichtbare Post:** Wer „Alle Briefe verbrennen“ wählte (oder einen Bot entfernte),
  während noch ein Brief zu ihm unterwegs war, bekam diesen Brief unsichtbar zugestellt – „Neue Post!“
  ohne sichtbaren Brief, vor allem bei Bots. Unterwegs befindliche Briefe verbrennen jetzt nicht mehr mit;
  die Ungelesen-Zähler werden beim Update neu berechnet.
- **Fehler behoben – Bots kehrten zurück:** Konten, die alle Bots entfernt hatten, bekamen beim Neustart
  des Servers wieder alle drei. Entfernte Bots bleiben jetzt weg (`users.bots_created`).
- **Bots** stehen nicht mehr im Adressbuch, nur im Briefwechsel und auf der Karte. Entfernen: einzeln im
  Chat („[Name] entfernen“) oder alle auf einmal in den Einstellungen („Alle Bots entfernen“, inkl.
  Erklärbär, unwiderruflich).
- **Heimkehr:** keine Systemnachricht mehr, stattdessen jedes Mal das Heimkehr-Bild (Tag/Nacht) als
  Einblendung – sofort bei offener App, sonst beim nächsten Öffnen oder Einloggen; mehrere Heimkehrer
  nacheinander. Alte Heimkehr-Nachrichten werden ausgeblendet.
- **Restzeiten** unter einer Stunde in Minuten („zurück in 40 Min.“, offene Kontaktanfragen).
- **Geschlecht der Eulen** geprüft: gleich verteilt (49,99 % weiblich bei 200 000 Würfen); neuer Test.
- Tests: `backend/test/v072.test.ts`, Ergänzungen in `bots.test.ts`, `owls.test.ts`, `v03.test.ts`,
  `v07.test.ts`, `e2e/bots.spec.ts`, `e2e/v061.spec.ts`.
- SPEC (Stand 0.7.2, Anhang R), PROMPT, README, Hilfe und Erklärbär de/en angepasst.

### Hinweise für Betreiber

- **Datenbank-Migration `0016_v072.sql`** (Schema 16): Spalte `users.bots_created`, Tabelle
  `homecomings`, Neuberechnung der Ungelesen-Zähler. Läuft beim Update automatisch.
- Keine neuen Bilder, keine neuen npm-Pakete, keine Änderungen an den Rechtstexten.
- Update wie gewohnt: `sudo posteulen-update`.
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.7.2.

## v0.7.1 – Feinschliff

Pflegeversion nach 0.7.0 (SPEC Anhang Q, Entscheidungen D-207 bis D-215).

- **Uhrzeiten** stehen überall in der Ortszeit des fiktiven Wohnorts (z. B. „Rastet bei … bis …“ zeigte
  auf manchen Geräten UTC).
- **Antwort mit der Gast-Eule:** „Antwort … mitgeben“ öffnet den Chat mit genau dieser Eule – ohne
  andere Eulen und ohne Rast-Auswahl.
- **Kaufen** nur nach Rückfrage.
- **Nachricht an den Admin:** ganz unten in den Einstellungen, 300 Zeichen, eine pro UTC-Tag, nicht
  verschlüsselt, ohne Absender, nach 90 Tagen gelöscht; im Adminpanel als letzter Punkt
  („Nachrichten der Nutzer“). Hilfe, FAQ, Erklärbär und Datenschutzerklärung weisen darauf hin.
- **Karte:** „Ansicht zurücksetzen“ springt zur Ansicht beim Öffnen zurück (statt zur ganzen Welt).
- **Wohnort:** Hinweis „Überlege sorgfältig, ob du deine echte Adresse wählen möchtest.“
- **Abstände:** nach „Gutschein einlösen“ (Einstellungen) und „Gutscheine“ (Adminpanel).
- **Texte:** FAQ zum Zurückholen von Briefen nennt „Alle Briefe verbrennen“.
- **Tests:** schlanker Ablauf – gezielt während der Entwicklung, `npm test` einmal am Ende; E2E in zwei
  Profilen (Chromium-Desktop, WebKit-Handy) statt vier; Layout in vier statt acht Breiten;
  Screenshot-Rundgang nur auf Anfrage (`POSTEULEN_SCREENSHOTS=1`). Neue Tests für die Änderungen
  (`backend/test/v071.test.ts`, Ergänzungen in `admin.test.ts` und `e2e/v07.spec.ts`).
- SPEC (Stand 0.7.1, Anhang Q), PROMPT (Testablauf), README, Hilfe, Erklärbär und Datenschutzerklärung
  de/en angepasst.

### Hinweise für Betreiber

- **Datenbank-Migration `0015_v071.sql`** (Schema 15): Tabelle `feedback` und Spalte
  `users.feedback_sent_on`. Läuft beim Update automatisch.
- Die Datenschutzerklärung nennt jetzt die Nachrichten an den Admin – wer eigene Rechtstexte pflegt,
  sollte das übernehmen.
- Keine neuen Bilder, keine neuen npm-Pakete.
- Update wie gewohnt: `sudo posteulen-update`.
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.7.1.

## v0.7.0 – Eulen, die zum Plausch bleiben

Funktionsversion (SPEC Anhang P, Entscheidungen D-184 bis D-206).

- **Rast beim Empfänger:** Beim Schreiben wählt man, wie lange die Eule bei jedem Empfänger bleibt
  (gar nicht, 1, 2, 24 oder 48 Stunden; vorgewählt 1 Stunde). Der Empfänger sieht sie als Gast in seiner
  Eulenübersicht („Nur zur Rast hier!“), darf sie pflegen und ihr eine Antwort an den Absender mitgeben –
  dann fliegt sie sofort los. Mehrere Empfänger können je eine Antwort mitgeben; die Eule bringt alle
  heim (Heimkehr-Nachricht und Push nennen die Briefe). Leiheulen mit Antwort fliegen noch zum Absender.
- **Motivation je Etappe:** Die Motivation zählt nur für die nächste Strecke und wird bei jedem Abflug von
  einem Empfänger neu angewendet. Anzeige jetzt in Prozent (80–120 %).
- **Weltkarte:** Die Karte zeigt die ganze Welt (Equal Earth), außerhalb Westeuropas mit Ländergrenzen und
  Hauptstädten. Wohnorte gibt es weiterhin nur im Westeuropa-Ausschnitt (Registrierung und Umzug bleiben
  darin). Der automatische Zoom berücksichtigt keine Bots mehr.
- **Begrüßung:** Die Übersicht begrüßt nach der Tageszeit am fiktiven Wohnort (Zeitzone des Landes).
- **Gutscheine:** Das Adminpanel erzeugt Gutscheine für Gold oder eine Eule (einmal einlösbar, 90 Tage);
  Nutzer lösen sie in den Einstellungen ein.
- **Adminpanel:** Die Anmeldung verfällt nach 10 Minuten ohne Aktivität (vorher 8 Stunden).
- **Gold:** Das tägliche Gold kommt um 03:00 UTC (vorher 15:00); der Goldstand oben rechts aktualisiert
  sich sofort.
- **Briefe:** Gesendete Briefe nennen die überbringende Eule; „Chat löschen“ heißt „Alle Briefe
  verbrennen“ (mit Rückfrage und Kaminbild); Chats öffnen beim ältesten ungelesenen Brief; nach dem
  Löschen alter Briefe wegen der Löschfrist kommt eine Systemnachricht mit Anzahl und Chats.
- **Bilder:** Brüten-Bilder für alle 17 Eulenarten; Bild „Verbrennen“. Das Heimkehr-Bild erscheint jetzt
  zuverlässig als Einblendung (vorher nur im Systemchat, nicht bei „Neuigkeiten“ oder offener App).
- **Kleinigkeiten:** „Schläft auf dem Weg zu …“/„Schläft auf dem Heimweg“ statt „Fliegt gerade …“, solange
  die Eule schläft; Geschlecht schon beim Benennen; Leiheulen-Arten und -Namen wiederholen sich an zwei
  Folgetagen nicht; aktueller Nutzername in den Einstellungen; Startseite mit gleich großer Anmelde-Box
  und Gruppenbild; alle Fußzeilen-Links in einer Farbe.
- **Betrieb:** Keine Meldung „Fontconfig error“ mehr beim Build (minimale fontconfig-Konfiguration).
- **README:** Hinweis für Paranoide, dass man PostEulen mit `PROMPT.md`, `SPEC.md` und `images/` selbst
  neu bauen kann.
- **Tests:** neue Unit-Tests (`backend/test/v07.test.ts`, `shared/test/timezone.test.ts`, Ergänzungen in
  Flug-, Karten-, Zufalls- und Admin-Tests) und E2E-Tests (`e2e/v07.spec.ts`, Gutschein im Adminpanel).
- **VM-Test:** Die installierte Vorversion (seit 0.6.1 mit Signaturprüfung) vertraut für das Update auf
  die Test-Tags dem Testschlüssel.
- SPEC (Stand 0.7.0, Anhang P), PROMPT, README, Hilfe und Erklärbär de/en angepasst.

### Hinweise für Betreiber

- **Datenbank-Migration `0014_v07.sql`** (Schema 14): neue Tabelle `vouchers`. Läuft beim Update
  automatisch.
- **Neue Bilder** im Ordner `images/` (kommen mit dem Release): `<Art>-Brueten.png` für 17 Arten und
  `Verbrennen.png` (zusammen 307 Bilddateien).
- **Tägliches Gold um 03:00 UTC:** Der beim Update schon geplante Lauf um 15:00 wird auf 03:00 desselben
  Tages verlegt; ist das schon vorbei, wird sofort gezahlt. Niemand bekommt einen Tag doppelt oder gar
  nicht.
- Flüge, die beim Update unterwegs sind, behalten bis zur Landung die alte Motivationsregel (ganze
  Reise).
- Admin-Sitzungen laufen jetzt nach 10 Minuten ohne Aktivität ab.
- Neuer Server-Schlüssel `voucher` wird aus dem vorhandenen Geheimnis abgeleitet – die Geheimnis-Datei
  bleibt unverändert.
- Keine neuen npm-Pakete.
- Update wie gewohnt: `sudo posteulen-update` (prüft die Tag-Signatur).
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.7.0 (ohne Erwähnung der Gutscheine).

## v0.6.1 – Neue Schlösser

Wartungsversion ohne neue Funktionen: Sicherheitsprüfung mit Schwerpunkt auf Kryptografie, Schutz
der Nutzer und Briefinhalte sowie Schutz des Servers vor Angriffen und Missbrauch. Jede gefundene
Lücke ist geschlossen und hat einen eigenen Test (SPEC Anhang O).

- **Passwort-Raten:** Mehrere gleichzeitige Anmeldeversuche mit derselben Captcha-Lösung kamen alle
  durch, und die Wartezeit wurde erst danach gezählt. Jetzt gilt eine Lösung genau einmal, und die
  Wartezeit wird nach der Captcha-Prüfung erneut geprüft.
- **Zählertabellen:** Liefen die Fehlversuchs- und Rate-Limit-Tabellen im Arbeitsspeicher voll (z. B.
  mit vielen IPv6-Präfixen), wurden sie komplett geleert – samt den Zählern eines angegriffenen Kontos.
  Jetzt wird gezielt Platz gemacht. Der geheime Captcha-Zähler kommt aus dem sicheren Zufall statt aus
  `Math.random`.
- **Geteilte Adressen:** Erfolgreiche Anmeldungen zählten beim IP-Zähler als Fehlversuch (nach etwa
  zehn Anmeldungen pro Tag bekam eine geteilte Adresse ein Captcha). Ein Erfolg nimmt jetzt seinen
  eigenen Fehlversuch zurück.
- **Serverfehler von außen:** Formal gültige, aber kryptografisch kaputte OPAQUE-Nachrichten und nicht
  dekodierbare Base64-Längen führten zu einem 500-Fehler mit Eintrag im Fehlerprotokoll – auslösbar ohne
  Konto. Jetzt `400` ohne Eintrag.
- **Konten:** Registrierung und Passwortwechsel speichern nur Datensätze, mit denen eine Anmeldung möglich
  ist, und nur gültige öffentliche Schlüssel. Ein abgelehnter Datensatz verbraucht das Wechsel-Token nicht.
- **Sitzungen:** Ein Passwortwechsel beendet auch die Live-Verbindungen der alten Sitzungen. Abgelaufene
  Sitzungen werden täglich gelöscht statt erst beim nächsten Login.
- **Browser:** Nach dem Abmelden blieb der entschlüsselte Kontakt-Tresor im Arbeitsspeicher; meldete
  sich danach ein anderes Konto im selben Tab an, nutzte es ihn weiter (z. B. „Sicherheitsnummer
  verglichen“ des vorigen Kontos). Jetzt werden Tresor und Listen geleert und verspätete Antworten
  verworfen.
- **Schlüsselbindung:** Der Browser vergleicht die Schlüssel eines Kontakts jetzt auch beim Öffnen des
  Briefwechsels (SPEC 5.7) und prüft bei jedem Brief zusätzlich den signierten Sendezeitpunkt und dass
  der Brief zu diesem Briefwechsel gehört.
- **Verkleidete Links:** Links mit Nicht-ASCII-Zeichen oder Zugangsdaten im Host erscheinen in Punycode
  mit dem Hinweis „Ungewöhnliche Zeichen in der Adresse“.
- **SSRF:** Sperrliste für Push-Endpunkte um IPv4-kompatible und -übersetzte IPv6-Adressen, `3fff::/20`
  und `5f00::/16` ergänzt.
- **Missbrauch:** Push-Abo und Test-Push höchstens 10-mal pro Stunde und Konto. Gleiche Meldungen im
  Fehlerprotokoll werden innerhalb einer Stunde zusammengefasst (Zähler und letztes Auftreten im
  Adminpanel).
- **Signaturen:** `install.sh` und `posteulen-update` prüfen die Tag-Signatur jetzt immer (auch den im
  Tag eingetragenen Namen); abschalten nur mit `--no-verify-tags`. `install.sh` zeigt den Fingerabdruck
  des Signaturschlüssels. Der VM-Test signiert seine Test-Tags mit einem eigenen Schlüssel und prüft,
  dass unsignierte und umbenannte Tags abgelehnt werden.
- **Lokale Vorschau:** strengere Pfadprüfung im Vorschau-Server.
- **Tests:** neue Unit-Tests (`backend/test/v061.test.ts`, `shared/test/links.test.ts`) und E2E-Tests
  (`e2e/v061.spec.ts`); Zeitlimit je Unit-Test 20 s.
- SPEC (Stand 0.6.1, Anhang O, Entscheidungen D-169 bis D-183), PROMPT, README, Hilfe und Erklärbär
  de/en angepasst.

### Hinweise für Betreiber

- **Datenbank-Migration `0013_v061.sql`** (Schema 13): zwei neue Spalten im Fehlerprotokoll (`count`,
  `last_at`). Läuft beim Update automatisch.
- **Dieses Update einmal mit Signaturprüfung von Hand starten** – der Update-Befehl von 0.6.0 prüft
  nur auf Wunsch: `sudo posteulen-update --verify-tags`. Ab 0.6.1 ist die Prüfung Standard; eigene,
  unsignierte Stände brauchen künftig `--no-verify-tags`.
- `install.sh` installiert zusätzlich `openssh-client` (für `ssh-keygen`, das die Signatur prüft; auf
  Debian-Servern meist schon vorhanden).
- Keine neuen Bilder, keine neuen npm-Pakete.
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.6.1.

## v0.6.0 – Großer Hausputz

Wartungsversion ohne neue Funktionen: Die App wurde gründlich gegen die Spezifikation geprüft, alle
Texte (de/en) korrekturgelesen, Spielmechanik und Layout getestet und das Repository aufgeräumt.

- **Schmale Handys:** Bei 320–390 px schoben ein dreistelliger Goldstand und „Neue Post!“ Goldanzeige
  und Fähnchen aus dem Fenster. „Neue Post!“ steht dort jetzt in einer eigenen Zeile.
- **Layout:** Lange Überschriften (z. B. „Benachrichtigungen“) brechen bei 320 px um, die Beschriftungen
  der unteren Leiste passen. Neuer Test prüft alle Seiten in acht Breiten (320–1920 px), Deutsch und
  Englisch, in Chromium, Firefox und WebKit.
- **Namen:** Die englischen Bot-Namen sind reserviert („Explainer Bear“,
  „System messages“, „Unknown“ und die Namen der damaligen Verwandten-Bots), damit sich niemand als Bot ausgeben kann.
- **Texte:** Wohnort mit N/S und O/W statt Minuszeichen; Karte nennt richtig „alle 5 Minuten“;
  Fehlermeldung nennt vier Leiheulen; „Das Konto von … wurde gelöscht“ (passt auch zur automatischen
  Löschung); Hilfe ohne die veraltete 10-Stunden-Schlafpause, mit „nicht lesbar“ und den Zeitpunkten der
  Bot-Briefe; Datenschutz nennt den lokal gespeicherten ausgeblendeten Benachrichtigungs-Hinweis; viele
  kleine Korrekturen in beiden Sprachen.
- **Karte:** Schlug das Laden der Land/Wasser-Maske einmal fehl (offline oder beim Seitenwechsel),
  merkte sich die App den Fehler bis zum Neuladen; jetzt lädt sie beim nächsten Tippen neu.
- **Technik:** Grenzen für die Request-Größe als Konstanten (Briefversand 512 KiB, Briefe an Bots
  128 KiB).
- **Repository:** Stufen-Screenshots, `PROGRESS.md`, `SECURITY-REVIEW.md`, die Messseite `/messung`
  sowie `ARCHITECTURE.md` und `DECISIONS.md` entfernt; ihr wesentlicher Inhalt steht jetzt in der SPEC
  (Anhang L: technische Umsetzung, Anhang N: Entscheidungsprotokoll). `PROMPT.md` ist der Bauauftrag
  für den aktuellen Stand und beschreibt den Ablauf für Folgeversionen. `DEPENDENCIES.md` auf den
  tatsächlichen Stand gebracht.
- SPEC (Stand 0.6.0, Anhang M), README, Hilfe de/en angepasst.

### Hinweise für Betreiber

- **Keine Datenbank-Migration**, keine neuen Bilder, keine neuen Pakete.
- Konten, deren Name wie ein Bot in der englischen Ansicht lautet, bleiben unverändert;
  neu vergeben werden solche Namen nicht mehr.
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.6.
- Update: `sudo posteulen-update`.

## v0.5.1 – Schlafende Eulen

- **Schlafbilder:** Macht eine Eule unterwegs eine Schlafpause, zeigt die Eulenübersicht sie schlafend
  – bei Tag oder bei Nacht, je nach ihrer Position.
- **Nickerchen zu Hause:** Ist es am Wohnort hell, döst eine gesunde Eule bei jedem Öffnen der
  Eulenübersicht mit 50 % Wahrscheinlichkeit; nachts und in den 10 Minuten nach einer Pflege nie.
- **Preise:** Sumpfohreule 7 Gold (vorher 16), Bartkauz 12 Gold (vorher 19).
- Hilfe, Erklärbär, README und SPEC (Anhang K) de/en angepasst.

### Hinweise für Betreiber

- **Datenbank-Migration 0012** (läuft beim Update automatisch): neue Spalte `owls.cared_at`.
- 54 neue Bilder in `images/` (drei Schlafbilder je Art, zusammen 289).
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.5.1.
- Update: `sudo posteulen-update`.

## v0.5.0 – Motivation und ein Phönix

- **Motivation:** Jede Eule hat neben der Energie einen Motivationsbalken (0,8–1,2). Er sinkt jede
  Nacht um 0,1 und steigt durch Pflege. Beim Abflug gilt er für die ganze Reise: Energie,
  Geschwindigkeit und Erholung unterwegs ändern sich entsprechend (1,2 = +20 %). Die
  Eulenübersicht zeigt Geschwindigkeit (km/h) und Erholung (%/h) mit ±x %.
- **Mehr Pflege:** Wasser geben (kostenlos, einmal am Tag) und Lieblingsleckerli der Art (0,2 Gold,
  einmal am Tag, +20 % Energie), neben Streicheln und Eulenkeks; neue Bilder dazu. Gegen
  Krankheit zählt ein Tag mit zwei verschiedenen Pflege-Aktionen.
- **Schlaf unterwegs:** Eine leere Eule schläft nur so lange, wie sie bis zum nächsten Ziel braucht,
  und erholt sich dabei wie zu Hause (statt immer 10 Stunden).
- **Phönix:** neue Art für 100 Gold (2 000 Energie, 100 km/h, 20 %/h); nie Leiheule, keine Eier,
  kein Verleih an die Menagerie.
- **4 Leiheulen** am Tag, alle leihbar.
- **Menagerie:** neue Beschreibungen, Werte in km/h und %/h.
- **Nicht lesbare Briefe:** Der Absender sieht „nicht lesbar“ statt „gelesen“, wenn der Empfänger
  einen Brief nicht prüfen konnte.
- **Update-Hinweis** bleibt nach dem Neuladen nicht mehr hängen (installierte App auf Android).
- Hilfe, Erklärbär, README (de/en) und SPEC (Abschnitt 9.3a, Anhang J) auf Stand v0.5.

### Hinweise für Betreiber

- **Datenbank-Migration 0011** (läuft beim Update automatisch): neue Spalten `owls.motivation`
  (alle vorhandenen Eulen starten mit 1,0), `owls.watered_on`, `owls.snacked_on`,
  `letters.unreadable`.
- Neuer täglicher Job um 00:00 UTC (Motivation −0,1).
- Neue Bilder in `images/` (Trinken und Leckerli je Art, 12 Phönix-Bilder, zusammen 235); der
  Build dauert beim ersten Mal etwas länger.
- Eulen, die beim Update unterwegs sind, schlafen nach ihrem alten Plan; neue Flüge nutzen die
  neue Schlafregel.
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.5.
- Update: `sudo posteulen-update`.

## v0.4.0 – PostEulen spricht Englisch

- **Englische Ansicht:** Oben rechts auf jeder Seite ein kleines britisches Fähnchen; ein Tipp stellt
  die ganze App auf Englisch um, das deutsche Fähnchen wieder zurück. Deutsch bleibt Standard. Vor
  der Anmeldung merkt sich das Gerät die Wahl; ein Konto, das in der englischen Ansicht erstellt
  wird, ist englisch, und nach der Anmeldung gilt immer die Sprache des Kontos. Neue Einstellung
  „Sprache“. Übersetzt sind Oberfläche, Hilfe, Datenschutz, Impressum, Systemnachrichten,
  Benachrichtigungen, Karte (Länder und Städte), Eulenarten und ihre Beschreibungen; Erklärbär
  („Explainer Bear“) und die anderen Bots schreiben und antworten in der Kontosprache, Leiheulen und
  Küken bekommen englische Namen.
- **Mehr Gold:** In den ersten 30 Tagen nach der Kontoerstellung gibt es täglich 3,0 Gold, danach
  2,0 Gold (bisher 1,0).
- **Leiheulen** fliegen jetzt auch zu bis zu 5 Empfängern nacheinander (Leihpreis weiter 0,1 Gold).
- **Chats** öffnen sich beim neuesten Brief statt beim ältesten.
- **Übersicht am Desktop:** Gruppenbild und Kacheln gleich hoch, je halbe Breite.
- **Karte** immer quadratisch, passt ins Fenster, kein Blick mehr über den Kartenrand.
- Link „Spenden“ (ko-fi.com/posteulen) unten auf der Startseite.
- README auch auf Englisch (`README.en.md`); SPEC auf Stand v0.4 (Abschnitt 8.12, Anhang I).

### Hinweise für Betreiber

- **Datenbank-Migration 0010** (läuft beim Update automatisch): neue Spalte `users.language`
  (Standard Deutsch). Bestehende Konten bleiben deutsch, bis ihre Nutzer umstellen.
- Das tägliche Gold ändert sich ab dem ersten Lauf nach dem Update (15:00 UTC): Konten, die jünger
  als 30 Tage sind, bekommen 3,0, alle anderen 2,0 Gold.
- Benachrichtigungen enthalten jetzt zusätzlich die Sprache des Kontos (`lang`), weiterhin ohne
  Namen oder Inhalte.
- Wer eigene Rechtstexte pflegt: Die englischen Fassungen liegen in `shared/src/texts/legal-en.ts`.
- Nach dem Update bekommt jedes Konto die Update-Nachricht zu 0.4.
- Update: `sudo posteulen-update`.

## v0.3.2 – Pergament und kurze Wege

- **Leihen pro Tag:** Jede angebotene Leiheule kann einmal am Tag geliehen werden – sobald um
  Mitternacht (UTC) neue angeboten werden, sind alle sofort leihbar, auch wenn noch Leiheulen vom
  Vortag warten.
- 31 neue Namen für Leiheulen und Küken.
- **Kürzeste Route:** Mehrere Empfänger werden so vorsortiert, dass die Eule den kürzesten Weg
  fliegt; die Reihenfolge bleibt änderbar.
- **Briefe auf Pergament:** helles Pergament für Briefe an dich, dunkleres für deine eigenen;
  das Siegel entfällt.
- Gruppenbild der Eulen auf der Übersicht neben den Kacheln (am Desktop).
- README und Hilfe: PostEulen als erster Messenger für Kinder.
- SPEC auf Stand v0.3.2 (Anhang H).

### Hinweise für Betreiber

- **Datenbank-Migration 0009** (läuft beim Update automatisch): neue Tabelle `loan_days`.
- Nach dem Update bekommt jedes Konto die kurze Update-Nachricht zu 0.3.2.
- Update: `sudo posteulen-update`.

## v0.3.1 – Gruppenbild neben dem Login

- Auf der Startseite steht das Gruppenbild der Eulen jetzt neben der Anmeldung, an der Stelle des
  Waldkauzes, statt weit unten.

### Hinweise für Betreiber

- Keine Migration. Update von v0.3.0: `sudo posteulen-update`.

## v0.3.0 – Briefbögen, Weltkarte und Eulen im Flug

- **Längere Briefe:** Ein kostenloser Brief fasst jetzt 800 Zeichen, ein großes Pergament
  15 000. Große Briefe von früher bleiben lesbar.
- **Briefbögen mit Wachssiegel:** geripptes Büttenpapier mit ausgefranstem Rand, rotes Siegel,
  Briefe an dich in deutscher Schulschrift (Blauschwarz), deine eigenen in Federschrift (Sepia).
- **Neuer Seitenhintergrund:** eine verblasste Weltkarte wie mit Tinte als Aquarell auf grobem
  Papier gemalt. Alle Texte stehen in Boxen.
- **Eulen im Flug:** Die Eulenübersicht zeigt fliegende Eulen bei Tag oder unter Sternen, je nach
  Ort; eine an die Menagerie verliehene Eule zeigt ihre leere Stange. Leiheulen und eigene Eulen
  stehen unter getrennten Überschriften.
- **Flugspur auf der Karte:** dünne dunkelbraune Linie für den bisherigen Weg, „Zzz“ an
  Übernachtungsorten, die kommende Route bleibt geheim. Aktualisierung alle 5 Minuten.
- **Heimkehr:** Kommt eine Eule heim, gibt es eine Systemnachricht mit Bild (Fensterbrett bei Tag
  oder Kerzenschein) und eine Benachrichtigung.
- **Menagerie:** Leiheulen oben, Kaufeulen nach Preis sortiert und mit Beschreibung; lange Namen
  passen jetzt in ihre Karte.
- **Freilassen** nur noch mit eingetipptem Namen und zweiter Bestätigung.
- **Gelesen ist gelesen:** Ungelesen-Zähler und „Neue Post!“ gehen sofort zurück, ohne Neuladen.
- **Hinweis auf Benachrichtigungen** lässt sich bis zur nächsten Anmeldung ausblenden.
- **Bots:** Bots erscheinen erst mit ihrem ersten Brief; der
  Erklärbär erscheint auf der Karte, sobald man ihm schreibt, und erklärt in einem neuen Brief,
  wie PostEulen ohne App-Store aufs Handy kommt. Der Hinweis zur Antwortzeit im Bot-Chat entfällt.
- **Spendenbitte:** alle fünf Wochen eine freundliche, freiwillige Bitte (ko-fi.com/posteulen),
  drei Texte reihum.
- **Update-Nachricht:** Nach jedem Update erzählt eine Systemnachricht, was neu ist.
- Willkommensseite, Hilfe und Benachrichtigungs-Hinweise für technische Laien neu geschrieben;
  Gruppenbild auf der Startseite und im README.
- SPEC auf den Stand v0.3 gebracht (Anhang G).

### Hinweise für Betreiber

- **Datenbank-Migration 0008** (läuft beim Update automatisch): neue Spalte für die Spendenbitten.
- **Nach dem ersten Start** bekommt jedes bestehende Konto einmal die Update-Nachricht zu v0.3
  (ohne Push). Spendenbitten starten für bestehende Konten zum nächsten 5-Wochen-Termin ab dem
  Registrierungstag.
- Neue Bilder in `images/` (vier je Art, leere Stange, Gruppenbild); der Build dauert dadurch
  etwas länger. Neuer Seitenhintergrund `web/assets/world-map.webp`.
- Schriften: Dancing Script und Playwrite DE Grund statt Kalam und Caveat (OFL).
- Briefversand nimmt jetzt bis 512 KiB an (große Briefe an bis zu 5 Empfänger).
- Update von v0.2.0: `sudo posteulen-update`.

## v0.2.0 – Briefe wie Briefe

- **Leiheule direkt beim Briefschreiben:** Ist keine eigene Eule da, bietet die Eulenwahl die
  Leiheulen des Tages an. Geliehen und bezahlt wird erst beim Abschicken – kein Umweg über die
  Menagerie, kein Neutippen. Gilt auch für Goldsendungen und Briefe an Bots.
- Die drei Leiheulen eines Tages haben immer verschiedene Namen.
- **Alte Briefe werden gelöscht:** Alle Briefe und Systemnachrichten verschwinden spätestens ein
  Jahr nach der Zustellung unwiderruflich. In den Einstellungen lässt sich die eigene Frist auf
  30, 90 oder 180 Tage verkürzen.
- **Briefe sehen aus wie Briefe:** Schriftrollen statt Sprechblasen, eigene Briefe und die des
  Gegenübers in zwei Handschriften. Links und Namen bleiben in Druckschrift; wer mag, stellt
  ganz auf Druckschrift um.
- **„Neue Post!“** hüpft in der Statusleiste, sobald ungelesene Post da ist.
- **Karte:** größere Schrift und Symbole (vor allem auf dem Handy), Städte zur Orientierung
  (über 1 Mio. Einwohner, beim Hineinzoomen über 200 000), England, Schottland, Wales und
  Nordirland getrennt, und beim Öffnen zoomt die Karte auf alle bekannten Orte und Eulen.
- **Umzüge:** bis zu 3-mal pro Kalendermonat statt alle 21 Tage.
- **Krankheit:** Für den Pflegebonus zählen nur Tage, an denen die Eule mindestens eine Stunde
  zu Hause war – Reisetage kosten den Bonus nicht mehr.
- Einheitlich „Menagerie“ statt „Papeterie“.
- Versionsnummer auf der Startseite (Link zum Quelltext) und auf der Übersicht.
- Datenschutzerklärung ohne Entwurfshinweis und ohne die Kapitel „Verantwortlich“ und
  „Deine Rechte“.
- `README.md` mit einem Teil für Neugierige und einem für Selbst-Hoster ersetzt `readme.txt`;
  Hilfe und Erklärbär betonen, dass hinter dem Spiel ernsthafte Kryptografie steckt.
- SPEC auf den Stand v0.2 gebracht (alle Entscheidungen eingearbeitet).

### Hinweise für Betreiber

- **Datenbank-Migration 0007** (läuft beim Update automatisch): neue Spalten für Umzüge,
  Löschfrist und Druckschrift, neue Tabellen für den Pflegeverlauf, Umbenennung „papeterie“ →
  „menagerie“ (die Eulentabelle wird dabei neu aufgebaut).
- **Beim ersten Aufräumlauf um 04:00 UTC nach dem Update** werden Briefe und Systemnachrichten
  gelöscht, die älter als ein Jahr sind.
- Neue Abhängigkeiten: Schriften Kalam und Caveat (OFL). Die Kartendaten enthalten jetzt Städte.
- Update von v0.1.0: `sudo posteulen-update`.
- Datenschutzerklärung und Impressum sind Standardtexte; wer eine eigene Instanz betreibt, passt
  sie selbst an (`shared/src/texts/legal.ts`, README Abschnitt 9).

## v0.1.0 – Erste Version

Die erste vollständige Version von PostEulen.de: Ende-zu-Ende-verschlüsselte Briefe per Eule,
Eulen kaufen, leihen und pflegen, Flüge mit Tag und Nacht auf der Karte, Gold, Küken,
Bots (Erklärbär und Verwandten-Bots, seit 0.8 entfernt), Push-Benachrichtigungen, Adminpanel sowie Installation, Updates
und Backups mit je einem Befehl (Stufen 0 bis 6, siehe unten).

Seit v0.1.0-stufe.6:

- Impressum ohne die Abschnitte „Angaben“ und „Hinweis“.
- readme.txt beginnt mit einer kurzen Vorstellung des Projekts.
- Behoben: Ohne Versionsangabe wählten `posteulen-update` und `install.sh` eine Vorabversion
  (z. B. v0.1.0-stufe.6) statt der fertigen Version v0.1.0. Sie sortieren jetzt nach Semantic
  Versioning.
- Behoben: Ein durch Seitenwechsel abgebrochener Abruf (Benachrichtigungsstatus, Kartendaten,
  Neuigkeiten, Anfrage zurückziehen) konnte einen unbehandelten Fehler auslösen.

### Hinweise für Betreiber

- Keine Datenbank-Migration.
- **Von einer Stufe aus einmalig mit Versionsangabe aktualisieren:** `sudo posteulen-update v0.1.0`.
  Das Update-Programm der Stufen hält v0.1.0 sonst für älter. Ab v0.1.0 genügt wieder
  `sudo posteulen-update`.

## v0.1.0-stufe.6 – Abschluss

- Hilfe zu allen Funktionen mit Inhaltsverzeichnis, häufigen Fragen, Anleitung für Android ohne
  Google-Dienste und Krisenhilfe; erreichbar vor und nach dem Login. Sie ist zugleich das Wissen
  des Erklärbärs.
- Datenschutzerklärung (Entwurf) und Impressum.
- Barrierefreiheit: automatische Prüfung nach WCAG 2.2 AA auf allen Seiten. Behoben: Eulen- und
  Kontaktnamen erschienen an einigen Stellen in der Zierschrift.
- Karte: Beschriftungen überlappen nicht mehr; Bots haben eine eigene Markerform (auch in Graustufen erkennbar).
- Angemeldet bleiben hält jetzt auch über einen Neustart des Browsers (Sitzungs-Cookie mit 30 Tagen
  gleitender Laufzeit).
- Sicherheits-Review entlang SPEC 6 (SECURITY-REVIEW.md); Endpunkte ohne Nutzdaten lehnen
  unerwartete Inhalte ab.
- Bots: Standardmodell gpt-6-luna; das Token-Budget reicht jetzt auch für Reasoning-Modelle.
- readme.txt fertiggestellt, u. a. Wiederherstellung nach einem Totalausfall auf einem neuen Server.

### Hinweise für Betreiber

- Keine Datenbank-Migration. Das Update ist von jeder früheren Stufe aus möglich.
- Wer im Adminpanel nie ein Modell gespeichert hat, nutzt ab jetzt gpt-6-luna. Ein gespeichertes Modell bleibt.
- Vor dem öffentlichen Betrieb Datenschutzerklärung und Impressum ausfüllen (readme.txt, Abschnitt 9).

## v0.1.0-stufe.5 – Bots

- Jedes Konto hat einen Erklärbären und zwei Verwandten-Bots (deutlich als Bot gekennzeichnet, auch auf der Karte; die Verwandten-Bots sind seit 0.8 entfernt).
- Feste Briefe: Erklärbär (Tag 0 sofort im Briefkasten, dann Tag 1, 2, 4, 7) und Briefe sowie einmalige
  Goldsendungen der Verwandten-Bots.
- Briefe an Bots (unverschlüsselt, mit dauerhaftem Hinweis und Hilfe-Nummern), höchstens einer in 24 Stunden;
  Antworten per OpenAI zwei Stunden nach Ankunft, mit Gedächtnis (Zusammenfassung + letzte 6 Briefe).
- Bots lassen sich endgültig entfernen.
- Adminpanel: OpenAI-Key (nur schreibbar, verschlüsselt gespeichert), Modell, Tageslimit, Verbindungstest.
- Behoben: Ein beim Seitenwechsel abgebrochener Abruf konnte eine Liste leeren und einen Fehler auslösen.

### Hinweise für Betreiber

- Die Datenbank wird beim Update migriert (Schema 6). Bestehende Konten bekommen einmalig ihre Bots.
- Damit Bots antworten, im Adminpanel einen OpenAI-API-Key hinterlegen und „Verbindung testen“.
  Ausgehende Verbindungen zu api.openai.com (Port 443) müssen erlaubt sein.

## v0.1.0-stufe.4 – Restliche Spielmechanik

- Menagerie: Tagesangebot mit drei Leiheulen (0,1 Gold, persönliche Namen, Verfall nach 24 Stunden);
  die Aushilfseule aus Stufe 3 entfällt.
- Papeterie: Eulen für 7 Tage verleihen, Lohn 10 % des Preises.
- Krankheiten mit täglichem Wurf, Schutzfrist (28 Tage), Pflegebonus, grummeligem Bild, Selbstpflege und Eulenarzt.
- Eier, Brüten, Schlupf von 1–3 Küken; Benennen, Verschenkpflicht mit Losentscheid, Kükenflug, Erwachsenwerden.
- Namens- und Wohnortwechsel (Eulen ändern unterwegs ihren Kurs); Konto löschen mit 24-Stunden-Frist;
  Warnung und automatische Löschung bei Inaktivität; tägliches Aufräumen.
- Adminpanel: Statistik, Löschfrist, Rundnachrichten.

### Hinweise für Betreiber

- Die Datenbank wird beim Update migriert (Schema 5). Keine weitere Handlung nötig.
- Die Löschfrist bei Inaktivität steht auf 180 Tagen und lässt sich im Adminpanel ändern (mindestens 60).

## v0.1.0-stufe.3 – Eulen, Flug, Karte, Gold

- Menagerie: alle 17 Eulenarten kaufen (Pflicht-Benennung), Eulenübersicht mit Energie, Zustand und
  Abwesenheit; Streicheln, Füttern (0,1 Gold, einmal am Tag), Umbenennen (einmal pro Kalenderjahr), Freilassen.
- Echte Eulenflüge: vollständige Vorausberechnung mit Tag/Nacht (Sonnenstand), Land/Wasser-Maske,
  10-Stunden-Schlafpausen, Gleitflug über Wasser, Mehrfachempfänger und Rückflug; Vorschau je Eule beim Versand.
- Umkehren bei Kontakttrennung (übersprungene Empfänger, Gold zurück, Geschenk zurück); Neuberechnung bei Umzug.
- Bildeinblendungen bei Abflug, Ankunft, Füttern und Streicheln (schließt per Tippen/Escape/von selbst).
- Karte mit Tag und Nacht, Wohnorten der Kontakte und eigenen Eulen unterwegs; Kartendaten werden erst bei Bedarf geladen.
- Finanzübersicht mit den letzten 20 Buchungen; tägliches Gold um 15:00 UTC; Gold per Eule (0,1–20,0, Rest > 10,0)
  und Eulengeschenke, jeweils optional mit Begleitbrief.
- Aushilfseule „Postkauz Paul“ trägt bis zur Einführung der Leiheulen kostenlos einzelne Briefe und Gold.
- Behoben: Web Push wurde nie zugestellt (Verbindungsaufbau zum Push-Dienst), und die Anzeige blieb bei
  „wird geprüft …“ stehen.

### Hinweise für Betreiber

- Die Datenbank wird beim Update migriert (Schema 4: Eulen, Flüge, Buchungen). Briefe, die noch mit der
  vorläufigen Eule aus Stufe 2 unterwegs sind, werden wie geplant zugestellt.
- Nach dem Update in den Einstellungen „Benachrichtigungen einrichten“ erneut auslösen.

## v0.1.0-stufe.2 – Kontakte und Briefe

- Koppeln per Namen (gleiche Antwort, ob es den Namen gibt), 24 h gültige Anfragen, höchstens 20 pro Tag.
- Kontakt-Tresor mit gebundenen Schlüsseln, Sicherheitsnummer (60 Ziffern), Schlüsselwarnung mit Versandsperre.
- Ende-zu-Ende-verschlüsselte, signierte Briefe (kleines/großes Pergament, feste Länge), bis zu 5 Empfänger,
  Lesebestätigungen, Chat löschen; Textregeln auch beim Empfänger.
- Systemchat, „Neuigkeiten“, Web Push mit Bestätigung durch den Service Worker, Live-Aktualisierung (SSE).
- Ereignis-Warteschlange mit Nachholen nach Ausfällen; vorläufige Eule mit fester Flugzeit (echte Flüge in Stufe 3).

### Hinweise für Betreiber

- Ausgehende Verbindungen zu Push-Diensten (Port 443) müssen erlaubt sein; private Adressen werden nie angefragt.
- Keine Handlung nötig; die Datenbank wird beim Update migriert.

## v0.1.0-stufe.1 – Konten und Krypto

- Registrierung mit Proof-of-Work-Captcha (ALTCHA, selbst gehostet), Registrierungsmodi und
  Einmal-Einladungscodes; Namensregeln aus SPEC 7.1; fiktiver Wohnort per Pin auf der Karte mit
  Land/Wasser-Prüfung (Natural Earth).
- Anmeldung per OPAQUE (RFC 9807) mit Argon2id; unbekannte Namen sind von bekannten nicht zu
  unterscheiden; Wartezeiten und Captcha nach Fehlversuchen; nur eine Sitzung je Konto.
- Hauptschlüssel und Identitätsschlüssel (Ed25519, X25519) entstehen im Browser und liegen auf dem
  Server nur verschlüsselt; „angemeldet bleiben“ über IndexedDB mit nicht exportierbarem Schlüssel.
- Passwortwechsel ohne neue Schlüssel; Abmelden löscht alle lokalen Schlüssel.
- Adminpanel: Anmeldung per OPAQUE, Erstpasswort mit Pflichtwechsel, Registrierungsmodus,
  Einladungscodes, Fehlerprotokoll; `posteulen-cli admin-reset`.
- 17 Eulenarten (alle mit Bildern).

### Hinweise für Betreiber

- Beim Update von Stufe 0 wird der Adminzugang angelegt; das **Erstpasswort erscheint einmalig**
  am Ende des Updates. Danach unter `https://admin.<domain>` anmelden und ändern.
- Die Registrierung ist zunächst **geschlossen**; im Adminpanel auf „nur mit Einladungscode“
  oder „offen“ stellen.

## v0.1.0-stufe.0 – Gerüst

- Ordnerstruktur `backend/`, `web/`, `admin/`, `shared/`, `deploy/`, `images/`.
- Build, Lint, Formatierung, Typprüfung, Unit- und Ende-zu-Ende-Tests; `npm test` prüft alles.
- Backend: zwei getrennte API-Listener (Nutzer und Verwaltung), Sicherheits-Header,
  Origin-Prüfung, nur JSON, Größenlimit, Health-Endpunkt; SQLite mit Migrationen.
- Setup-Befehl für die Geheimnis-Datei (`posteulen-cli setup`, überschreibt nie).
- Nutzer-PWA und Adminpanel als leere Hüllen im Grund-Design; Service Worker, Offline-Hinweis.
- Bilder-Pipeline: WebP in drei Größen, Platzhalter für fehlende Eulenbilder.
- Installations- und Update-Skript für Debian 13 mit automatischem Rückfall, tägliche
  verschlüsselte Sicherung.

### Hinweise für Betreiber

- Erste Installation: `sudo ./posteulen/deploy/install.sh --domain <domain>` (siehe readme.txt).
- **Geheimnis-Datei `/etc/posteulen/secrets.json` sofort extern sichern.**
- Noch keine Anmeldung möglich (folgt in Stufe 1).

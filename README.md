# PostEulen.de 🦉

<!-- statistik:start (npm run readme:stats) -->
<p align="center">
  <img src="https://img.shields.io/badge/Zeilen%20Code-127.922-2e7d32?style=for-the-badge" alt="Zeilen Code: 127.922">
  <img src="https://img.shields.io/badge/Gr%C3%B6%C3%9Fe%20des%20Repos-2%2C9%20GB-1565c0?style=for-the-badge" alt="Größe des Repos: 2,9 GB">
  <img src="https://img.shields.io/badge/erster%20Release-06.11.2026-6a1b9a?style=for-the-badge" alt="erster Release: 06.11.2026">
  <img src="https://img.shields.io/badge/Releases-55-c62828?style=for-the-badge" alt="Releases: 55">
  <img src="https://img.shields.io/badge/%C3%98%20zwischen%20Releases-24%20Stunden-ef6c00?style=for-the-badge" alt="Ø zwischen Releases: 24 Stunden">
  <img src="https://img.shields.io/date/1798583792?style=for-the-badge&amp;label=neuester%20Release%20v3.3.5&amp;color=00838f" alt="neuester Release v3.3.5: 29.12.2026">
</p>
<!-- statistik:end -->

**Briefe, die eine Eule bringt.** Eine laufende Instanz wohnt unter **[posteulen.de](https://posteulen.de)** – schau gern vorbei.

🇬🇧 *This README in English: [README.en.md](README.en.md)*

---

## Teil 1: Für alle, die gern Post bekommen

<p align="center">
  <img src="docs/readme/gruppenbild.jpg" alt="Siebzehn Posteulen verschiedener Arten sitzen nebeneinander auf drei Holzstangen vor einer Steinwand" width="520">
</p>

Weißt du noch, wie schön es war, einen richtigen Brief im Kasten zu haben? PostEulen holt dieses Gefühl zurück. Deine Nachrichten flitzen nicht in Millisekunden durchs Netz, sondern werden von einer Eule gebracht – und die hat, ganz Eule, ihren eigenen Kopf: Je nach Entfernung, Tageszeit und Kondition ist sie ein paar Stunden unterwegs. Nachts fliegt sie lieber (weniger anstrengend), über dem Meer hält sie tapfer durch, und wenn sie gar nicht mehr kann, macht sie ein Nickerchen – genau so lange, bis die Kraft bis zum nächsten Ziel reicht. Auf der Karte – die inzwischen die ganze Welt zeigt, auch wenn alle Eulenhalter in Westeuropa wohnen – kannst du ihr dabei zusehen.

Du kaufst Eulen in der Menagerie oder leihst sie dir im Eulenpostamt, gibst ihnen Namen, gibst ihnen Wasser, streichelst sie und verwöhnst sie mit Eulenkeksen oder ihrem Lieblingsleckerli – hungrige Eulen auch mehrmals am Tag, bis sie satt sind. Zwanzig Eulenarten wohnen in der Menagerie, vom winzigen Elfenkauz über die rostrote Ostkreischeule und die Zypern-Zwergohreule bis zum mächtigen Virginiauhu – und ein Phönix, der eines Morgens einfach auf der Fensterbank saß. Jede erzählt dort ein bisschen über ihren Charakter. Nicht jede trägt alles: Kleine Eulen schaffen nur ein kurzes Pergament, mittlere auch ein langes, und nur die kräftigen tragen außerdem Gold. Gepflegte Eulen sind motiviert und fliegen die nächste Strecke schneller und weiter – vernachlässigte schauen grummelig drein; gut umsorgte Eulen werden außerdem seltener krank, und mit etwas Glück legt eine eines Tages Eier – noch eher, wenn ein Eulenmann ihrer Art mit ihr zu Hause wohnt oder sie bei einem Brieffreund neben einem rastet. Brütet sie, während es bei dir dunkel ist, hält sie im nächtlichen Nest Wache. Die Küken päppelst du mit Streicheleinheiten und Mehlwürmern auf und verschenkst sie, wenn du magst, an Freunde. Ist eine Eule unterwegs, siehst du sie in der Übersicht fliegen – im Sonnenschein oder unter Sternen – und auf der Karte als kleinen Punkt über Land und Meer. Rastet sie gerade bei einem Empfänger, steht in der Übersicht ihre leere Stange. Macht sie unterwegs ein Nickerchen, siehst du sie schlafen, und kommt sie heim, sitzt sie auf dem Fensterbrett und wartet auf dich – bei Tageslicht oder bei Kerzenschein, sobald du die App das nächste Mal öffnest. Tagsüber döst sie dort auch gern mal – und ist es bei dir dunkel, siehst du sie hellwach bei Nacht, Eulen sind eben Nachtvögel. Die Bilder deiner Eulen stehen groß im Mittelpunkt, und unterwegs verrät jede ihren nächsten Halt mit Uhrzeit.

**Weihnachten im Eulenturm:** Vom ersten Advent bis zum zweiten Weihnachtsfeiertag tragen Postamt, Menagerie und die Eulen Weihnachtsschmuck, und Briefe aus dieser Zeit liegen für immer auf Weihnachtspergament – eines von vier Briefpapieren, für jeden Briefwechsel fest ausgelost und auf beiden Seiten gleich.

Gold gibt es jeden Tag (in den ersten 30 Tagen 3 Goldstücke, danach 2), und Brieffreunde sind auch mit von der Partie: ein geduldiger **Erklärbär**, der dir alles erklärt, und weitere Figuren, die der Betreiber deiner Instanz ins Leben ruft. Sie wohnen irgendwo auf der Welt, schreiben allen zu besonderen Momenten, legen manchmal Bilder oder ein kleines Geschenk bei – etwa ein paar Eulenkekse oder Leckerlis für deinen Beutel – und gehen in ihrem nächsten Brief persönlich auf deine Antwort ein. Ihre Eulen fliegen dafür auch mal übers Meer und warten dann eine Weile bei dir, damit du sie (kostenlos) verwöhnen und ihnen eine Antwort mitgeben kannst.

### Spiel? Messenger? Beides – und zwar ernsthaft sicher.

PostEulen bewegt sich bewusst im Grenzbereich zwischen Spiel und Messenger. Die Eulen sind Spiel. **Die Verschlüsselung ist es nicht.** Unter der Pergamentoberfläche arbeitet harte, seriöse Kryptografie auf dem Stand der Zeit:

- Briefe zwischen Menschen werden **auf deinem Gerät** verschlüsselt (XChaCha20-Poly1305) und unterschrieben (Ed25519). Den Schlüssel bekommen nur Absender und Empfänger, verpackt nach dem Standard HPKE (RFC 9180).
- Dein **Passwort verlässt nie dein Gerät.** Die Anmeldung läuft über OPAQUE (RFC 9807) – der Server kann dein Passwort weder sehen noch aus einer gestohlenen Datenbank erraten. Schon beim Erstellen achtet die App darauf, dass es nicht deinen Nutzernamen enthält und kein bekanntes Allerwelts-Passwort ist.
- **Neue Briefe sind quantensicher verschlossen**, sobald ihr beide die App seit dem Update auf 3.3.5 einmal geöffnet habt. Der Schlüssel jedes Briefs steckt dann in zwei Schlössern zugleich (X-Wing: X25519 und ML-KEM-768); beide müssten fallen. Bis dahin sagt dir die App beim Schreiben, wer noch fehlt. **Ehrlich dazu:** Das gilt für den Inhalt neuer Briefe. Ältere Briefe, die Unterschriften (Ed25519), die Anmeldung (OPAQUE) und die Sicherungen des Servers (age) benutzen klassische Verfahren, denen genügend große Quantencomputer eines Tages gefährlich werden könnten. Und X-Wing ist noch kein fertiger Internet-Standard, sondern ein Entwurf. Welcher Baustein was aushält, steht in [SPEC 5.12](SPEC.md).
- Eine **Sicherheitsnummer** zeigt euch, dass niemand dazwischensitzt. Dein Gerät vergleicht die Schlüssel deiner Kontakte außerdem vor jedem Brief und beim Öffnen eines Briefwechsels und schlägt Alarm, wenn etwas nicht stimmt – auch gegen den eigenen Server: Es merkt sich die Schlüssel selbst und nimmt unverschlüsselte Briefe nur von Bots an.
- **Verkleidete Links fallen auf:** Sieht eine Adresse nur so aus wie eine bekannte – etwa mit einem kyrillischen „а“ statt „a“ –, zeigt PostEulen sie in ihrer technischen Form und mit einem Warnhinweis.
- **Nur eine gültige Sitzung:** Dein Konto ist immer nur auf einem Gerät angemeldet. Meldet sich jemand mit deinem Passwort an, fliegst du raus – wirst du ständig ausgeloggt, obwohl du dich nirgendwo sonst anmeldest, benutzt vermutlich jemand dein Passwort. Dann sofort ändern.
- **Ein zweites Schloss, wenn du magst:** Mit der **Zwei-Faktor-Anmeldung** (TOTP, RFC 6238) brauchst du beim Anmelden außer dem Passwort einen sechsstelligen Code aus einer App wie KeePassXC, Aegis oder FreeOTP. Du bekommst dazu einmalig zehn Notfallcodes. Wer weder App noch Notfallcode hat, kommt nicht mehr ins Konto – niemand kann das zurücksetzen.
- **Keine Lesebestätigungen:** Dein Gegenüber sieht nur, dass sein Brief zugestellt wurde – ob und wann du ihn gelesen hast, bleibt dein Geheimnis.
- Keine Werbung, kein Tracking, keine gespeicherten IP-Adressen. Deine App lädt keine Inhalte von fremden Servern – mit einer einzigen, freiwilligen Ausnahme: Satellitenbilder und Höhendaten der Liveansicht, und erst nach deiner Zustimmung.
- **Die Bots sind die Ausnahme von der Verschlüsselung:** Briefe an und von Bots sind nicht Ende-zu-Ende-verschlüsselt. Der Server speichert sie lesbar, und damit die Bots antworten können, gehen deine Briefe an sie – schon für den Filter vorab – an einen KI-Anbieter (OpenAI oder OpenRouter, je nach Instanz), ohne deinen Namen. Wer das nicht möchte, entfernt die Bots in den Einstellungen.

**Datensparsam von Anfang an:** Du brauchst weder einen Klarnamen noch eine E-Mail-Adresse oder Telefonnummer. Du kannst unter einem Pseudonym spielen und einen fiktiven Wohnort wählen. Auch eine Nutzung über VPN, das Tor-Netz oder den Tor-Browser ist möglich – im Tor-Browser auf der Sicherheitsstufe „Standard“ (die strengeren Stufen schalten WebAssembly ab, das die Anmeldung braucht) und ohne Benachrichtigungen.

**Die Eulen wohnen auch im Tor-Netz:** PostEulen ist zusätzlich als Onion-Dienst erreichbar – ein verborgener Eulenturm mit eigenem Eingang. Den Link „Tor-Netz“ findest du auf der Startseite in der Linkleiste unter der Anmeldung; öffnest du PostEulen im Tor Browser, schlägt er dir die Onion-Adresse sogar von selbst vor („.onion verfügbar“). Dort ist alles wie gewohnt: dasselbe Konto, dieselben Briefe, dieselben Eulen. Du kannst nach Belieben wechseln – angemeldet bist du aber immer nur an einer Stelle zugleich. Über Tor erfährt der Server nicht einmal deine IP-Adresse; dafür teilen sich alle Tor-Nutzer die Schutzgrenzen gegen Überlastung, als wären sie ein einziger Besucher. Wird es dort eng, hilft kurzes Warten. Auch das Adminpanel und das Bots-Kontrollzentrum haben eigene Onion-Adressen; alle Adressen stehen auf der Startseite unter „Über diese Instanz“. Und das **Adminpanel**, mit dem der Spieleserver verwaltet wird, bietet keine Ansichten für Spielernamen, Kontaktbeziehungen oder Briefinhalte – Namen stehen dort nur, wo der Betreiber sie selbst eintippt (Sonderstatus, Admin-Info), im Klartext nur die Nachrichten zur Software, die Nutzer freiwillig in den Einstellungen an den Admin schicken.

PostEulen taugt also durchaus als sicherer Kommunikationsweg – solange es nicht auf Minuten ankommt. Was es nicht verbergen kann: *wer* wem *wann* schreibt. Und wer dein entsperrtes Handy in der Hand hält, kann natürlich mitlesen. Das liegt nicht an der Eule.

### Von außen geprüft

Wir lassen PostEulen von außen prüfen und legen jeden Bericht vollständig in den Ordner [`audits/`](audits/), nach Datum sortiert – auch das, was nicht schmeichelt.

| Datum | Geprüfte Version | Bericht | Behoben in |
|---|---|---|---|
| 29.12.2026 | 3.3.3 | [`audits/2026-12-29_v3.3.3_Audit_PostEulen.pdf`](audits/2026-12-29_v3.3.3_Audit_PostEulen.pdf) | 3.3.4 |
| 16.12.2026 | 3.1.1 | [`audits/2026-12-16_v3.1.1_Audit_PostEulen.pdf`](audits/2026-12-16_v3.1.1_Audit_PostEulen.pdf) | 3.2.0 |

**Ende Dezember 2026 (Version 3.3.3):** Ein zweites Review (DeepSeek V4.1 Flash, KI-gestützt), diesmal mit laufendem Server in einer VM. Ergebnis: weiterhin „ungewöhnlich sorgfältig“, keine Lücke, die sich ohne Vorbedingung aus dem Internet ausnutzen ließe – aber 30 Befunde an den Rändern, zwei davon mit hoher Priorität: Eigene Zugangsregeln für das Adminpanel, etwa eine IP-Freigabeliste, blieben wirkungslos, weil der Webserver sie nicht lesen durfte. Und wer viele Codes der Zwei-Faktor-Anmeldung gleichzeitig schickte, bekam mehr als die erlaubten fünf Versuche. **Unsere Schlüsse:** Wir haben jeden Befund selbst nachgestellt, statt ihn zu glauben. 29 stimmten und sind mit 3.3.4 behoben, entschärft oder – wo nur die Doku falsch war – richtiggestellt; einer (L-05) ließ sich nicht nachvollziehen. Beim wichtigsten hätte der vorgeschlagene Weg nicht gereicht: Selbst lesbar kam die Regel im Webserver zu spät an die Reihe – das zeigte erst der Versuch am echten Server. Der VM-Test sperrt das Adminpanel jetzt bei jeder Version wirklich und schaut nach. Offen blieb damals die Trennung der Oberflächen in eigene Prozesse; **mit 3.3.5 ist sie vollzogen:** Die App der Spieler läuft in einem Prozess, Adminpanel und Kontrollzentrum zusammen in einem zweiten, mit eigenem Systembenutzer und eigener Datenbank für ihre Zugänge.

**Mitte Dezember 2026 (Version 3.1.1):** Ein unabhängiges, rein lesendes Review von Code, Architektur, Betrieb und Dokumentation. Ergebnis: ein „ungewöhnlich sorgfältig und sicherheitsbewusst umgesetztes Projekt“ ohne Lücke, die sich ohne Vorbedingung direkt aus dem Internet ausnutzen ließe. Die Schwächen lagen an den Grenzen: Adminpanel, Kontrollzentrum und Spieler-App teilen sich einen Prozess; der Browser vertraute dem Server bei den Schlüsseln seiner Kontakte zu sehr; einige Hilfsdienste auf dem Server liefen breiter als nötig; dazu Fehler wie Dauerlast im Wartungsmodus und eine SPEC, die mehr Geschichte als Ist-Zustand erzählte. **Unsere Schlüsse:** Mit 3.2.0 haben wir fast alle Befunde behoben (Unix-Sockets statt offener Ports, lokale Schlüsselkopie im Browser, Klartext nur von Bots, gehärtete Hilfsdienste, Wartung, Löschung) und die SPEC auf den reinen Ist-Zustand gebracht. Der größte offene Punkt, die Trennung von Spieler-App und Verwaltung, ist mit 3.3.5 erledigt: Adminpanel und Kontrollzentrum laufen als eigener Dienst mit eigenem Benutzer und eigener Datenbank für ihre Zugänge. Die Spieldaten erreichen weiterhin beide; das steht offen in SPEC 3. Gegen Rückfälle gibt es jetzt Tests für die Dokumentation selbst und feste Regeln im Bauauftrag ([`PROMPT.md`](PROMPT.md), „Externe Audits“).

### Gut zu wissen

- **Briefe sind vergänglich.** Briefe werden bei neuen Konten **180 Tage** nach der Zustellung automatisch und unwiderruflich gelöscht. In den Einstellungen wählst du 30, 90, 180 Tage oder ein Jahr; länger als ein Jahr bleibt nichts. Aufgeräumt wird einmal pro Woche, montags früh – ein Brief kann also bis zu sieben Tage länger liegen bleiben. Was bleiben soll, schreibt man sich besser ab – wie früher.
- **Passwort vergessen heißt: Konto weg.** Niemand kann es zurücksetzen, auch der Betreiber nicht. Das ist kein Fehler, das ist der Preis echter Verschlüsselung. Beim Erstellen des Kontos und bei jedem neuen Passwort schlägt PostEulen dir deshalb gleich ein starkes, gut merkbares Passwort aus vier zufälligen Wörtern vor – ausgewürfelt nur auf deinem Gerät, jedes Mal neu.
- **Briefe haben Platz:** Ein kleiner Brief fasst 800 Zeichen, ein großes Pergament 15.000 Zeichen – beide kostenlos. Auswählen musst du nichts: Wird dein Brief länger, landet er von selbst auf dem großen Pergament. Das große trägt aber nicht jede Eule: Kleine und zierliche Arten wie Elfenkauz, Schleiereule oder Waldohreule nehmen nur kurze Briefe mit.
- **Später weiterschreiben:** Mit „Als Entwurf speichern“ legst du einen angefangenen Brief beiseite – Text, Empfänger, Eule und Rast inklusive, einen Entwurf je Chat. Öffnest du den Chat wieder, auch auf einem anderen Gerät, liegt er wieder auf dem Schreibtisch; abschicken räumt ihn weg. Der Entwurf ist verschlüsselt – nur du kannst ihn lesen.
- **Eine Eule, viele Freunde:** Eigene Eulen und Leiheulen fliegen bis zu drei Empfänger nacheinander an – auf dem kürzesten Weg. Jede einsatzbereite Eule hat in der Eulenübersicht den Knopf „Brief schreiben“; beim Schreiben steht die Eulenwahl gleich da – die Leiheulen des Tages bietet sie nur an, wenn keine deiner Eulen den Brief tragen kann. Im Briefwechsel steht unter jedem Brief, wann er angekommen ist bzw. wann du ihn abgeschickt hast, auf welchem Pergament und mit welcher Eule; dein Schreibfeld sieht schon aus wie dein Brief. Landet eine Eule mit Post, siehst du sie gleich beim Öffnen der App.
- **Jedem sein Team:** Vor dem Eulenpostamt stehst du erst einmal draußen – mit „Eulenpostamt betreten“ geht es hinein, und du siehst das Team des Tages bei der Arbeit (bei Tag, bei Nacht, im Advent geschmückt). Jeden Tag hat eines von vier Eulenteams Dienst – für jedes Konto eigens ausgelost, nie zweimal hintereinander dasselbe –, und du kannst alle seine Eulen leihen – mit Werten, Tragfähigkeit und Leihgebühr (0,1 Gold, Eulen, die auch Gold tragen, 0,2 Gold). Am Schalter wirst du begrüßt und erfährst, wer gerade reisebereit ist, und jede Leiheule stellt sich mit ein paar Worten vor. Dort kannst du deine geliehenen Eulen auch gleich versorgen und losschicken. Ist eine Leihe vorbei, verschwindet ihr Angebot bis morgen.
- **Mitfliegen in der Liveansicht:** Ist eine deiner Eulen bei Tageslicht über Europa unterwegs, schaust du ihr mit dem Knopf „Liveansicht“ von oben über die Schulter – im Vollbild, die Eule in den Farben ihrer Art in der Mitte, die Flugrichtung oben, darunter echte Satellitenbilder des Sentinel-2-Europamosaiks vom Bundesamt für Kartographie und Geodäsie (BKG), die so schnell vorbeiziehen, wie die Eule wirklich fliegt. Weil die Bilder direkt vom BKG kommen, fragt PostEulen vorher um Erlaubnis (sie gilt 28 Tage und lässt sich jederzeit widerrufen); über das Tor-Netz gibt es die Liveansicht nicht. Eine Liveansicht dauert höchstens 5 Minuten, und am Tag gibt es insgesamt 60 Minuten davon – gezählt nur im Browser, der Server erfährt nichts. **Neu in 3D:** Mit einem Tipp auf „3D“ fliegst du schräg über der Schulter deiner Eule mit – über Berge, Täler und Hügel – die Höhen leicht überzeichnet, damit das Relief gut zur Geltung kommt –, mit sanften Schatten und Dunst in der Ferne; vor einem Gebirge steigt sie rechtzeitig an. Auch in sehr breiten Fenstern und im Vollbild bleibt das Bild bis in die Ecken gefüllt; fehlen gerade Satellitenbilder, malt PostEulen das Gelände im Stil der Spielkarte, und die Bilder blenden sich sanft ein. Die Höhen kommen aus den frei verfügbaren „Terrain Tiles“ bei Amazon Web Services, direkt in deinen Browser und nur mit einer eigenen Zustimmung („In 3D erlauben“, „Nur 2D erlauben“ oder „Lieber nicht“). Die flache Ansicht bleibt jederzeit wählbar und springt von selbst ein, wenn ein Gerät 3D nicht schafft.
- **Eine Karte wie aus dem Atlas:** Die Karte sieht aus wie ein handgezeichneter historischer Atlas – Pergament, feine Küsten, schraffierte Gebirge, kleine Wälder, Flüsse und Seen. Bäume und Berge stehen nur an Land, nie im Wasser. Je näher du heranzoomst, desto mehr Landschaften, Flüsse und Meere tragen ihren Namen; rund um Westeuropa bis hin zu Lüneburger Heide, Harz und Schwäbischer Alb. Gezeichnet wird der Hintergrund auf ein Canvas und weit herausgezoomt etwas gröber; beim Zoomen und Verschieben bewegt sich nur das fertige Bild – so bleibt die Karte auch auf älteren Handys flüssig.
- **Den Wohnort einfach eintippen:** Bei der Registrierung und beim Umzug in den Einstellungen musst du deinen Ort nicht mehr auf der Karte suchen: Tipp seinen Namen ein – „Bamberg“, „Muenchen“ oder „Milano“ gehen alle –, wähle ihn aus der Liste, und der Pin sitzt mitten im Ort. Gesucht wird in einer Liste von rund 60.000 Städten und Dörfern ab 1.000 Einwohnern; sie lädt erst, wenn du tippst, und die Suche läuft ganz auf deinem Gerät – der Server erfährt nur den gewählten Pin. Ein Tipp auf die Karte geht natürlich weiterhin, und ein Fantasie-Wohnort auch.
- **Wer ist bereit?** Unter „Meine Eulen“ stehen oben alle Eulen, die gleich losfliegen können – eigene und geliehene gemischt, die du am längsten hast zuerst; Leiheulen tragen „(Leiheule)“ hinter dem Namen. Darunter die, die gerade unterwegs oder beschäftigt sind (die am längsten fort ist zuerst), die nächste Heimkehrerin zuerst. Unter dem Namen jeder eigenen Eule steht, wie viele Kilometer sie schon geflogen ist.
- **Deine Eulen, deine Ordnung:** In den Einstellungen bestimmst du, in welcher Reihenfolge deine Eulen überall im Spiel stehen – nach Dienstalter, nach Eulenkunde vom Waldkauz zum Phönix, Damen zuerst, jeweils auch umgekehrt, oder die schnellsten Schwingen vorn, so wie sie heute gelaunt sind.
- **Eintreten bitte:** Auch die Menagerie hat jetzt eine Tür. Drinnen sitzen die Eulen in Mauernischen und an der Wendeltreppe, und die Pflegerin fegt gerade. Über dem Briefwechsel steht ein Schreibtisch am Fenster – draußen ziehen die Jahreszeiten vorbei, nachts brennen Kerzen.
- **Gold mit der Eule:** Kann eine Eule Gold tragen und hast du genug, hat sie in der Eulenübersicht den Knopf „Gold verschicken“. Buchungen und tägliches Gold stehen in den Einstellungen.
- **Die Eulenrettungsstation:** Hinter einem Holztor am Bach – mit Bildern, die mit den Jahreszeiten wechseln – werden kranke und verletzte Eulen gesund gepflegt. Wird eine deiner Eulen krank, zieht sie dort ein – beim nächsten Besuch zeigt PostEulen sie dir einmal mit ihrem Krankenbild –; unter „Meine Eulen“ siehst du dann ihre leere Stange. Mit Wasser, Streicheln, Medizin, Futter und Leckerli (jedes einmal am Tag, Streicheln so oft du magst) füllt sich ihr Genesungsbalken, bis sie wieder nach Hause darf – wird sie nachts gesund, siehst du sie unter dem Sternenhimmel. Außerdem warten immer zwei wilde kranke Eulen auf Pflege – eine günstigere Art, die recht schnell gesund ist, und eine teurere, die deutlich länger braucht; geht eine, rückt eine derselben Sorte nach. Manche fliegen danach dankbar in die Freiheit, manche bleiben als Posteule bei dir.
- **Einmal um die Welt – und bis zum Mond:** Ist eine Eule weiter geflogen als der Erdumfang (mehr als 40.030 km), trägt sie ab dann eine kleine Weltkugel 🌍 hinter ihrem Namen. Ab 384.400 km – so weit ist es bis zum Mond – wird daraus ein Mond 🌙, ab einer Million Kilometern eine Krone 👑. Jedes Abzeichen wird mit einer feierlichen Systemnachricht gefeiert. Der Kilometerzähler läuft bei jeder Landung weiter – auch beim Empfänger, nicht erst zu Hause.
- **Namen, die passen – und bleiben:** Leiheulen, Küken mit Zufallsnamen und die wilden Eulen der Rettungsstation bekommen einen Namen, der zu ihnen passt; im Postamt steht schon vor dem Leihen, ob es eine Sie oder ein Er ist. Ein Name bleibt, wie er gewürfelt wurde – auch wenn du die Sprache umstellst oder die Eule zu jemandem fliegt, der PostEulen auf Englisch nutzt.
- **Deine Statistik:** In den Einstellungen siehst du, wie viele Briefe du verschickt und bekommen hast, wie lange es dein Konto gibt, an wie vielen Tagen du da warst, wie viele Kilometer deine Eulen zwischen Menschen geflogen sind und wie viel Zuwendung deine Eulen bekommen haben.
- **ASCII-Kunst:** Wer gern Bilder aus Buchstaben malt, schaltet in den Einstellungen den ASCII-Modus ein und kann dann einzelne Briefe in Schreibmaschinenschrift schicken – für beide Seiten.
- **Geschenke unter Aktiven:** Gold und Eulen verschenken oder im Eulenbasar tauschen können nur aktive Spieler, und zwar alle zwei Wochen einmal. Hast du gerade erst etwas verschenkt oder getauscht, sagt dir die Eulenübersicht, ab wann es wieder geht. Beim Verschenken siehst du vorher und danach, wann die Eule ungefähr ankommt, und bis dahin auf deiner Karte, wo sie gerade fliegt.
- **Feiertage zum Verschenken:** Vom 21. bis 24. Dezember und von Karfreitag bis Ostersonntag gilt die Pause von zwei Wochen nicht: Wer aktiv dabei ist, darf so oft Gold und Eulen verschenken und im Eulenbasar tauschen, wie er möchte. Zu Beginn schreiben dir die Eulen; danach zählt dein letztes Geschenk wieder für zwei Wochen.
- **Wenn der Eulenturm ausgebessert wird:** Muss die Instanz einmal gewartet werden, kündigt ein Hinweis oben in der App das vorher an. Während der Arbeiten ruht die Eulenwelt – keine Eule fliegt, nichts geht verloren, danach geht alles genau dort weiter, und diese Tage zählen als aktive Tage.
- **Der Eulenbasar:** Ganz unten unter „Meine Eulen“ führt eine Tür in den Basar. Ein Bild zeigt den Markt je nach Jahreszeit bei Tag oder bei Nacht. Dort tauschen Eulenhalter ihre Eulen – eine gegen eine, ohne Gold und ganz anonym: Niemand erfährt, wer ein Angebot gemacht hat oder mit wem er getauscht hat. Bei jedem Besuch liegen bis zu vier Angebote aus (die, für die du eine passende Eule hast, zuerst), und du kannst selbst bis zu drei machen: eine deiner Eulen gegen eine gesuchte Art, ein Geschlecht oder beides – nur der Phönix bleibt, wo er ist. Auch **Küken** dürfen auf den Markt; ob du ein Küken, eine erwachsene Eule oder egal was suchst, stellst du beim Angebot ein. Ein Angebot gilt zwei Wochen. Nach dem Tausch erledigt die Eule noch ihren Auftrag, fliegt dann zu ihrem neuen Zuhause, behält ihre Kilometer und bekommt dort einen neuen Namen; auf der Karte taucht sie erst ein Stück hinter ihrem Start auf.
- **Keine Blitzflüge:** Jede Strecke dauert mindestens fünf Minuten in der Luft. Wohnt dein Brieffreund gleich nebenan, dreht die Eule einen natürlichen Bogen oder eine Runde, statt in Sekunden anzukommen.
- **Umzug mit Nachricht:** Ziehst du um, erfahren deine bestätigten Kontakte es per Systemnachricht – samt der Entfernung zu ihrem eigenen Wohnort.
- **Mit dabei:** Kommt mit einem Brief etwas mit – Gold, eine Eule, ein Küken oder von einem Bot Eulenkekse, Leckerlis oder Mehlwürmer –, steht das auf einem deutlichen Schild oben auf dem Brief. So übersieht niemand ein Mitbringsel.
- **Ein Beutel voller Kekse:** Legt dir ein Bot Eulenkekse, Leckerlis oder Mehlwürmer in den Brief (oder löst du einen Gutschein dafür ein), landen sie in deinem Beutel. Jede Sorte zählt für sich: Solange Kekse darin sind, kostet Füttern nichts, Leckerlis machen das Lieblingsleckerli kostenlos – Leckerlis mag jede Eule –, und Mehlwürmer den Mehlwurm für Küken. Oben im Postamt, bei „Meine Eulen“ und in der Rettungsstation steht, was noch drin ist.
- **Ordentliche Knöpfe:** Die Knöpfe unter einer Eule bilden einen sauberen Block über die ganze Breite – und es stehen nur die da, die gerade gehen. Was heute schon erledigt oder gerade nicht erlaubt ist, verschwindet, bis es wieder geht.
- **Lange Briefwechsel im Keller:** Ab 11 Briefen zeigt ein Briefwechsel zuerst die letzten 10 (und alle ungelesenen) – bis sie da sind, suchen die Eulen sie zusammen und sortieren sie; ganz oben holt jeder Tipp auf „Ältere Briefe im Keller suchen“ die nächsten 30 herauf. Das gilt auch für die Systemnachrichten und die Bots.
- **Hilfe immer zur Hand:** Das Fragezeichen oben rechts neben dem Fähnchen führt zur Hilfe, der Ein-/Aus-Knopf daneben meldet dich nach einer Rückfrage ab; sie steht außerdem ganz unten in den Einstellungen und im Briefwechsel mit dem Erklärbären. Große Zahlen haben Tausenderpunkte.
- **Klemmt etwas?** Ganz unten in den Einstellungen schickst du dem Admin deiner Instanz eine kurze Nachricht – für Probleme und Ideen.
- **Eulen machen Rast:** Beim Schreiben wählst du, wie lange die Eule bei jedem Empfänger bleibt (gar nicht, 1, 2, 6, 12, 24 oder 48 Stunden; vorgewählt 2 Stunden mit eigenen Eulen, 24 mit Leiheulen). Dort darf sie verwöhnt werden und nimmt eine Antwort an dich mit – mit Antwort im Gepäck fliegt sie sofort weiter. Beim Empfänger steht im Briefwechsel ein kleines Eulensymbol hinter deinem Namen; er kann sie auch ohne Brief früher weiterfliegen lassen.
- **Benachrichtigungen, die mitdenken:** Bringt eine Eule Post und rastet bei dir, meldet sie sich nur einmal. Benachrichtigt wird auch, wenn ein neuer Kontakt mit dir verbunden ist oder eine deiner Eulen krank wird. Ein Tipp darauf öffnet gleich die passende Seite, und kommt eine Benachrichtigung einmal nicht durch, versucht PostEulen es später noch einmal. „Neue Post!“ oben in der Leiste gibt es nur für Briefe; Systemnachrichten zeigen nur ihren Zähler.
- **Küken brauchen Zeit – und Mehlwürmer:** Für Namen und Geschenk hast du fünf Tage, bevor das Los entscheidet. Musst du ein Küken verschenken, sagt dir das ein roter Hinweis oben in der App, einmal am Tag eine große Einblendung mit dem Bild des Kükens und jeden Tag eine Erinnerung. Küken streichelst du, so oft du magst, und gibst ihnen einmal am Tag einen Mehlwurm (0,1 Gold). Fliegen können sie noch nicht: Verschenkst du eines, bringt es eine Eule, die Gold tragen kann – deine eigene oder eine Leiheule; musst du eines verschenken und hast keine passende, leiht dir das Postamt kostenlos eine. Jedes Küken, das bei dir geschlüpft ist, darfst du außerdem jederzeit verschenken – einmal, und ohne dass es als Geschenk zählt. Schlüpfen mehrere Küken einer Art, sieht jedes ein bisschen anders aus – bei Tag und bei Nacht. In die Freiheit entlassen lassen sich Eulen ab mehr als 5 eigenen.
- **Eine Voliere mit Platz für jede Art:** Jeder kann höchstens so viele eigene Eulen haben, wie es Eulenarten gibt (derzeit 23); unter „Meine Eulen“ steht, wie viele du schon hast. Ist die Voliere voll, gibt es keine neuen Eulen mehr – geheilte wilde Eulen fliegen dann in die Freiheit, und schlüpfende Küken verschenkt man an Freunde, die noch Platz haben.
- **Eulen wollen Briefe tragen:** Bringt eine Eule drei Wochen lang keinen Brief zu einem Menschen, langweilt sie sich und schaut sehnsüchtig aus dem Fenster. Wer sie dann nicht bald losschickt, dem fliegt sie davon – die letzte Eule bleibt aber immer. Wer neu ist und noch niemanden im Adressbuch hat, muss sich keine Sorgen machen: Langweilen können sich die Eulen erst ab dem ersten Kontakt zu einem anderen Menschen.
- **Zwillinge? Nicht ganz:** Hast du mehrere Eulen derselben Art, sieht jede zweite ein bisschen anders aus – bei Tag, bei Nacht und auch in der Weihnachtszeit. So erkennst du deine Eulen schon am Gefieder.
- **Aushelfen im Postamt:** Eigene Eulen helfen für eine Woche im Eulenpostamt aus (einmal im Quartal) und bringen dafür etwas Gold mit. Leiheulen kommen gut ausgeruht, mit mindestens drei Vierteln ihrer Energie.
- **Urlaubsmodus – Pause ohne Nachteile:** Ferien, Urlaub oder eine Prüfungsphase? In den Einstellungen schickst du deine Eulen bis zu dreimal im Jahr für bis zu sechs Wochen in die Eulenpflegestation auf der kleinen Insel Inchlonaig im Loch Lomond. Dort sind sie bestens versorgt, werden nicht krank und langweilen sich nicht; pünktlich zum Ende sind alle wieder zu Hause. In der Zeit musst du dich nicht anmelden – dein Konto gilt nicht als inaktiv. Auf der Karte siehst du sie hin- und zurückfliegen.
- **Links nach Wunsch:** In den Einstellungen bestimmt ein Regler, ob Links in Briefen anklickbar sind.
- **Pünktlich zum Geburtstag:** Schaltest du in den Einstellungen die geplante Zustellung ein, wählst du bei Briefen, Gold und Geschenken an Menschen, wann die Eule ungefähr ankommen soll – bis zu drei Tage später als möglich. Sie fliegt sofort los und hält kurz vor dem Ziel ein langes Nickerchen.
- **Kein Gold aus Versehen:** Ein weiterer Regler blendet Eulenkeks, Leckerli und Mehlwurm aus, solange sie Gold kosten würden. Was im Beutel liegt, bleibt nutzbar.
- **Klappt das Abschicken nicht,** springt die Seite gleich zur Meldung, die sagt, warum.
- **Jubiläen:** Sind in deiner Eulenpost 1.000, 5.000, 10.000, 50.000, 100.000 oder eine Million Briefe zwischen Menschen geflogen (danach alle 500.000), feiern die Betreiber das mit einer kleinen Nachricht an alle – mit Dank und der Bitte um Spenden und Ideen.
- **Bots mit Lupe:** Bevor ein Bot deinen Brief liest, streicht ein Filter alle Absätze über Drogen, Sexualität oder Gewalt heraus – darauf gehen die Bots nicht ein. Auch dieser Filter ist eine KI beim KI-Anbieter der Instanz: Sie bekommt deinen Brief vollständig, aber ohne Namen. Dein eigener Brief bleibt, wie du ihn geschrieben hast.
- **Wenn ein Brief nass wird:** Kann dein Gerät einen Brief einmal nicht öffnen, versucht PostEulen es auf Knopfdruck noch einmal. Klappt es weiterhin nicht, kannst du dem Betreiber freiwillig einen Fehlerbericht schicken – du siehst vorher jeden einzelnen Wert, und weder der Brief noch Namen oder Schlüssel sind dabei.
- **Deutsch oder Englisch:** Ein kleines Fähnchen oben rechts stellt die ganze App auf Englisch um (und wieder zurück). Konten merken sich ihre Sprache; auch die Brieffreunde schreiben dann auf Englisch.
- **PostEulen ist kostenlos** – ohne Werbung, ohne Bezahlschranke. Alle fünf Wochen bittet eine kleine Systemnachricht augenzwinkernd um eine freiwillige Spende über [ko-fi.com/posteulen](https://ko-fi.com/posteulen); der Link „Spenden“ steht auch unten auf der Startseite. Niemand muss, alle dürfen – warum es trotzdem hilft, steht unten unter „Wer bezahlt das eigentlich?“.

### Ein guter erster Messenger für Kinder

PostEulen eignet sich auch prima, um Kinder behutsam an Messenger heranzuführen:

- **Kein Sog, keine Dauerbereitschaft.** Briefe sind Stunden unterwegs. Niemand wartet auf eine Sofortantwort, und es gibt nichts, das zum ständigen Nachsehen verleitet – die Eule kommt, wann sie kommt.
- **Kein eigenes Handy nötig.** PostEulen läuft ganz normal im Webbrowser – auch auf dem Handy, Tablet oder Computer der Eltern. Das Kind meldet sich dort mit seinem eigenen Konto an und danach wieder ab; ein eigenes Smartphone braucht es dafür nicht.
- **Keine Fremden.** Schreiben kann nur, wer sich gegenseitig mit dem genauen Namen im Adressbuch eingetragen hat. Eine Suche nach anderen gibt es nicht, und Anfragen Unbekannter sind unsichtbar. Eltern behalten so den Überblick, wer ihrem Kind schreiben kann.
- **Pausen ohne Nachteile.** Stehen Ferien, Urlaub oder Prüfungen an, schaltet man den Urlaubsmodus ein: Die Eulen erholen sich bis zu sechs Wochen in einer Eulenpflegestation auf einer schottischen Insel, und niemand muss sich in der Zeit anmelden. Und überhaupt gilt beim Bau von PostEulen: wenige Knöpfe, keine Sogwirkung – der Brief steht im Mittelpunkt, nicht das Spiel.
- **Ruhig fürs Auge.** PostEulen ist so gestaltet, dass es auch im Graustufenmodus des Geräts tadellos funktioniert. So lässt sich die bunte Reizüberflutung ganz einfach abschalten – angenehm gerade für Kinder.
- **Kein echtes Geld.** In PostEulen gibt es keine In-App-Käufe und auch sonst keine Möglichkeit, echtes Geld auszugeben. Die Spielwährung Gold bekommt jeder Spieler jeden Tag automatisch geschenkt – Eulen, Futter und Pergament bezahlt man nur damit. Es geht nie um echtes Geld; die freiwillige Spende an die Betreiber läuft außerhalb der App und bringt im Spiel nichts.
- Die Brieffreunde – der Erklärbär und andere Bots – antworten per KI (OpenAI oder OpenRouter, je nach Instanz); Briefe an sie sind nicht verschlüsselt. Wer das nicht möchte, entfernt sie in ihrem Briefwechsel – oder alle auf einmal, endgültig und auch für künftige Bots, in den Einstellungen („Alle Bots entfernen“). Ins Adressbuch kommen sie gar nicht erst; dort stehen nur echte Menschen.

### Wie kommt PostEulen aufs Handy? Ganz ohne App-Store!

Apps holt man sich im App-Store, oder? Meistens schon. PostEulen gibt es dort aber absichtlich nicht – und trotzdem wird es eine richtige App mit eigenem Eulen-Symbol. Der Trick: Manche Webseiten können sich in eine App verwandeln (Fachleute sagen „Progressive Web App“, das Wort darf man aber sofort wieder vergessen). Man legt sie einfach auf den Startbildschirm. Es wird nichts heimlich installiert, die App will weder Fotos noch Telefonbuch, und Updates kommen von selbst.

- **Android mit Chrome:** [posteulen.de](https://posteulen.de) öffnen → oben rechts auf die drei Punkte ⋮ → „Zum Startbildschirm hinzufügen“ → „Installieren“ (manchmal heißt es direkt „App installieren“).
- **iPhone oder iPad mit Safari:** [posteulen.de](https://posteulen.de) öffnen → Teilen-Symbol (Quadrat mit Pfeil; bei neueren iPhones hinter den drei Punkten ••• unten rechts) → „Zum Home-Bildschirm“ → „Hinzufügen“. Danach PostEulen immer über das neue Symbol öffnen.
- **Alle anderen Handys, Firefox und der Computer:** einfach als Lesezeichen auf den Startbildschirm legen oder ganz normal im Browser benutzen. Alles funktioniert genauso.

Der einzige Unterschied: Benachrichtigungen („Eine Eule ist gelandet!“) gibt es nur in der App auf dem Startbildschirm von Android/Chrome und iPhone/Safari. Im Browser kommt die Post trotzdem an – man sieht sie beim nächsten Hineinschauen. Im echten Leben klingelt der Briefkasten ja auch nicht. 😉

**Sonderfall Android ohne Google-Dienste** (LineageOS, GrapheneOS, /e/OS …): Chrome und seine Verwandten liefern Benachrichtigungen nur über Google-Dienste. Ohne sie klappt es mit **IronFox** oder **Fennec** (aus F-Droid) plus einer **UnifiedPush**-App wie **Sunup** oder **ntfy**: In IronFox unter Einstellungen → IronFox-Einstellungen → Verschiedenes „Use UnifiedPush“ einschalten, Browser neu starten und Benachrichtigungen für PostEulen erlauben (Datenschutz und Sicherheit → Website-Einstellungen → Berechtigungen → Benachrichtigungen → „Erlauben erfragen“). Unter GrapheneOS geht alternativ „Sandboxed Google Play“ mit Chrome. Die ausführliche Hilfe in der App erklärt das Schritt für Schritt.

Die Hilfe in der App erklärt alles Weitere, und der Erklärbär beantwortet Fragen per Brief.

<p align="center">
  <img src="docs/readme/uebersicht.png" alt="Die Übersicht: Begrüßung und Kacheln für Briefwechsel, Eulen, Postamt, Menagerie, Adressbuch, Karte, Einstellungen und Rettungsstation" width="200">
  &nbsp;
  <img src="docs/readme/briefe.png" alt="Ein Briefwechsel: Pergamentbögen mit ausgefranstem Rand in zwei Handschriften" width="200">
  &nbsp;
  <img src="docs/readme/karte.png" alt="Die Karte im Stil eines alten Atlas: Wohnort, Kontakte, Städte, Flüsse, Gebirge und eine reisende Eule" width="200">
</p>
<p align="center">
  <img src="docs/readme/liveansicht.jpg" alt="Die Liveansicht in 3D: eine Schneeeule fliegt durch das Lauterbrunnental, links und rechts steile Felswände" width="200">
  &nbsp;
  <img src="docs/readme/menagerie.png" alt="Vor der Menagerie: ein altes Ladengeschäft mit Eulen in den Schaufenstern und dem Knopf „Menagerie betreten“" width="200">
</p>

### Wer bezahlt das eigentlich?

PostEulen ist ein Hobbyprojekt, das aber leider echtes Geld kostet. Derzeit belaufen sich die Kosten für Entwicklung und Betrieb auf ungefähr **25 € pro Monat**. Mit jedem weiteren aktiven Konto steigen die Kosten ein bisschen. Wenn es dir auch wichtig ist, dass wir PostEulen auch zukünftig anbieten können, kannst du uns [hier](https://ko-fi.com/posteulen) mit einer Spende unterstützen. **Jede Spende hilft, PostEulen weiterhin online und für alle frei zugänglich zu halten.** Danke!

---

## Teil 2: Für alle, die selbst einen Eulenschlag betreiben möchten

Du willst deine eigene Eulerei aufmachen? Sehr gern. Diese Anleitung erklärt Schritt für Schritt, wie PostEulen auf einem eigenen Server (VPS) mit **Debian 13** per HTTPS läuft. Sie ist für Einsteiger geschrieben; jeder Schritt der Skripte ist erklärt, damit man ihn notfalls auch von Hand ausführen kann. Eulen sind nicht im Lieferumfang enthalten, die erzeugt die Software.

> **Für Paranoide (im besten Sinne):** Du musst diesem Repository nicht vertrauen. Du kannst PostEulen jederzeit selbst neu entwickeln – mit oder ohne KI. Alles, was du dafür brauchst, sind [`PROMPT.md`](PROMPT.md) (der Bauauftrag), [`SPEC.md`](SPEC.md) (die Spezifikation) und der Bilderordner [`images/`](images/). Unter uns: In der `SPEC.md` steckt eigentlich die Essenz der kompletten geistigen Arbeit und der diversen Tests, die in dieses Projekt geflossen sind – der Code ist im Grunde nur ihre fleißigste Übersetzung. Eine nach der SPEC gebaute Instanz bleibt mit den Daten dieser hier verträglich (SPEC Anhang L).

Die Skripte sprechen Deutsch; Adminpanel und Bots-Kontrollzentrum lassen sich oben rechts auf Englisch umschalten. Die Befehle unten sind in jeder Sprache dieselben.

Stand: **Version 3.3.5** – Neue Briefe sind **quantensicher** verschlossen, sobald beide Seiten die App einmal geöffnet haben; **Adminpanel und Kontrollzentrum** laufen als eigener Dienst mit eigenen Zugängen; im Eulenbasar darf man sich **irgendein Küken** wünschen. Alle Abhängigkeiten sind auf dem neuesten zulässigen Stand. Eine Migration; was Betreiber beachten sollten (einmal neu anmelden, eine zusätzliche Sicherungsdatei), steht in [CHANGELOG.md](CHANGELOG.md) unter „Hinweise für Betreiber“.

**Kurzfassung**

1. Server und Domain vorbereiten ([Abschnitt 1](#1-voraussetzungen)).
2. Ein Befehl installiert alles ([Abschnitt 2](#2-installation-mit-einem-befehl)).
3. Geheimnis-Datei und Backup-Schlüssel außerhalb des Servers sichern ([Abschnitte 2](#2-installation-mit-einem-befehl) und [5](#5-sicherungen-backups-und-wiederherstellung)).
4. Im Adminpanel Passwort ändern, Registrierung öffnen, Key eines KI-Anbieters eintragen ([Abschnitt 3](#3-erster-login-im-adminpanel)).
5. Datenschutzerklärung und Impressum an die eigene Instanz anpassen ([Abschnitt 9](#9-datenschutzerklärung-und-impressum)).

### 1. Voraussetzungen

- Ein VPS mit frisch installiertem Debian 13, mit Intel/AMD-Prozessor (amd64) oder ARM-Prozessor (arm64) – welche Fassung passt, erkennt das Skript selbst; alles, was PostEulen braucht, gibt es für beide. Mindestens 1 GB Arbeitsspeicher (2 GB empfohlen), 1 CPU-Kern, 10 GB Speicher empfohlen (das Skript bricht erst unter 4 GB freiem Speicher ab). Bei weniger als 2 GB Arbeitsspeicher legt das Skript nach Rückfrage eine Swap-Datei an, damit der Build nicht abbricht. PostEulen ist ausdrücklich für kleine vServer mit 1 GB Arbeitsspeicher und 20 GB Festplatte gedacht: Die Software selbst belegt dauerhaft nur etwa 0,5 GB (zwei gebaute Versionen), dazu kommen Datenbank und Sicherungen. Während eines Updates braucht sie kurzzeitig etwa 4 GB mehr (die Bildquellen werden für den Bau geladen und danach wieder gelöscht).
- Eine eigene Domain, z. B. `posteulen.de`.
- Drei DNS-Einträge (A für IPv4 und – wenn der Server eine IPv6-Adresse hat – AAAA für IPv6), die auf die Adresse des Servers zeigen, dazu optional `www`:

  ```
  posteulen.de        →  IP des Servers
  admin.posteulen.de  →  IP des Servers
  bots.posteulen.de   →  IP des Servers   (Bots-Kontrollzentrum)
  www.posteulen.de    →  IP des Servers   (optional: leitet auf posteulen.de um)
  ```

  Ohne diese Einträge kann Caddy keine HTTPS-Zertifikate von Let's Encrypt bekommen. Hat der Server IPv4 **und** IPv6, gehören zu jedem Namen ein A- **und** ein AAAA-Eintrag – sonst meldet das Skript es deutlich. Für das Tor-Netz braucht es keinen DNS-Eintrag und keinen offenen Port: Die Onion-Adresse richtet das Skript selbst ein.
- SSH-Zugang zum Server, am besten mit einem SSH-Schlüssel statt Passwort. Den Schlüssel hinterlegt man auf dem eigenen Rechner mit `ssh-copy-id benutzer@server`. Erst dann bietet das Installations-Skript an, die Anmeldung per Passwort abzuschalten.
- Für die Bots ein API-Key von OpenAI (<https://platform.openai.com>) oder OpenRouter (<https://openrouter.ai>). Ohne Key läuft alles andere, nur antworten die Bots nicht – der Erklärbär schreibt dann bloß seine festen Briefe, die anderen Bots ihre geplanten Briefe unverändert.

### 2. Installation mit einem Befehl

Auf dem Server als normaler Benutzer mit sudo-Rechten (oder als root):

```bash
sudo apt update && sudo apt install -y git
git clone --depth=1 --filter=blob:none --sparse https://github.com/diplomendstadium/posteulen.git posteulen
git -C posteulen sparse-checkout set deploy
sudo ./posteulen/deploy/install.sh --domain posteulen.de
```

Der Klon ist absichtlich klein: Er enthält nur die Installationsskripte und die Textdateien im Hauptordner (rund 2 MB), keine Bilder und keine Geschichte. Die eigentliche Version lädt das Skript selbst – nur sie, ohne Geschichte – und löscht den Download nach dem Bau wieder. Den Ordner `posteulen` kann man nach der Installation löschen.

Das Skript fragt nur das Nötigste. Alle Fragen lassen sich auch per Parameter beantworten (Übersicht: `sudo ./posteulen/deploy/install.sh --help`). Es macht Folgendes:

1. Es prüft das System: Debian 13, root-Rechte, Architektur, Arbeitsspeicher, freien Speicher, ob die Ports 80 und 443 frei sind und ob die DNS-Einträge auf diesen Server zeigen (bei Abweichung nur eine Warnung).
2. Es richtet zwei Paketquellen mit geprüften Signaturschlüsseln ein: Node.js 26 (NodeSource) und Caddy (offizielle Caddy-Quelle). So kommen auch deren Sicherheitsupdates über apt. Tor kommt direkt aus Debian (mit den normalen Debian-Sicherheitsupdates). Die Fingerabdrücke der Schlüssel stehen fest im Skript (`deploy/lib.sh`); passt einer nicht, bricht das Skript ab.
3. Grundabsicherung:
   - Firewall (ufw): nur 22/tcp (SSH), 80/tcp, 443/tcp und 443/udp (HTTP/3) sind offen – für IPv4 und IPv6 (bei jeder Installation und jedem Update abgeglichen).
   - Automatische Sicherheitsupdates (unattended-upgrades), auch für Node.js und Caddy; betroffene Dienste werden danach automatisch neu gestartet (needrestart).
   - SSH nur noch mit Schlüssel: nur nach Rückfrage und nur, wenn für den angemeldeten Benutzer bereits ein Schlüssel hinterlegt ist (Schutz vor Aussperren). Die Einstellung steht in `/etc/ssh/sshd_config.d/00-posteulen.conf`, damit keine andere Datei sie überstimmt; das Skript prüft mit `sshd -T`, dass sie wirklich gilt.
   - Schutz gegen Zugriffe beim Serveranbieter: Den QEMU-Gastagenten (`qemu-guest-agent`) entfernt und sperrt es – über ihn könnte der Anbieter im laufenden Server Befehle ausführen, Dateien lesen und Passwörter setzen. cloud-init schaltet es nach der Einrichtung ab (`/etc/cloud/cloud-init.disabled`), damit der Server beim Start keine Einstellungen oder SSH-Schlüssel mehr vom Anbieter übernimmt. Beides nur, wenn es das auf dem Server gibt (ein Raspberry Pi oder ein eigener Rechner hat meist keins von beiden), und bei jedem Update erneut. Die Funktion „Root-Passwort zurücksetzen“ in der Konsole des Anbieters wirkt danach nicht mehr. Braucht ein Umzug oder eine Vergrößerung der Festplatte über das Kundenmenü des Anbieters cloud-init einmal wieder: `sudo rm /etc/cloud/cloud-init.disabled` und neu starten (das nächste Update schaltet es wieder ab). Gegen einen Anbieter mit vollem Zugriff auf die Hardware schützt das nicht vollständig – es macht ihm den Zugriff nur deutlich schwerer.
4. Es legt den Systembenutzer `posteulen` und diese Verzeichnisse an:

   | Pfad | Inhalt |
   |---|---|
   | `/opt/posteulen/releases/…` | gebaute Versionen: die laufende und die vorige (für den Rückfall); nur, was der Betrieb braucht |
   | `/opt/posteulen/staging` | Arbeitsplatz während Installation und Update (danach leer) |
   | `/opt/posteulen/current` | Verweis auf die laufende Version |
   | `/var/lib/posteulen` | Spieldatenbank (nur für die beiden Dienste lesbar) und Messwerte für das Server-Dashboard |
   | `/var/lib/posteulen-panel` | Zugänge und Schalter von Adminpanel und Kontrollzentrum – für den Dienst der App unerreichbar |
   | `/var/lib/posteulen-status` | Ergebnisse der Prüfungen als root (Updates, osv.dev, Einbruchsspuren); die Dienste dürfen sie nur lesen |
   | `/run/posteulen`, `/run/posteulen-panel` | Unix-Sockets von App und Verwaltung – öffnen kann sie nur Caddy (Gruppe `posteulen-web`) |
   | `/var/backups/posteulen` | verschlüsselte Sicherungen; darunter `snapshots/` mit den Momentaufnahmen für den Rückfall (nur root) |
   | `/etc/posteulen` | Konfiguration und Geheimnis-Datei |
   | `/etc/posteulen/local` | eigene Anpassungen (werden nie überschrieben) |
   | `/etc/posteulen/onion`, `onion-admin`, `onion-bots` | Schlüssel der Onion-Adressen von App, Adminpanel und Kontrollzentrum (werden nie überschrieben) |

   Dann holt es die gewünschte Version (Standard: die neueste) in ein vorübergehendes Git-Repository, prüft die **Signatur** der Version (siehe [Abschnitt 6](#6-updates)) und zeigt den Fingerabdruck des Signaturschlüssels an.

   Dann baut es die Software in `/opt/posteulen/staging` und verschiebt erst den fertigen Bau nach `releases/` – ohne die Bildquellen (`images/`, rund 2,6 GB), aus denen der Bau die Bilder für die Website erzeugt; das vorübergehende Repository ist da schon gelöscht. Danach erzeugt es einmalig die Geheimnis-Datei `/etc/posteulen/secrets.json`, legt die Datenbank an, richtet den Onion-Dienst ein (siehe [Abschnitt 3b](#3b-das-tor-netz)) und schreibt die Caddyfile (mit `www.posteulen.de` als Weiterleitung, wenn `www` im DNS auf den Server zeigt), den gehärteten systemd-Dienst `posteulen` und den Sicherungs-Timer.
5. Es startet alles und prüft über HTTPS, dass Website, Adminpanel, Health-Endpunkt und Sicherheits-Header funktionieren. Es prüft außerdem jeden Hostnamen über **jede** IPv4- und IPv6-Adresse des Servers mit gültigem Zertifikat und vergleicht die A- und AAAA-Einträge mit den Adressen des Servers. Fehlt ein Zertifikat (etwa nach einem neu angelegten AAAA-Eintrag), stößt es Caddy an, es zu holen; was dann noch fehlt, meldet es als Warnung. Hast du dem Server später eine IPv6-Adresse und die passenden AAAA-Einträge gegeben, genügt also das nächste Update oder ein erneuter Lauf von `install.sh`. Es prüft auch `www.posteulen.de` (falls im DNS) und meldet, wenn einem Namen der A- oder AAAA-Eintrag fehlt, obwohl der Server eine öffentliche IPv4- bzw. IPv6-Adresse hat. Danach prüft es die Onion-Adresse lokal und einmal über das Tor-Netz.
6. Am Ende zeigt es eine Zusammenfassung (mit den Onion-Adressen) und einen großen Hinweis zur Sicherung. **Alles, was nicht stimmt, aber den Betrieb nicht verhindert** (DNS, IPv4/IPv6, www, Tor), steht zum Schluss noch einmal gesammelt in einem gelben Kasten „ACHTUNG – bitte prüfen“. Die Installation läuft trotzdem zu Ende. Wer `www` erst später im DNS einträgt: danach `sudo /opt/posteulen/current/deploy/configure.sh` ausführen.

> [!CAUTION]
> **Die Datei `/etc/posteulen/secrets.json` sofort außerhalb des Servers sichern** (z. B. per scp auf den eigenen Rechner und dort verschlüsselt aufbewahren):
>
> ```bash
> scp root@posteulen.de:/etc/posteulen/secrets.json ./posteulen-secrets.json
> ```
>
> **OHNE DIESE DATEI KANN SICH NACH EINEM SERVERAUSFALL NIEMAND MEHR ANMELDEN.** Sie enthält unter anderem den geheimen Schlüssel für die Anmeldung (OPAQUE). Die Datenbank allein nützt ohne sie nichts – das ist Absicht: Wer nur die Datenbank stiehlt, kann damit keine Passwörter durchprobieren.

Das Skript darf beliebig oft erneut ausgeführt werden. Es repariert oder ergänzt dann, ändert aber nie Geheimnis-Datei, Datenbank, Sicherungen oder Dateien in `/etc/posteulen/local`.

Testmodus (z. B. in einer VM ohne öffentliche Domain): `--test-mode` verwendet lokale Zertifikate von Caddy statt Let's Encrypt und überspringt die DNS-Prüfung.

### 3. Erster Login im Adminpanel

- Am Ende der Installation (bzw. des Updates, mit dem das Adminpanel dazukam) steht einmalig das Admin-Erstpasswort. Damit unter `https://admin.posteulen.de` anmelden.
- Beim ersten Login muss es geändert werden (mindestens 15 Zeichen; unter dem Feld steht ein Vorschlag aus vier Wörtern); vorher geht nichts anderes. Nach 10 Minuten ohne Aktivität meldet das Adminpanel dich ab, und eine neue Anmeldung beendet alle anderen Sitzungen des Adminpanels. Neue Passwörter prüft es wie die App: Allerwelts-Passwörter und Muster wie `123456789012345` lehnt es ab.
- Ganz oben steht **„Server der Instanz“**: drei bunte Ringe – je voller, desto höher die Last, von Grün bis Rot – für den Prozessor (alle Kerne zusammen) und den Arbeitsspeicher im Durchschnitt der letzten 7 Tage sowie die Belegung der Festplatte mit den Spieldaten. Die Werte sind bewusst grob: Ein kleiner systemd-Timer (`posteulen-stats.timer`) schreibt alle 10 Minuten eine Zeile nach `/var/lib/posteulen/server-load`; er läuft als Dienstbenutzer, ohne Netz, und braucht praktisch keine Ressourcen. Nach einer frischen Installation oder dem Update erscheinen Prozessor und Arbeitsspeicher nach 10 bis 20 Minuten; bis 7 Tage voll sind, steht dabei, seit wann gemessen wird. Kontrolle auf dem Server: `systemctl list-timers posteulen-stats.timer`.
  - Darunter: **Laufzeit** seit dem letzten Neustart, **wartende Updates** für Debian (Zahl der Pakete, „Debian verlangt einen Neustart“) und für PostEulen (neuere Version verfügbar?). Das prüft stündlich der Zeitgeber `posteulen-check.timer` (als root, weil `apt-get update` die Paketlisten schreibt; das Ergebnis liegt in `/var/lib/posteulen-status`, wo der Dienst es nur lesen kann).
  - **Automatische Updates:** Schalter (Standard an) und das Ergebnis der letzten Nacht – siehe [Abschnitt 6](#6-updates).
  - **Bekannte Sicherheitslücken (osv.dev):** Einmal am Tag (`posteulen-osv.timer`, früher Morgen UTC) fragt der Server die öffentliche Schwachstellen-Datenbank [osv.dev](https://osv.dev) (betrieben von Google), ob die npm-Pakete der installierten Version bekannte Lücken haben. osv.dev erfährt dabei die Adresse des Servers und die Paketnamen mit Versionen – nichts über Nutzer oder Inhalte. Das Panel zeigt das Ergebnis mit Link je Fund; neue Funde stehen zusätzlich im Fehlerprotokoll. Ein fehlgeschlagener Abgleich ist nie eine Entwarnung. Mit dem Schalter „Täglicher Abgleich mit osv.dev“ lässt er sich abschalten (dann steht dort „nicht geprüft“). Die Abhängigkeiten prüft außerdem `npm audit` bei jeder Veröffentlichung – der tägliche Abgleich fängt Lücken, die erst nach dem Release bekannt werden.
  - **Spuren eines Einbruchs:** Einmal am Tag (`posteulen-ioc.timer`, früher Morgen UTC, als root ohne Netz und mit niedrigster Priorität) vergleicht der Server sich mit seinem **Grundzustand** – dem Stand beim ersten Lauf nach dem Update: neue offene Ports, ausführbare Dateien oder laufende Programme in temporären Ordnern, neue Konten mit Root-Rechten oder Anmelde-Shell, geänderte SSH-Schlüssel, SSH- oder sudo-Konfiguration, Autostart (systemd, cron) außerhalb von Paketen, veränderte Dateien im PostEulen-Release und in Debian-Paketen (`dpkg --verify`). Neue Funde stehen im Fehlerprotokoll und im Panel. Stammt ein Fund von dir oder einem Update, übernimmst du ihn mit **„Ist in Ordnung“** in den Grundzustand – sonst den Server sofort genauer untersuchen. Den ersten Grundzustand nimmt schon die Installation auf; ändern kann ihn nur root (`/var/lib/posteulen-ioc`), und jedes „Ist in Ordnung“ steht im Journal. Keine Spielerdaten.
  - **Öffentliche Blocklisten:** Einmal am Tag (`posteulen-blocklists.timer`, früher Morgen UTC) prüft der Server, ob seine Domain (mit `www`, `admin`, `bots`) oder seine öffentlichen Adressen auf großen Blocklisten stehen: Spamhaus ZEN und DBL, SpamCop, UCEPROTECT, PSBL, Mailspike, SURBL, URIBL (per DNS) sowie StevenBlack, HaGeZi Pro und OISD (Werbung und Tracking, als Download, zusammen ca. 12 MB, danach gelöscht). Eine Listung steht auch im Fehlerprotokoll. „Nicht prüfbar“ heißt meist, dass der Server einen großen öffentlichen DNS-Resolver nutzt, den z. B. Spamhaus nicht beantwortet. Auf einer Instanz nur im Tor-Netz entfällt die Prüfung.
- Registrierungsmodus wählen: „geschlossen“ (Standard), „nur mit Einladungscode“ oder „offen für alle“. Einladungscodes sind 48 Stunden gültig, einmal verwendbar und werden nur beim Erzeugen angezeigt.
- Das Fehlerprotokoll zeigt verständliche Einträge (ohne persönliche Daten), 30 Tage nach dem letzten Auftreten. Kann ein Gerät einen Brief nicht öffnen, steht hier die konkrete technische Ursache (die Nutzer sehen nur, dass der Brief verloren bzw. nass geworden ist). Kommt dieselbe Meldung innerhalb einer Stunde wieder, zählt der Eintrag hoch („23× · zuletzt …“) und gilt wieder als ungelesen, statt die Liste zu fluten. Spieler können zu einem Brief, den ihr Gerät nicht anzeigen kann, freiwillig einen **Fehlerbericht** schicken – nur technische Angaben aus einer festen Liste, nie Inhalte, Namen oder Kennungen; sie sehen vorher jeden Wert. Solche Einträge tragen „mit Fehlerbericht“, zeigen beide Seiten eines Briefs nebeneinander mit markierten Unterschieden und vorsichtigen Hinweisen auf mögliche Ursachen, lassen sich einzeln kopieren oder als JSON speichern und werden nach 30 Tagen gelöscht. „Alle Fehlermeldungen kopieren“ legt das ganze Protokoll als Text in die Zwischenablage.
- Statistik: erstellte, vorhandene und aktive Konten sowie Briefe (nur Tageszähler). Einige dieser Zahlen – Konten insgesamt und vorhanden, aktive Konten, Briefe und die Summe der Eulen in Spielerbesitz – stehen auch öffentlich ganz unten auf der Startseite unter „Über diese Instanz“ (höchstens alle 10 Minuten neu gezählt).
- Nachrichten der Nutzer (ganz unten): Nutzer können aus den Einstellungen einmal am Tag eine kurze Nachricht (300 Zeichen) an den Admin schicken – für Probleme und Ideen. Sie sind nicht verschlüsselt, kommen ohne Absender an und werden nach 90 Tagen gelöscht.
- Gutscheine: für Gold (0,1 bis 100), eine Eule (Art wählbar oder zufällig, erwachsen oder als Küken) oder 1 bis 50 Eulenkekse, Leckerlis bzw. Mehlwürmer für den Beutel des Spielers, einmal einlösbar, 90 Tage gültig. Der Code wird nur beim Erzeugen angezeigt; Nutzer lösen ihn in den Einstellungen der App ein. Wer einen Gutschein eingelöst hat, speichert PostEulen nicht.
- Sonderstatus für Spieler: Nutzername eintippen, dauerhaft oder befristet bis zu einem frei gewählten Zeitpunkt. Der Spieler hat dann unbegrenzt Gold (oben steht „∞ Gold“) und darf Gold und Eulen ohne die üblichen Grenzen verschenken und im Eulenbasar tauschen (keine Zwei-Wochen-Regel, kein Mindestrest von 10 Gold, beim Kaufen keine Höchstzahl eigener Eulen – sonst so viele, wie es Arten gibt, derzeit 23; eine Eule trägt weiter höchstens 20 Gold). Sein gewohnter Kontostand bleibt unberührt und gilt nach dem Ende wieder. Beim Erteilen und beim Ende bekommt er eine Systemnachricht; die Liste zeigt alle, die den Status gerade haben, jeder lässt sich sofort widerrufen.
- **Admin-Info per Systemnachricht** (unter dem Sonderstatus): Bis zu drei Spieler, denen du vertraust, bekommen Neuigkeiten aus dem Adminpanel als Systemnachricht – ohne Push: jeden neuen Eintrag im Fehlerprotokoll (also auch Blocklisten, Sicherheitslücken, Speicherplatz, Tor und automatische Updates) mit allen Einzelheiten, jede Nachricht der Nutzer mit Text (ohne Absender), eine Stunde vor jedem Event des Bots-Kontrollzentrums, was es enthält (Brief, Geschenk, Umzug), und jeden Montag einen Wochenbericht mit den Zahlen des Panels. Dauerhaft oder befristet; Beginn und Ende erfahren die Spieler in einer Systemnachricht („Post aus dem Eulenturm“, „Abschied aus dem Eulenturm“). Die Nachrichten verschwinden nach 90 Tagen und sofort, wenn der Zugang endet. Gib die Admin-Info nur Menschen, denen du die Inhalte anvertrauen würdest – sie lesen dann auch die Nachrichten der Nutzer.
- Löschfrist bei Inaktivität: Standard 180 Tage, mindestens 60. Betroffene werden 30 Tage vorher gewarnt; auch eine Verkürzung löscht niemanden ohne diese Warnung.
- Rundnachricht: erscheint im Systemchat aller Konten, mit Benachrichtigung. Die Liste der gesendeten Rundnachrichten behält jeden Eintrag 180 Tage.
- Banner: ein kurzer Hinweis mit Beginn und Ende (höchstens 90 Tage), Deutsch und optional Englisch, erscheint oben in der App bei allen Konten – auch bei Konten, die erst danach entstehen. Nutzer können ihn mit ✕ ausblenden.
- **KI-Einstellungen** (Bots): OpenAI und OpenRouter nebeneinander, je mit eigenem API-Key (verschlüsselt gespeichert, nie wieder angezeigt, einzeln änderbar und löschbar), durchsuchbarer Modellliste (lädt von selbst; Modell auch von Hand eintragbar) und „Verbindung testen“. Ein **aktiver Anbieter** gilt für alle KI-Funktionen; auf Wunsch springt bei einem Fehler einmal der andere ein. Bei OpenRouter ist **Zero Data Retention** standardmäßig an: Anfragen gehen nur an Anbieter, die nichts speichern – Modelle ohne solchen Anbieter werden deutlich gewarnt und schlagen fehl, statt die Einstellung zu umgehen. Zwei Tageslimits gelten für beide zusammen (Erklärbär, Standard 200 Aufrufe; alle anderen Bots, Standard 500). Ohne Key schreiben die Bots ihre festen Briefe, beantworten aber nichts; wartende Antworten werden nach dem Eintragen sofort nachgeholt. Der Server braucht ausgehende Verbindungen zu `api.openai.com` bzw. `openrouter.ai` (Port 443). Briefe an Bots liegen auf dem Server unverschlüsselt (für dich lesbar) und gehen samt Filterdurchlauf an den aktiven Anbieter; das steht so auch in der Datenschutzerklärung und der Hilfe der App.
- **Zwei-Faktor-Anmeldung** (unter dem Passwort): mit einer App wie KeePassXC; beim Einschalten QR-Code, erster Code und zehn Notfallcodes (nur einmal angezeigt). Danach verlangt jede Anmeldung und jeder Passwortwechsel einen Code.
- Adminpasswort vergessen oder App und Notfallcodes verloren? Auf dem Server erzeugt `sudo posteulen-cli admin-reset` ein neues Erstpasswort, schaltet die Zwei-Faktor-Anmeldung des Adminpanels aus und meldet alle Admin-Sitzungen ab. Nutzerdaten bleiben unberührt.
- **Speicherplatz für die Datenbank** (gleich unter „Server der Instanz“): Die Datenbank darf die Festplatte nie ganz füllen. Sind auf ihrer Partition höchstens **3 GB** frei (Schranke), können Spieler keine Briefe und keine Nachricht an den Admin schicken, eine offene Registrierung geht nur noch mit Einladungscode, und alle sehen oben in der App: „Im Eulenturm wird der Platz knapp …“. Schon ab **4 GB** frei (Warnschwelle) steht ein Hinweis im Fehlerprotokoll. Erst wenn wieder mehr als 4 GB frei sind, ist alles von selbst wie vorher. Beide Werte lassen sich hier ändern (in halben Gigabyte). Gemessen wird höchstens einmal pro Minute, wenn der Server es wissen muss.
- Oben rechts schaltet ein Knopf das Adminpanel auf Englisch um.

### 3a. Das Bots-Kontrollzentrum

Unter `https://bots.posteulen.de` legst du Brieffiguren für alle Spieler an. Es ist vom Adminpanel völlig getrennt: eigene Adresse, eigenes Passwort, eigene Sitzungen.

- **Erstpasswort:** steht einmalig am Ende der Installation bzw. des ersten Updates auf 0.8 („Erstpasswort des Bots-Kontrollzentrums“). Beim ersten Login muss es geändert werden. Spätere Updates lassen es in Ruhe. Vergessen? `sudo posteulen-cli bots-reset` (setzt auch die Zwei-Faktor-Anmeldung des Kontrollzentrums zurück).
- **Zwei-Faktor-Anmeldung:** ganz unten in der Übersicht, wie im Adminpanel.
- **Abmeldung** nach 12 Stunden ohne Aktivität; eine neue Anmeldung beendet alle anderen Sitzungen. Auch das Kontrollzentrum lässt sich auf Englisch umschalten. Die Bots antworten jedem Spieler in der Sprache seines Kontos.
- **Ein Bot entsteht als leerer Entwurf:** Name (3 bis 30 Zeichen, eindeutig, auch gegenüber Spielern), Charakter und Hintergrund (bis 16.000 Zeichen, bekommt die KI), Wohnort irgendwo auf Land in der Welt, Eule (eine eigene mit Art, Name und Geschlecht – jeder Spieler bekommt eine eigene Ausgabe davon – oder zufällige Leiheulen), Motivation der Eulen (0,5 bis 20; mit 20 schaffen sie auch andere Kontinente), Rast beim Spieler und ob Spieler auch mit eigenen Eulen schreiben dürfen. Erst nach dem ausdrücklichen Aktivieren macht er mit; Pausieren stoppt neue Briefe.
- **Geplante Events:** ein Zeitpunkt, dazu ein Umzug und/oder ein Brief an alle (vier Fassungen: Erstkontakt und Folgebrief, je Deutsch und Englisch; bis zu zwei Bilder, je bis 5 MB – sie verlieren beim Hochladen und beim Import automatisch alle Metadaten wie Kameramodell und Ort) und/oder ein Geschenk (Gold, eine Eule – eine oder mehrere Arten, erwachsen oder als Küken, benannt vom Spieler, aus der Standardliste oder aus einer eigenen Namensliste, bei zwei oder drei Arten mit eigenen Brieftexten je Art; immer mit Brief – oder – nur mit Brief – 1 bis 10 Eulenkekse, Leckerlis bzw. Mehlwürmer für den Beutel der Spieler). Vor dem Speichern gibt es eine Vorschau und einen Test der KI-Anpassung mit einem ausgedachten Spielerbrief (verschickt nichts; er nimmt wie im echten Betrieb den Folgebrief und den Brief des vorigen Events als Verlauf). Zu jedem Event steht, wann der erste und wann der letzte Spieler die Eule bekommt – vorher geschätzt („ca.“), danach die echten Zeiten. Schreibt ein Spieler zurück, passt die KI den nächsten geplanten Brief (den Folgebrief) für ihn an und kennt dabei die letzten 15 Briefe eures Briefwechsels (ältere als Zusammenfassung); nur wenn vier Wochen lang nichts geplant ist, antwortet der Bot nach zwei Stunden direkt. Fällt die KI aus, geht der geplante Brief trotzdem unverändert. **Nur eine Fassung ausgefüllt?** Dann fragt das Kontrollzentrum beim Speichern, ob sie für alle vier Felder gelten soll; mit funktionierendem KI-Zugang übersetzt es sie dabei in die andere Sprache (zählt im Tageslimit der Bots). **Vorfilter:** Jeder Brief eines Spielers geht zuerst allein an die KI, die nur die Sätze und Absätze über Drogen, Sexualität und Gewalt herausstreicht; nur diese Fassung sieht der Bot danach (auch im Verlauf). Bleibt nichts übrig, antwortet er nicht darauf. Jede Bereinigung zählt im Tageslimit der Bots; der Test im Kontrollzentrum bereinigt ebenfalls.
- **Vergangene Events** stehen im Archiv mit Zahlen (abgeschickt, zugestellt, gelesen, Antworten). Die Übersicht zeigt diese Zahlen je Bot (insgesamt und 30 Tage) und eine Weltkarte mit allen Bot-Eulen unterwegs – ohne Namen; eine rastende Eule steht nur auf ein ganzes Grad genau (rund 100 km) da, damit sich kein Wohnort eines Spielers ablesen lässt. Die Karte bedient sich wie die im Spiel (ziehen, Mausrad, zwei Finger, Knöpfe), passt ins Fenster (ganz herausgezoomt scrollt das Mausrad die Seite weiter), hat eine Legende (blauer Kreis: fliegt hin, grünes Quadrat: rastet, orangefarbenes Dreieck: fliegt zurück, Raute: Wohnort) und wird alle 5 Minuten aktualisiert. Verschickte Events werden 36 Monate nach dem Versand mit ihren Zustellungen und nicht mehr genutzten Bildern endgültig gelöscht (die Statistik je Bot bleibt).
- **Gelaufene Events ändern oder löschen:** Unter „Vergangene Events“ lassen sich bei einem Event, das schon lief, noch **Texte, Bilder und Kontext** ändern. Das erreicht nur Briefe, die noch niemand gelesen hat; Briefe, die die KI persönlich angepasst hatte, passt sie mit dem neuen Text noch einmal an. Weil das viele KI-Aufrufe auslösen kann, fragt das Kontrollzentrum vor dem Speichern noch einmal nach seinem Passwort (und gegebenenfalls dem Code). **„Endgültig löschen“** entfernt das Event nach einer deutlichen Warnung und erneuter Eingabe des Passworts (bei eingeschalteter Zwei-Faktor-Anmeldung mit Code) restlos: alle seine Briefe, Bot-Eulen, die noch unterwegs sind oder rasten, die Antworten der Spieler darauf und die spontanen Antworten des Bots. Eulen von Spielern, die eine solche Antwort tragen, kehren um. Geschenke, die schon angekommen sind, bleiben bei den Spielern. Alle Uhrzeiten im Kontrollzentrum und im Adminpanel stehen in der Zeitzone deines Geräts.
- **Export und Import** als ZIP-Datei (ganze Bots oder einzelne Events, mit Bildern, ohne Spielerbriefe). Ein Import ergänzt nur – er zeigt vorher Konflikte und schickt nie Vergangenes noch einmal los. Das Format steht in der `SPEC.md`, Anhang S.
- **Löschen** ist endgültig und will den Namen des Bots eingetippt haben. Spieler, die mit ihm Kontakt hatten, bekommen eine Systemnachricht.
- Wer das Passwort hat, kann im Namen der Bots allen schreiben und Gold verschenken – also gut hüten. Wie beim Adminpanel lässt sich der Zugang per `/etc/posteulen/local/bots-*.caddy` zusätzlich auf IP-Bereiche beschränken.

### 3b. Das Tor-Netz

PostEulen ist parallel zur Domain als **Onion-Dienst** erreichbar – dieselbe App mit denselben Konten, Briefen und Spielständen. Adminpanel und Bots-Kontrollzentrum haben jeweils eine **eigene Onion-Adresse** im selben Tor-Dienst. Eingerichtet wird das automatisch bei jeder Installation und jedem Update, auch nachträglich auf älteren Installationen:

- **Tor** kommt als Paket aus Debian und läuft als eigene Instanz `tor@posteulen` (Konfiguration `/etc/tor/instances/posteulen/torrc`, wird bei jedem Update neu geschrieben). Hat PostEulen Tor selbst installiert, schaltet es den sonst mitlaufenden Tor-Client (`tor@default`) ab.
- **Die Onion-Adressen ändern sich nie.** Ihre Schlüssel liegen maßgeblich in `/etc/posteulen/onion` (App), `/etc/posteulen/onion-admin` und `/etc/posteulen/onion-bots` und gehören zu jeder Sicherung (`posteulen-onion-…tar.age`). Erneute Installation, Updates und Rückfälle lassen sie unangetastet; ein neuer Server bekommt mit den zurückgelegten Schlüsseln dieselbe Adresse ([Abschnitt 5](#5-sicherungen-backups-und-wiederherstellung)).
- **Kein HTTPS über Tor – mit Absicht:** Tor verschlüsselt und authentifiziert die Verbindung selbst. Die Onion-Seite spricht deshalb `http://…onion` mit einem Caddy-Listener, der nur auf `127.0.0.1:3005` lauscht; dessen API-Anfragen gehen an einen eigenen, ebenfalls nur lokalen Eingang des Backends (`127.0.0.1:3004`). Adminpanel und Kontrollzentrum ebenso auf `127.0.0.1:3006` bzw. `3007` (API `3008` bzw. `3009`). Eigene Regeln in `/etc/posteulen/local/admin-*.caddy` bzw. `bots-*.caddy` (etwa eine IP-Freigabeliste) gelten auch für deren Onion-Seiten – über Tor sieht Caddy nur `127.0.0.1`, eine Freigabeliste sperrt Tor also aus. Es muss kein Port geöffnet werden.
- **Limits ohne Aussperren:** Über Tor sieht der Server keine einzelnen Besucher. Damit trotzdem niemand alle anderen aussperren kann, verlangt jede Anmeldung über Tor die kleine Rechenaufgabe (das Gerät löst sie von selbst) statt einer gemeinsamen Wartezeit; teure Aktionen angemeldeter Konten zählen je Konto. Nur bei der Registrierung zählen alle Tor-Nutzer zusammen wie eine einzige IP-Adresse (höchstens 5 neue Konten pro Stunde für alle zusammen). Der Schutz vor Passwort-Raten (Wartezeit je Name) ist derselbe wie im Clearnet; für Adminpanel und Kontrollzentrum zählen Fehlversuche über Tor getrennt, damit niemand im Tor-Netz die Anmeldung im Web blockieren kann. Dazu kommen die Schutzmechanismen von Tor selbst (Rechenaufgabe bei Andrang, Begrenzung je Verbindung).
- **Eine Sitzung je Konto** gilt für die ganze Instanz: Wer sich über Tor anmeldet, ist im Clearnet abgemeldet und umgekehrt.
- **Keine Liveansicht über Tor:** Satellitenbilder und Höhendaten kämen von fremden Servern. Die Onion-Seite behält deshalb die strenge Content-Security-Policy ohne Ausnahme, und die App bietet die Liveansicht nur an, wenn der Server bestätigt, dass die Anfrage nicht über Tor kam (`/api/edition` → `viaTor`).
- Auf der Startseite erscheint der Link **„Tor-Netz“**, sobald alles läuft. Die normale Seite sendet dem Tor Browser den Hinweis `Onion-Location`, damit er die Onion-Adresse von selbst anbietet.
- **Abschalten:** Im Adminpanel unter „Tor-Netz (Onion-Dienst)“. Der Schalter stoppt Tor auf dem Server innerhalb weniger Sekunden (auch nach einem Neustart bleibt es aus), entfernt den Link und den Hinweis; die normale Seite läuft weiter. Einschalten stellt alles mit derselben Adresse wieder her. Die Onion-Seiten von Adminpanel und Kontrollzentrum haben dort je einen eigenen Schalter; abgeschaltet antworten sie nicht mehr, und ihr Link unter „Über diese Instanz“ verschwindet.
- **Fehler** von Tor stehen im Fehlerprotokoll des Adminpanels (Komponente „Tor“); die normale Seite läuft immer weiter. Auf dem Server:

  ```bash
  systemctl status tor@posteulen
  journalctl -u tor@posteulen -n 50
  sudo cat /etc/posteulen/onion/hostname      # die Onion-Adresse der App
  sudo cat /etc/posteulen/onion-admin/hostname /etc/posteulen/onion-bots/hostname
  ```

### 3c. Nur im Tor-Netz (ohne Domain)

Für einen Server **ohne Domain, ohne DNS-Einträge und ohne feste IP-Adresse** – etwa eine VM zu Hause oder einen Raspberry Pi mit Debian 13 (arm64) – installierst du PostEulen nur im Tor-Netz:

```bash
sudo ./posteulen/deploy/install.sh --tor-only
```

- **Was anders ist:** keine Domain, keine Zertifikate, keine Seiten im normalen Web. Die App, das Adminpanel und das Bots-Kontrollzentrum gibt es nur unter ihren drei Onion-Adressen (am Ende der Installation angezeigt; im Tor Browser öffnen). Die Firewall öffnet nur SSH – Tor baut seine Verbindungen selbst nach außen auf, du musst am Router nichts freigeben.
- **In der App:** keine Benachrichtigungen (auch keine Hinweise und Anleitungen dazu), im Hintergrund verstreute Zwiebeln statt der Weltkarte. Alles andere ist gleich.
- **Tor ist Pflicht:** Lässt sich Tor bei der Installation nicht einrichten, bricht sie ab. Im Adminpanel gibt es keinen Schalter zum Abschalten.
- **Updates** wie gewohnt mit `sudo posteulen-update` (der Server braucht dafür weiter Internet).
- **Keine Umstellung:** Eine Tor-only-Instanz lässt sich nicht nachträglich auf eine Domain umstellen (und umgekehrt). Wer wechseln will, installiert neu und spielt eine Sicherung ein – mit `posteulen-onion-….tar.age` bleiben sogar die Onion-Adressen.
- Ein Raspberry Pi braucht mindestens 1 GB Arbeitsspeicher; das Skript legt für den Build bei Bedarf eine Swap-Datei an.

### 4. Funktionstest

Im Browser `https://posteulen.de` öffnen, ein Konto anlegen (vorher im Adminpanel die Registrierung öffnen oder einen Einladungscode erzeugen), abmelden und wieder anmelden. Mit einem zweiten Konto koppeln (beide fügen sich im Adressbuch hinzu) und einen Brief schicken – ohne eigene Eule bietet die Eulenwahl direkt eine Leiheule des Tages an (0,1 Gold). Die Eule fliegt in Echtzeit (25 km/h mal Artfaktor): Wohnen beide nah beieinander, ist sie nach Minuten da, sonst nach Stunden. Geduld ist hier ein Feature.

Auf dem Server zeigt `sudo posteulen-cli check`, ob Datenbank und Geheimnis-Datei zusammenpassen.

Bots-Kontrollzentrum: anmelden, einen Bot anlegen, Wohnort und Eule einstellen, aktivieren und ein Event in ein paar Minuten planen – kurz darauf startet seine Eule zu allen Spielern.

### 5. Sicherungen (Backups) und Wiederherstellung

- Jeden Tag um 02:30 UTC sichert ein systemd-Timer die Datenbank: konsistent (auch während des Betriebs) und mit `age` verschlüsselt. Auf dem Server liegt dafür nur der öffentliche Schlüssel (`/etc/posteulen/backup.pub`). Sicherungen werden nach 7 Tagen gelöscht – so verschwinden gelöschte Daten spätestens nach 7 Tagen auch aus den Sicherungen. Sofort sichern: `sudo systemctl start posteulen-backup.service`
- Privater Backup-Schlüssel: Wer bei der Installation `--backup-pubkey age1…` angegeben hat, besitzt ihn bereits. Sonst hat das Skript ihn in `/root/posteulen-backup-schluessel.txt` abgelegt: diese Datei außerhalb des Servers sichern und danach auf dem Server löschen.
- Eine Kopie der Sicherungen gehört außerhalb des Servers, z. B. täglich von einem anderen Rechner abgeholt:

  ```bash
  rsync -a --delete --exclude snapshots/ root@posteulen.de:/var/backups/posteulen/ ./posteulen-backups/
  ```

  Auch dort höchstens 7 Tage aufbewahren (`rsync --delete` erledigt das). Die unverschlüsselten Momentaufnahmen in `snapshots/` bleiben auf dem Server – sie dienen nur dem automatischen Rückfall.
- Geheimnis-Datei und privaten Backup-Schlüssel einmalig separat und sicher aufbewahren.
- Jede Sicherung besteht aus zwei Datenbanken: `posteulen-…sqlite.age` (Spieler, Briefe, Eulen, Bots) und `posteulen-panel-…db.age` (Passwörter, Zwei-Faktor-Anmeldung und Schalter von Adminpanel und Kontrollzentrum). Geht die zweite verloren, ist das kein Drama: `sudo posteulen-cli admin-reset` und `bots-reset` geben neue Erstpasswörter.
- Dazu kommt `posteulen-onion-…tar.age`: die Schlüssel der drei Onion-Adressen, mit demselben Backup-Schlüssel verschlüsselt. Damit behält ein wiederhergestellter Server seine Onion-Adressen.

**Wiederherstellung A – auf demselben Server** (z. B. nach einem Bedienfehler): weiter mit Schritt 2 unten. Die Geheimnis-Datei ist ja noch da.

**Wiederherstellung B – nach einem Totalausfall auf einem neuen Server:** Gebraucht werden die drei Dinge, die außerhalb des Servers gesichert sein sollten: `posteulen-secrets.json`, `posteulen-backup-schluessel.txt` und eine Sicherung (`posteulen-…-taeglich.sqlite.age`, dazu die gleichzeitigen `posteulen-panel-…-taeglich.db.age` und `posteulen-onion-…-taeglich.tar.age`). Alles per scp auf den neuen Server nach `/root` kopieren (dort kann es sonst niemand lesen) und die Befehle unten von dort aus ausführen. Eine Instanz nur im Tor-Netz stellst du genauso wieder her – mit `--tor-only` statt `--domain`.

1. **Vor** der Installation die Geheimnis-Datei zurücklegen. Das Skript übernimmt sie dann (es überschreibt sie nie) und setzt die richtigen Rechte:

   ```bash
   sudo install -d -m 0700 /etc/posteulen
   sudo install -m 0600 posteulen-secrets.json /etc/posteulen/secrets.json
   ```

   Ebenso die Onion-Schlüssel, damit der neue Server dieselben Onion-Adressen bekommt (auf einem frischen Server zuerst `age` installieren):

   ```bash
   sudo apt update && sudo apt install -y age
   sudo age --decrypt --identity posteulen-backup-schluessel.txt posteulen-onion-JJJJMMTTTHHMMSSZ-taeglich.tar.age \
        | sudo tar -x -C /etc/posteulen
   ```

   Dann wie in Abschnitt 2 installieren, aber mit dem bisherigen öffentlichen Backup-Schlüssel. Er steht in der Schlüsseldatei in der Zeile `# public key: age1…`:

   ```bash
   grep 'public key' posteulen-backup-schluessel.txt
   sudo ./posteulen/deploy/install.sh --domain posteulen.de --backup-pubkey age1…
   ```

   Bei einer Tor-only-Instanz: `sudo ./posteulen/deploy/install.sh --tor-only --backup-pubkey age1…`. Die **Erstpasswörter**, die das Skript am Ende zeigt, gelten nur, bis du im nächsten Schritt die Sicherung der Verwaltung einspielst – danach gelten wieder deine alten Passwörter für Adminpanel und Kontrollzentrum (vergessen? `sudo posteulen-cli admin-reset` bzw. `bots-reset`).

   So bleiben auch alle künftigen Sicherungen mit dem bisherigen Schlüssel lesbar.
2. Sicherung entschlüsseln und einspielen. Die entschlüsselte Datei landet dabei nur in `/root`, nie in `/tmp`:

   ```bash
   sudo systemctl stop posteulen
   sudo sh -c 'umask 077; age --decrypt --identity /root/posteulen-backup-schluessel.txt \
        --output /root/restore.sqlite /root/posteulen-JJJJMMTTTHHMMSSZ-taeglich.sqlite.age'
   sudo rm -f /var/lib/posteulen/posteulen.sqlite-wal /var/lib/posteulen/posteulen.sqlite-shm
   sudo install -m 0660 -o posteulen -g posteulen /root/restore.sqlite /var/lib/posteulen/posteulen.sqlite
   sudo rm /root/restore.sqlite
   ```

   Bei B gehören die alten Zugänge der Verwaltung dazu (bei A nur, wenn du auch sie zurückdrehen willst; Sicherungen von vor 3.3.5 haben diese Datei nicht):

   ```bash
   sudo sh -c 'umask 077; age --decrypt --identity /root/posteulen-backup-schluessel.txt \
        --output /root/panel.sqlite /root/posteulen-panel-JJJJMMTTTHHMMSSZ-taeglich.db.age'
   sudo sh -c 'rm -f /var/lib/posteulen-panel/panel.sqlite-*'
   sudo install -m 0600 -o posteulen-panel -g posteulen-panel /root/panel.sqlite /var/lib/posteulen-panel/panel.sqlite
   sudo rm /root/panel.sqlite
   ```

   Bei A liegt die Sicherung in `/var/backups/posteulen/`; den Pfad entsprechend anpassen und den Schlüssel danach wieder vom Server löschen.

3. Prüfen und starten (`migrate` bringt beide Datenbanken auf den Stand der Version; ist nichts zu tun, schadet es nicht):

   ```bash
   sudo posteulen-cli migrate
   sudo posteulen-cli check
   sudo systemctl start posteulen
   ```

   `check` meldet einen Fehler, wenn Geheimnis-Datei und Datenbank nicht zusammengehören.
4. Bei B: Schlüsseldatei, Geheimnis-Datei und Sicherungen in `/root` wieder löschen (`sudo sh -c 'rm /root/posteulen-backup-schluessel.txt /root/posteulen-secrets.json /root/posteulen-*.age'`). Danach mit einem Konto anmelden und einen alten Brief öffnen.

Alles, was nach der verwendeten Sicherung geschah, ist verloren. Nutzer müssen sich neu anmelden, wenn ihre Sitzung nach der Sicherung entstanden ist. Eulen, die laut Sicherung unterwegs waren, landen nach dem Start sofort, wenn ihre Ankunftszeit schon vorbei ist.

Beide Wege (A und B) werden bei jeder Version automatisch in einer Debian-13-VM durchgespielt (`npm run test:vm`).

**Umzug zwischen amd64 und arm64:** Datenbank, Sicherungen und Geheimnis-Datei hängen nicht vom Prozessor ab. Ein Umzug von einem Intel/AMD-Server auf einen ARM-Server (oder umgekehrt) ist deshalb einfach Weg B: auf dem neuen Server installieren, Geheimnis-Datei, Onion-Schlüssel und Sicherung wie oben einspielen. Der VM-Test spielt das auf Wunsch mit einem emulierten arm64-Server in beide Richtungen durch (`POSTEULEN_VM_ARM64=1 npm run test:vm`; wegen der Emulation dauert das viele Stunden).

**Die Bots:** Die tägliche Sicherung legt zusätzlich alle Bots als ZIP-Datei in `/var/backups/posteulen/` ab (`posteulen-bots-…-taeglich.zip`, unverschlüsselt, nur für root lesbar, 7 Tage). Sie enthält nur Einstellungen, Events und Bilder der Bots, keine Briefe von Spielern. Nach einer Wiederherstellung aus der Datenbank-Sicherung sind die Bots ohnehin wieder da. Sollen sie auf einen anderen Server: die Datei im Kontrollzentrum unter „Export und Import“ hochladen oder auf dem Server dorthin legen, wo der Dienstbenutzer sie lesen kann, und einspielen:

```bash
sudo install -m 0600 -o posteulen posteulen-bots-….zip /var/tmp/posteulen-bots.zip
sudo posteulen-cli bots-import --file /var/tmp/posteulen-bots.zip
sudo posteulen-cli bots-import --file /var/tmp/posteulen-bots.zip --apply
sudo rm /var/tmp/posteulen-bots.zip
```

(der erste Import-Befehl zeigt nur, was passieren würde). Neue Bots kommen als Entwurf und müssen einmal aktiviert werden.

### 6. Updates

```bash
sudo posteulen-update --check     # zeigt installierte und verfügbare Version
sudo posteulen-update             # spielt die neueste Version ein
sudo posteulen-update vX.Y.Z      # spielt eine bestimmte, neuere Version ein
```

Ablauf: aufräumen (Reste abgebrochener Läufe, alte Versionen) → neue Version prüfen (Signatur, Versionsnummer – dafür lädt es nur ein paar Kilobyte) → nur diese eine Version laden → deren Update-Schritte ausführen → bauen (die alte Version läuft währenddessen weiter) → verschlüsselte Sicherung → Dienst stoppen → Datenbank-Migrationen → umschalten → Onion-Dienst einrichten bzw. erhalten → starten → Funktionsprüfung (mit Prüfung aller IPv4- und IPv6-Adressen und von `www`, siehe Installation) → Prüfung der Onion-Adresse. Die Ausfallzeit beträgt höchstens wenige Minuten. Versionen dürfen übersprungen werden. Im Terminal zeigt ein **Fortschrittsbalken** („Schritt 5 von 12: Baue die neue Version …“), was gerade passiert; lange Schritte zeigen ein Drehsymbol mit der verstrichenen Zeit – auch auf schwachen Servern sieht man so, dass noch gearbeitet wird. Dasselbe gilt für die Installation. Probleme mit Tor oder DNS lösen nie einen Rückfall aus, sondern stehen am Ende gesammelt im gelben Kasten.

**Automatische Updates jede Nacht:** Nach der täglichen Sicherung (gegen 02:30 UTC) spielt der Server selbst die Updates für Debian und alle Pakete (`apt-get full-upgrade`, ohne Rückfragen, geänderte Konfigurationsdateien bleiben) und für PostEulen (`posteulen-update`, mit Signaturprüfung und automatischem Rückfall wie von Hand) ein. Neu gestartet wird der Server nur, wenn Debian es verlangt (z. B. nach einem neuen Kernel). Schlägt etwas fehl – oder ist die Sicherung gescheitert, dann gibt es gar keine Updates –, steht eine verständliche Meldung im Fehlerprotokoll des Adminpanels; das Ergebnis der letzten Nacht steht unter „Server der Instanz“, wo sich die automatischen Updates auch abschalten lassen. Eine Sicherung von Hand (`sudo systemctl start posteulen-backup`) löst keine Updates aus. Kontrolle auf dem Server: `journalctl -u posteulen-nightly -u posteulen-autoupdate -n 100`.

**Speicherplatz:** Auf dem Server bleibt nach einem Update nur, was der Betrieb braucht: die laufende und die vorige Version (je etwa 250 MB, ohne Bildquellen), keine Git-Kopie, kein Download-Zwischenspeicher. Ein abgebrochener oder fehlgeschlagener Lauf hinterlässt nichts; das nächste Update räumt sonst noch übrige Reste vor dem Bau weg. Bei Installationen, die mit einer Version bis 1.4.0 begonnen haben, löscht das erste erfolgreiche Update auf 1.4.1 außerdem die alte Git-Kopie `/opt/posteulen/repo` (oft mehrere GB) und verkleinert die aufbewahrten Versionen. Nachsehen lässt es sich mit:

```bash
sudo du -xhd1 /opt/posteulen /var/backups/posteulen
```

Frühere Versionen haben ihren npm-Zwischenspeicher unter `/root/.npm` abgelegt. Er wird nicht mehr benutzt; wer dort nichts Eigenes liegen hat, kann ihn mit `sudo rm -rf /root/.npm` löschen.

Nach dem ersten Start einer neuen Version bekommt jedes bestehende Konto einmal eine Systemnachricht, die die Neuerungen in einfachen Worten erklärt (ohne Push-Benachrichtigung). Wer Versionen überspringt, bekommt die Nachrichten aller übersprungenen Versionen. Eine frische Installation verschickt nichts. Die Texte stehen in `shared/src/texts/messages.ts` (Deutsch und Englisch); zu jeder neuen Version gehört dort ein neuer Eintrag. Die Nachricht erscheint in der Sprache, die der Nutzer gerade eingestellt hat.

Außerdem bekommt jedes Konto alle fünf Wochen nach der Registrierung eine freundliche Bitte um eine freiwillige Spende an das Projekt ([ko-fi.com/posteulen](https://ko-fi.com/posteulen)), drei Texte reihum. Das gehört zum Projekt und ist auf jeder Instanz gleich.

**Signaturprüfung:** Jede Version ist ein vom Projektverantwortlichen signiertes Git-Tag. Als „neueste Version“ gilt nur das neueste Tag mit gültiger Signatur; auch `--check` zeigt erst nach der Prüfung, was eine Version mitbringt. `install.sh` und `posteulen-update` prüfen diese Signatur **immer** gegen die Schlüssel in `deploy/allowed_signers` (beim Update die Datei der installierten Version) und auch, dass der im Tag eingetragene Name stimmt. Ist die Signatur ungültig oder fehlt sie, bricht das Skript ab, bevor irgendetwas gebaut wird. Der Fingerabdruck des Schlüssels für die offiziellen Versionen lautet:

```text
SHA256:DK6nxysu5WxUkUOh95H7zuizbvoKmk6ZGF+idXa1Mmo
```

Nur für eigene, bewusst unsignierte Stände (z. B. ein Fork mit eigenen Tags) lässt sich die Prüfung mit `--no-verify-tags` abschalten; wer selbst signiert, trägt stattdessen den eigenen öffentlichen Schlüssel in `deploy/allowed_signers` ein.

**Kein Rückschritt:** `posteulen-update` spielt keine Version ein, die älter ist als die installierte – auch dann nicht, wenn sie echt signiert ist. Ein altes Tag enthält inzwischen behobene Lücken; wer das Repository manipuliert, könnte es sonst als „neueste Version“ unterschieben. Der Weg zurück ist `--rollback` (siehe unten); nur wer es wirklich will, erzwingt eine ältere Version mit `--allow-downgrade`.

Wenn ein Update schiefgeht: Das Skript kehrt automatisch zur vorherigen Version zurück und spielt die unmittelbar davor gemachte Momentaufnahme der Datenbank ein. Es erklärt, was passiert ist. Den Fehler bitte mit der Ausgabe von `journalctl -u posteulen -u posteulen-panel -n 100` melden.

Nachträglich zurück zur vorigen Version (alles, was seit dem Update entstanden ist, geht verloren!):

```bash
sudo posteulen-update --rollback
```

Zurück geht es immer nur zur unmittelbar vorigen Version – nur sie wird aufbewahrt. Wer von 1.4.1 oder neuer per `--rollback` auf 1.4.0 oder älter zurückgeht, braucht für das nächste Update wieder die Git-Kopie, die diese alten Versionen erwarten: vorher einmal `sudo git clone <Adresse des Repositorys> /opt/posteulen/repo` ausführen.

Rückfälle lassen die Onion-Adresse unangetastet. Geht es auf eine Version ohne Onion-Dienst zurück, ruht Tor nur, bis das nächste Update ihn mit derselben Adresse wieder startet.

Für den automatischen Rückfall bleibt vor jedem Update zusätzlich eine unverschlüsselte Momentaufnahme in `/var/backups/posteulen/snapshots` (nur für root lesbar, außerhalb der Daten des Dienstes); auch sie wird nach 7 Tagen gelöscht.

### 6a. Wartungsmodus

Für Arbeiten, bei denen niemand stören soll (etwa ein Umzug auf einen anderen Server), gibt es im Adminpanel die Karte **Wartungsmodus**:

- **Planen:** Beginn (oder „Sofort beginnen“), Ende und den Zeitpunkt der Ankündigung (vorgeschlagen 48 Stunden vorher). Höchstens 72 Stunden, höchstens 90 Tage im Voraus; eine geplante Wartung lässt sich ändern und absagen, eine laufende verlängern, verkürzen oder sofort beenden.
- **Ankündigung:** Ab dann sehen alle in der App und im Bots-Kontrollzentrum ein Banner, das sich nicht wegklicken lässt.
- **Während der Wartung:** App und Kontrollzentrum zeigen nur eine Hinweisseite (Hilfe, Datenschutz und Impressum bleiben lesbar), offene Verbindungen werden getrennt, nur das Adminpanel arbeitet. Die Eulenwelt ruht: Was in der Zeit fällig wäre (Landungen, Zustellungen, Events, tägliches Gold), läuft danach in der richtigen Reihenfolge und mit den ursprünglichen Zeiten. Die Tage zählen für alle aktiven Spieler als aktive Tage.
- **Sicherung:** Gleich nach dem Trennen startet `posteulen-maintenance-backup.service` eine Sicherung (`/var/backups/posteulen/posteulen-…-wartung.sqlite.age`); die Karte zeigt, ob sie geklappt hat. Prüfen: `systemctl status posteulen-maintenance-backup.service`.
- Ein normales Update braucht keine Wartung.

### 7. Logs und häufige Fehler

```bash
journalctl -u posteulen -n 100    # App der Spieler
journalctl -u posteulen-panel -n 100 # Adminpanel und Kontrollzentrum
journalctl -u caddy -n 100        # Webserver/HTTPS
journalctl -u tor@posteulen -n 50 # Tor (Onion-Dienst)
journalctl -u posteulen-stats -n 20 # Messwerte des Server-Dashboards
systemctl status posteulen posteulen-panel
```

Starten, anhalten und neu starten musst du immer nur `posteulen`; `posteulen-panel` macht alles mit.

Die Logs enthalten bewusst keine IP-Adressen, keine Namen und keine Inhalte. Die Eulen schweigen ebenfalls.

- „Geheimnis-Datei fehlt“: die gesicherte `secrets.json` zurückspielen ([Abschnitt 5](#5-sicherungen-backups-und-wiederherstellung)).
- „Die Geheimnis-Datei passt nicht zu dieser Datenbank“: falsche `secrets.json` – die zur Datenbank gehörende Datei zurückspielen.
- „Migrationen stehen aus“: `sudo posteulen-cli migrate`
- Kein HTTPS-Zertifikat: DNS-Einträge prüfen ([Abschnitt 1](#1-voraussetzungen)), dann `sudo systemctl restart caddy`.
- Bots antworten nicht: Im Adminpanel unter „KI-Einstellungen“ aktiven Anbieter, Key, Modell und „Verbindung testen“ prüfen (bei OpenRouter mit Zero Data Retention braucht das Modell einen Anbieter ohne Datenspeicherung); das Fehlerprotokoll zeigt die Ursache. Antworten werden alle 24 Stunden erneut versucht, nach dem Speichern eines Keys sofort. Ist das Tageslimit erreicht, kommen die Antworten am nächsten Tag.
- Benachrichtigungen kommen nicht an: In der App unter Einstellungen eine Test-Benachrichtigung schicken. Die Hilfe der App erklärt iPhone und Android ohne Google-Dienste. Der Server muss Push-Dienste über Port 443 erreichen können.
- Nutzer sehen „Bitte neu laden“: Nach einem Update lädt die App selbst neu; ältere Tabs bekommen diese Aufforderung statt eines Fehlers.
- Die App zeigt „Keine Verbindung“: Ist der Dienst gestartet (`systemctl status posteulen`) und Caddy erreichbar (`systemctl status caddy`)?
- Alte Briefe sind weg: Das ist Absicht. Briefe und Systemnachrichten werden ein Jahr nach der Zustellung gelöscht, auf Wunsch der Nutzer auch früher – einmal pro Woche, montags um 04:00 UTC (ein ausgefallener Lauf wird erst am nächsten Montag nachgeholt). Betroffene bekommen eine Systemnachricht, wie viele Briefe aus welchen Chats gelöscht wurden.
- Link „Tor-Netz“ fehlt auf der Startseite: Ist Tor im Adminpanel eingeschaltet? Steht im Fehlerprotokoll etwas zu „Tor“? `systemctl status tor@posteulen` zeigt, ob der Dienst läuft; `sudo posteulen-update` (oder ein erneuter Lauf von `install.sh`) richtet ihn neu ein – mit derselben Adresse. Direkt nach der ersten Einrichtung kann es ein paar Minuten dauern, bis die Adresse im Tor-Netz erreichbar ist.
- Tor-Nutzer bekommen „Die Eulen kommen nicht hinterher“: Für Registrierung und Anfragen ohne Anmeldung teilen sich alle Tor-Nutzer ein Budget – das ist Absicht und gibt sich nach kurzer Zeit.
- „Version … ließ sich nicht laden“ oder der Bau bricht ab: freien Speicher prüfen (`df -h /`; ein Update braucht kurzzeitig etwa 4 GB). Danach einfach erneut `sudo posteulen-update` – Reste des abgebrochenen Laufs räumt es selbst weg.
- „Fontconfig error: Cannot load default config file“ beim Build: harmlos (die Bildbibliothek sucht beim Umrechnen des Logos eine Schrift-Konfiguration, die ein frisches Debian nicht hat). Posteulen bringt für den Build eine eigene, minimale Konfiguration mit, und die Meldung erscheint nicht mehr.

### 8. Optional

- IP-Freigabeliste für das Adminpanel: bei der Installation `--admin-allowlist 203.0.113.7/32,2001:db8::/64` angeben oder die Datei `/etc/posteulen/local/admin-allowlist.caddy` anlegen:

  ```
  @nicht_erlaubt not remote_ip 203.0.113.7/32
  respond @nicht_erlaubt 403
  ```

  danach: `sudo /opt/posteulen/current/deploy/configure.sh` (macht die Datei für Caddy lesbar, prüft sie und lädt Caddy neu). Ob die Sperre greift, zeigt ein Aufruf des Adminpanels von einer fremden Adresse, z. B. mit dem Handy im Mobilfunknetz: Es muss „403“ kommen. Die Regel gilt auch unter der Onion-Adresse; dort sieht Caddy immer nur `127.0.0.1`. Soll das Adminpanel über Tor erreichbar bleiben, `127.0.0.1` mit in die Liste schreiben. Die Regeln gelten in der Reihenfolge, in der sie in der Datei stehen, und vor allem anderen; Einstellungen für die ganze Seite wie `tls` oder `log` gehen dort nicht.
- Eigener ntfy-Server als UnifiedPush-Server: Wer Android ohne Google-Dienste nutzt und keinen fremden Push-Server möchte, kann ntfy selbst betreiben (<https://docs.ntfy.sh/install/>) und in der ntfy-App auf dem Handy als Server eintragen. PostEulen braucht dafür keine Einstellung: Es sendet an jede Push-Adresse, die der Browser meldet (nur HTTPS, keine privaten Adressen).
- Ausgehende Verbindungen: Der Server muss Push-Dienste per HTTPS (Port 443) erreichen können (Mozilla, Google, Apple, UnifiedPush-Server), dazu einmal am Tag `api.osv.dev` (abschaltbar im Adminpanel). Der Tor-Dienst baut außerdem Verbindungen ins Tor-Netz auf (eingehend braucht Tor keinen offenen Port).

### 9. Datenschutzerklärung und Impressum

Datenschutzerklärung (`/datenschutz`) und Impressum (`/impressum`) liegen als Standardtexte des Projekts in der App, auf Deutsch und Englisch. Wer eine eigene Instanz betreibt, passt sie selbst an seinen Betrieb an und ist dafür verantwortlich. Die Texte stehen in `shared/src/texts/legal.ts` (Deutsch) und `shared/src/texts/legal-en.ts` (Englisch): im eigenen Repository ändern, committen, eine neue Version taggen und mit `sudo posteulen-update` einspielen. (Direkt auf dem Server geänderte Dateien überschreibt das nächste Update.)

Wer die Bots nutzt, überträgt Briefe an Bots an den aktiven KI-Anbieter (OpenAI oder OpenRouter). Dafür ggf. dessen Datenverarbeitungsbedingungen (Data Processing Addendum) abschließen. Die Datenschutzerklärung der App nennt beide Anbieter und die freiwilligen Fehlerberichte.

### Anhang: Lokale Entwicklung

Voraussetzung: Node.js 26 (z. B. aus <https://deb.nodesource.com> oder <https://nodejs.org>). Für `npm test` dazu `shellcheck` (`sudo apt install shellcheck`) und einmal `npx playwright install --with-deps chromium webkit`; für `npm run test:vm` QEMU mit KVM und `xorriso` (`sudo apt install qemu-system-x86 qemu-utils xorriso`).

| Befehl | Wirkung |
|---|---|
| `npm start` | installiert Abhängigkeiten, baut und startet lokal: App <http://localhost:8080>, Verwaltung <http://localhost:8081> (Admin-Erstpasswort: `data/admin-erstpasswort.txt`), Bots-Kontrollzentrum <http://localhost:8082> (Erstpasswort: `data/bots-erstpasswort.txt`; Registrierung öffnen mit `POSTEULEN_PREVIEW_REGISTRATION=open npm start`) |
| `npm run dev` | Entwicklungsmodus mit automatischem Neuladen (Port 5173/5174) |
| `npm test` | alle Prüfungen und Tests |
| `npm run test:vm` | Installations- und Update-Test in einer Debian-13-VM (QEMU/KVM); räumt seinen Laufordner in `~/.cache/posteulen-vm` danach selbst weg |

Weiterführend: [SPEC.md](SPEC.md) (vollständige Spezifikation mit Kernregeln, Lesekarte und technischem Anhang L), [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) (Entscheidungsprotokoll, Anhang N der SPEC), [PROMPT.md](PROMPT.md) (Bauauftrag für Coding-Agents), [CHANGELOG.md](CHANGELOG.md) (alle Versionen mit Hinweisen für Betreiber), [audits/](audits/) (externe Prüfberichte), [DEPENDENCIES.md](DEPENDENCIES.md) (Abhängigkeiten mit Lizenz).

## Auf den Schultern von Riesen

PostEulen ist ein kleines Projekt. Fast alles, was es kann, beruht auf ausgereifter freier Software und offenen Daten, die andere mit viel Sorgfalt bauen und pflegen – PostEulen setzt sie nur zusammen. Ein großes Dankeschön an alle, die daran mitarbeiten, besonders an:

- **[Debian](https://www.debian.org) und [Linux](https://kernel.org)** – das Fundament jedes PostEulen-Servers, samt der Sicherheitsupdates.
- **[Node.js](https://nodejs.org)** mit seinem eingebauten **[SQLite](https://sqlite.org)** – führt den Server aus und hält alle Daten in einer einzigen Datei.
- **[Fastify](https://fastify.dev)** – das Gerüst der Server-Schnittstellen.
- **[Svelte](https://svelte.dev) und [Vite](https://vite.dev)** – die Oberfläche von App, Adminpanel und Kontrollzentrum und das Werkzeug, das sie baut.
- **[Caddy](https://caddyserver.com) mit [Let’s Encrypt](https://letsencrypt.org)** – der Webserver vor allem, der die HTTPS-Zertifikate selbst holt und erneuert.
- **[Tor](https://www.torproject.org)** – der Onion-Dienst für alle, die anonym schreiben möchten.
- **[libsodium](https://libsodium.org), [OPAQUE](https://github.com/serenity-kit/opaque) (opaque-ke) und [HPKE](https://github.com/dajiaji/hpke-js)** – die Ende-zu-Ende-Verschlüsselung und die Anmeldung, bei der das Passwort den Browser nie verlässt.
- **[web-push](https://github.com/web-push-libs/web-push)** – Benachrichtigungen ohne fremde Push-Dienste der App-Stores.
- **[ALTCHA](https://altcha.org)** – der Schutz vor Massenregistrierungen ohne Tracking.
- **[sharp](https://sharp.pixelplumbing.com) mit libvips** – macht aus den gemalten Eulenbildern handliche Bilder für jedes Gerät.
- **[three.js](https://threejs.org)** – die Liveansicht in 3D.
- **[Natural Earth](https://www.naturalearthdata.com) und [GeoNames](https://www.geonames.org)** – Länder, Küsten und Orte der Spielkarte und der Wohnortsuche.
- **[BKG](https://www.bkg.bund.de) und [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)** – Luftbilder und Höhen für die Liveansicht.
- **die [tz-Datenbank](https://www.iana.org/time-zones)** – damit jede Eule weiß, wann bei dir Nacht ist.
- **[SecLists](https://github.com/danielmiessler/SecLists)** – die Liste der Allerwelts-Passwörter, die PostEulen ablehnt.
- **die Schriften [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/), [Cinzel Decorative](https://github.com/NDISCOVER/Cinzel), [Dancing Script](https://github.com/googlefonts/DancingScript), [Playwrite DE VA](https://github.com/TypeTogether/Playwrite) und [EB Garamond](https://github.com/octaviopardo/EBGaramond12)** – gut lesbar und mit einem Hauch Pergament.
- **[age](https://age-encryption.org)** – die verschlüsselten Sicherungen.
- **[OpenSSH](https://www.openssh.com), [ufw](https://launchpad.net/ufw) und [nftables](https://netfilter.org)** – Zugang und Firewall des Servers.
- **[Vitest](https://vitest.dev), [Playwright](https://playwright.dev), [axe-core](https://github.com/dequelabs/axe-core), [ESLint](https://eslint.org), [Prettier](https://prettier.io), [ShellCheck](https://www.shellcheck.net) und [QEMU](https://www.qemu.org)** – die Tests, die vor jeder Version alles prüfen.

Alle Pakete mit Version und Lizenz stehen in [DEPENDENCIES.md](DEPENDENCIES.md). Danke!

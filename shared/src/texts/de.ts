/**
 * All user-facing German texts (SPEC 1: one central file). Keys are English; values are
 * German. Placeholders use {name}. v0.4: the English view has the same keys in en.ts, typed
 * against `Texts`, so no text can be missing there.
 */
import { formatGold } from '../game/gold.ts';
import { SPECIES } from '../species.ts';

/** v1.4: the most own owls – as many as there are species (SPEC 9.2.3). */
const MAX_OWLS = SPECIES.length;

export const de = {
  /** v1.4: holiday mode (SPEC 8.10, 9.12). */
  /** v1.5.1: planned delivery (SPEC 8.4, 9.4.2). */
  schedule: {
    legend: 'Ankunft',
    asap: 'So früh wie möglich (ca. {time})',
    later: 'Später ankommen lassen',
    at: 'Ankunft ungefähr um',
    hint: 'Höchstens drei Tage später als möglich, also bis {time}. Die Eule fliegt sofort los und hält kurz vor dem Ziel ein Nickerchen, bis es Zeit ist.',
    outOfRange: 'Bitte eine Zeit zwischen {from} und {to} wählen.',
  },
  vacation: {
    title: 'Urlaubsmodus',
    intro:
      'Ferien, Urlaub oder eine anstrengende Prüfungsphase? Dann schick deine Eulen doch in die Eulenpflegestation auf der kleinen Insel Inchlonaig im Loch Lomond. Zwischen alten Eiben und Heidekraut kümmern sich erfahrene Eulenpflegerinnen und -pfleger um sie: frisches Wasser, Leckerlis, Streicheleinheiten und ein ruhiges Plätzchen mit Blick über den See. Deine Eulen werden dort nicht krank, langweilen sich nicht und kommen gut erholt zurück – pünktlich zum Ende deines Urlaubs sind alle wieder bei dir zu Hause.',
    care: 'Du musst dich in dieser Zeit nicht anmelden: Dein Konto gilt nicht als inaktiv, und es entstehen dir keine Nachteile. Wenn du magst, kannst du trotzdem alles machen, wofür du keine eigene Eule brauchst – zum Beispiel mit einer Leiheule aus dem Postamt einen Brief schreiben. Du kannst den Urlaub auch vorzeitig beenden; dann machen sich deine Eulen sofort auf den Heimweg.',
    rules:
      'Bis zu {perYear}-mal im Kalenderjahr, jeweils bis zu {weeks} Wochen, höchstens drei Monate im Voraus planbar. In diesem Jahr noch möglich: {left}.',
    startLegend: 'Wann soll es losgehen?',
    startNow: 'Sofort',
    startLater: 'Später',
    startAt: 'Beginn',
    endAt: 'Ende (dann sind alle Eulen wieder zu Hause)',
    startButton: 'Urlaub beginnen',
    planButton: 'Urlaub planen',
    started: 'Schöne Ferien! Deine Eulen machen sich auf den Weg nach Inchlonaig.',
    planned: 'Dein Urlaub ist geplant.',
    plannedFor: 'Urlaub geplant von {from} bis {until}.',
    cancel: 'Geplanten Urlaub absagen',
    cancelConfirm: 'Den geplanten Urlaub absagen? Er zählt dann nicht mit.',
    cancelled: 'Der geplante Urlaub ist abgesagt.',
    running: 'Urlaubsmodus bis {until}. Deine Eulen sind auf Inchlonaig in den besten Händen.',
    end: 'Urlaub vorzeitig beenden',
    endConfirm:
      'Den Urlaub jetzt beenden? Deine Eulen fliegen sofort los nach Hause. Der Urlaub zählt trotzdem mit.',
    ended: 'Der Urlaub ist beendet. Deine Eulen sind auf dem Heimweg.',
    yearFull: 'In diesem Kalenderjahr hast du schon alle Urlaube genommen.',
    badTime: 'Bitte gib Datum und Uhrzeit vollständig an.',
    banner: 'Urlaubsmodus bis {until}: Deine Eulen erholen sich auf der Insel Inchlonaig.',
    bannerLink: 'Zu den Einstellungen',
  },
  app: {
    name: 'PostEulen',
    tagline: 'Briefe, die eine Eule bringt.',
    offline: 'Keine Verbindung – Eulen brauchen Netz.',
    updateAvailable: 'Eine neue Version ist da. Bitte neu laden.',
    reload: 'Neu laden',
    back: 'Zurück',
    newPost: 'Neue Post!',
    newPostCount: '{count} ungelesen',
    version: 'v{version}',
    /** v0.8.5: the footer link to the repository (before: the version number). */
    sourceCode: 'Quelltext',
    versionLink: ' auf GitHub (öffnet in einem neuen Tab)',
    skipToContent: 'Zum Inhalt springen',
    /** v1.3.2: the power button at the right end of the top bar. */
    logout: 'Abmelden',
    logoutConfirm: 'Möchtest du dich wirklich abmelden?',
    /** v1.3.2: the balance in the top bar shows only the amount; for screen readers. */
    goldLabel: 'Gold',
  },
  language: {
    /** Flag in the top right corner (v0.4): label in the language it switches to. */
    switchLabel: 'Switch to English',
    switchTo: 'en',
    title: 'Sprache',
    intro:
      'In welcher Sprache möchtest du PostEulen sehen? Deine Wahl gilt für dieses Konto und auf jedem Gerät, auf dem du dich anmeldest. Auch die Bots schreiben dir dann in dieser Sprache. Umschalten kannst du jederzeit auch mit dem Fähnchen oben rechts.',
    legend: 'Sprache der App',
    de: 'Deutsch',
    en: 'English (Englisch)',
    saved: 'Gespeichert.',
  },
  start: {
    title: 'Willkommen bei PostEulen',
    intro:
      'Hier schreibst du Briefe, die von Eulen überbracht werden – sicher verschlüsselt und mit etwas Geduld.',
    groupAlt: 'Posteulen auf Holzstangen',
    /** v1.1: the group picture by night and in the Christmas season. */
    groupAltNight: 'Posteulen bei Nacht',
    groupAltChristmasDay: 'Posteulen zur Weihnachtszeit',
    groupAltChristmasNight: 'Posteulen in der Weihnachtsnacht',
    loginHeading: 'Anmelden',
    userName: 'Nutzername',
    password: 'Passwort',
    login: 'Anmelden',
    createAccount: 'Konto erstellen',
    loggingIn: 'Anmeldung läuft …',
    stepCaptcha: 'Kurze Rechenaufgabe gegen Missbrauch …',
    stepPassword: 'Passwort wird geprüft …',
    wrong: 'Name oder Passwort stimmen nicht.',
    wait: 'Zu viele Versuche. Bitte warte {seconds} Sekunden.',
    deletionCancelled: 'Willkommen zurück! Die Löschung deines Kontos wurde abgebrochen.',
    /** v1.2.3: name of the info text box at the bottom of the start page (shared/texts/about.ts). */
    about: 'Über PostEulen',
    /** v3.1.1: pictures of the app between "Über PostEulen" and "Über diese Instanz" (SPEC 8.1). */
    screens: 'So sieht PostEulen aus',
    screenOverview: 'Übersicht',
    screenOverviewAlt: 'Übersicht mit allen Menüpunkten',
    screenLetters: 'Briefwechsel',
    screenLettersAlt: 'Briefwechsel zweier Menschen',
    screenMap: 'Karte',
    screenMapAlt: 'Karte mit reisender Eule',
    screenLive: 'Liveansicht in 3D',
    screenLiveAlt: 'Eule über dem Lauterbrunnental',
    screenMenagerie: 'Menagerie',
    screenMenagerieAlt: 'Eingang der Menagerie',
    /** v1.3.2: figures of this instance below "Über PostEulen" (SPEC 8.1). */
    instance: 'Über diese Instanz',
    instanceCreated: 'Konten insgesamt erstellt',
    instanceCurrent: 'Konten vorhanden',
    instanceActive: 'In den letzten 30 Tagen aktiv',
    instanceLetters: 'Briefe zwischen Menschen',
    instanceLettersValue: '{total} insgesamt, {last7} in den letzten 7 Tagen',
    instanceOwls: 'Eulen im Besitz der Spieler',
    /** v1.4: the addresses of the instance (SPEC 8.1). */
    instanceAddresses: 'Adressen',
    instanceWeb: 'Startseite',
    instanceWebOnion: 'Startseite im Tor-Netz',
    instanceAdmin: 'Adminpanel',
    instanceAdminOnion: 'Adminpanel im Tor-Netz',
    instanceBots: 'Bots-Kontrollzentrum',
    instanceBotsOnion: 'Bots-Kontrollzentrum im Tor-Netz',
  },
  /** v3.1.1: the search for a home by the name of a place (SPEC 12.4). */
  places: {
    label: 'Ort suchen',
    placeholder: 'z. B. Bamberg',
    loading: 'Die Ortsliste wird geladen …',
    failed: 'Die Ortsliste lässt sich gerade nicht laden. Tippe stattdessen auf die Karte.',
    results: 'Gefundene Orte',
    hits: '{count} Treffer',
    none: 'Kein Ort mit diesem Namen gefunden. Versuch es mit einem größeren Ort in der Nähe oder tippe auf die Karte.',
    credit: 'Ortsliste:',
  },
  register: {
    title: 'Konto erstellen',
    closed: 'Neue Konten können gerade nicht erstellt werden.',
    inviteOnly: 'Ein Konto kann nur mit Einladungscode erstellt werden.',
    userName: 'Nutzername',
    userNameHint: '3–20 Zeichen: Buchstaben (auch Umlaute und Akzente), Ziffern, Leerzeichen.',
    password: 'Passwort',
    passwordHint:
      'Mindestens 15 Zeichen. Am besten ein Satz, den nur du kennst – nicht dein Nutzername und keine bekannte Zeichenfolge.',
    /** v1.5.3: a passphrase drawn in the browser on every visit (SPEC 8.2). */
    passwordSuggestion: 'Wie wäre es z. B. mit:',
    passwordRepeat: 'Passwort wiederholen',
    inviteCode: 'Einladungscode',
    home: 'Fiktiver Wohnort',
    homeHint:
      'Such deinen Ort oder tippe auf die Karte. Überlege sorgfältig, ob du deine echte Adresse wählen möchtest.',
    homeChosen: 'Gewählt: {lat}° {ns}, {lon}° {ew}',
    /** v3.1.1: chosen through the search for a place (SPEC 12.4). */
    homeChosenPlace: 'Gewählt: {place} ({lat}° {ns}, {lon}° {ew})',
    north: 'N',
    south: 'S',
    east: 'O',
    west: 'W',
    homeWater: 'Dort ist Wasser. Eulen wohnen lieber an Land.',
    homeMissing: 'Bitte wähle einen Wohnort – über die Suche oder auf der Karte.',
    warning:
      'Ich habe verstanden: Wenn ich mein Passwort verliere, sind alle meine Daten unwiderruflich verloren. Das Passwort wird nicht auf dem Server gespeichert, und auch der Admin kann es nicht zurücksetzen.',
    submit: 'Konto erstellen',
    stepCaptcha: 'Kurze Rechenaufgabe gegen Missbrauch …',
    stepKeys: 'Schlüssel werden erzeugt …',
    mismatch: 'Die beiden Passwörter sind nicht gleich.',
    tooShort: 'Das Passwort ist zu kurz (mindestens 15 Zeichen).',
    tooLong: 'Das Passwort ist zu lang (höchstens 256 Zeichen).',
    /** v1.3.1: too easy to guess (SPEC 7.2). */
    containsName: 'Dein Passwort darf deinen Nutzernamen nicht enthalten.',
    common:
      'Dieses Passwort steht auf öffentlichen Listen oft benutzter Passwörter und ist deshalb leicht zu erraten. Bitte wähle ein anderes.',
    pattern:
      'Dieses Passwort ist zu leicht zu erraten (zum Beispiel 123456…, qwertz…, abcdef… oder Wiederholungen). Bitte wähle ein anderes – am besten einen Satz, den nur du kennst.',
    confirmRequired: 'Bitte bestätige den Hinweis zum Passwort.',
  },
  welcome: {
    title: 'Willkommen bei PostEulen!',
    intro:
      'Dein Konto ist fertig – herzlichen Glückwunsch, du bist jetzt offiziell Eulenhalterin oder Eulenhalter! Bevor die erste Eule abhebt, verraten wir dir noch einen kleinen Zaubertrick: wie PostEulen auf deinen Startbildschirm kommt, ganz wie eine richtige App.',
    appTitle: 'Eine App ganz ohne App-Store',
    app1: 'Apps holt man sich im App-Store, oder? Meistens schon. Es gibt aber noch einen zweiten, ziemlich praktischen Weg: Manche Webseiten können sich in eine App verwandeln. Du legst PostEulen einfach auf deinen Startbildschirm – und ab dann hat es dort ein eigenes Eulen-Symbol, öffnet sich ohne Adresszeile und sieht aus wie jede andere App.',
    app2: 'Das ist kein Hexenwerk und auch nicht gefährlich. Es wird nichts heimlich installiert, PostEulen will nicht an deine Fotos oder dein Telefonbuch, und du kannst das Symbol jederzeit wieder löschen wie jede andere App auch. Updates kommen von selbst, ganz ohne Store.',
    android: 'Android-Handy mit Chrome',
    androidSteps: [
      'Öffne PostEulen in Chrome – das tust du vermutlich gerade.',
      'Tippe oben rechts auf die drei Punkte ⋮.',
      'Wähle „Zum Startbildschirm hinzufügen“ und dann „Installieren“. Auf manchen Handys heißt der Eintrag gleich „App installieren“.',
      'Fertig! Auf deinem Startbildschirm sitzt jetzt eine Eule. Öffne PostEulen ab sofort am besten über dieses Symbol.',
    ],
    ios: 'iPhone oder iPad mit Safari',
    iosSteps: [
      'Öffne PostEulen in Safari. Mit anderen Browsern klappt es auf dem iPhone leider nicht richtig.',
      'Tippe auf das Teilen-Symbol: das Quadrat mit dem Pfeil nach oben. Bei neueren iPhones versteckt es sich hinter den drei Punkten ••• unten rechts.',
      'Schiebe die Liste etwas nach oben und tippe auf „Zum Home-Bildschirm“, dann auf „Hinzufügen“.',
      'Fertig! Öffne PostEulen ab jetzt über das neue Symbol auf deinem Home-Bildschirm – nur dort gibt es auf dem iPhone Benachrichtigungen.',
    ],
    other: 'Alle anderen Handys und der Computer',
    otherSteps:
      'Du nutzt einen anderen Browser, zum Beispiel Firefox, oder sitzt am Computer? Kein Problem: Leg dir PostEulen als Lesezeichen auf den Startbildschirm oder in die Lesezeichenleiste – oder benutze es einfach ganz normal im Browser. Alles funktioniert genauso: Briefe schreiben, Eulen füttern, Gold verdienen.',
    pushTitle: 'Und die Benachrichtigungen?',
    push1:
      'Der einzige Unterschied: Als App auf dem Startbildschirm (Android mit Chrome oder iPhone mit Safari) kann PostEulen dir Bescheid sagen, wenn eine Eule bei dir landet. Im normalen Browser kommt die Post genauso an – du siehst sie eben, wenn du das nächste Mal hineinschaust.',
    push2: 'Im echten Leben klingelt der Briefkasten ja auch nicht, wenn Post kommt. ;-)',
    push3:
      'Möchtest du Benachrichtigungen? Dann tippe unten auf „Benachrichtigungen einrichten“ und erlaube sie, wenn dein Handy fragt. PostEulen schickt dir sofort eine Probe-Nachricht, damit du siehst, dass alles klappt. Auf dem iPhone geht das erst, wenn du PostEulen über das neue Symbol auf dem Home-Bildschirm geöffnet hast.',
    helpLink: 'Noch Fragen? Die Hilfe erklärt alles in Ruhe',
    continue: 'Weiter zur Übersicht',
  },
  settings: {
    title: 'Einstellungen',
    passwordTitle: 'Passwort ändern',
    oldPassword: 'Bisheriges Passwort',
    newPassword: 'Neues Passwort',
    newPasswordRepeat: 'Neues Passwort wiederholen',
    change: 'Passwort ändern',
    stepOld: 'Bisheriges Passwort wird geprüft …',
    stepNew: 'Neues Passwort wird eingerichtet …',
    changed: 'Dein Passwort wurde geändert. Andere Geräte sind abgemeldet.',
    wrongOld: 'Das bisherige Passwort stimmt nicht.',
    logoutTitle: 'Abmelden',
    logout: 'Abmelden',
    nameTitle: 'Nutzernamen ändern',
    currentName: 'Dein aktueller Nutzername:',
    voucherTitle: 'Gutschein einlösen',
    voucherIntro:
      'Hast du einen Gutschein bekommen? Tippe den Code hier ein. Jeder Gutschein lässt sich einmal einlösen.',
    voucherCode: 'Gutscheincode',
    voucherRedeem: 'Einlösen',
    voucherGold: 'Eingelöst: {amount} sind deinem Konto gutgeschrieben.',
    voucherOwl:
      'Eingelöst: Eine neue Eule ({species}) ist bei dir eingezogen und wartet auf ihren Namen.',
    voucherChick:
      'Eingelöst: Ein Küken ({species}) ist bei dir eingezogen und wartet auf seinen Namen. In sieben Tagen ist es erwachsen.',
    voucherToOwls: 'Zu den Eulen',
    /** v1.3.1: owl biscuits or treats for the pouch. */
    voucherBiscuits: 'Eingelöst: {count} liegen jetzt in deinem Beutel.',
    nameIntro: 'Einmal pro Kalenderjahr. Deine Kontakte erfahren es per Systemnachricht.',
    nameBlocked: 'Du kannst deinen Namen erst im nächsten Kalenderjahr wieder ändern.',
    newName: 'Neuer Name',
    nameSave: 'Namen ändern',
    nameChanged: 'Du heißt jetzt {name}.',
    lettersTitle: 'Briefe',
    retentionIntro:
      'Alle Briefe und Systemnachrichten werden spätestens ein Jahr nach ihrer Zustellung unwiderruflich gelöscht – bei dir und bei allen anderen. Für deine eigenen Kopien (geschriebene und erhaltene Briefe) wählst du hier die Frist; neue Konten beginnen mit 180 Tagen. Dein Gegenüber behält seine Kopie, bis seine eigene Frist abläuft. Aufgeräumt wird einmal in der Woche, montags früh – ein Brief kann also bis zu sieben Tage länger liegen bleiben als seine Frist.',
    retentionLegend: 'Meine Briefe löschen nach',
    retention30: '30 Tagen',
    retention90: '90 Tagen',
    retention180: '180 Tagen (Standard)',
    retention365: 'einem Jahr',
    retentionConfirm:
      'Alle deine Briefe und Systemnachrichten, die älter als {days} Tage sind, werden beim nächsten wöchentlichen Aufräumen (montags früh) unwiderruflich gelöscht. Fortfahren?',
    printLabel: 'Briefe in Druckschrift statt Handschrift anzeigen',
    /** v0.8.2 */
    linksLabel: 'Links in Briefen anklickbar',
    asciiLabel: 'ASCII-Modus',
    /** v1.5.1: hide paid feeding and the planned delivery (SPEC 8.10). */
    hidePaidLabel: 'Kostenpflichtige Fütterungen ausblenden',
    hidePaidHint:
      'Eulenkeks, Leckerli und Mehlwurm erscheinen dann nur, solange sie dich nichts kosten – mit Eulenkeksen, Leckerlis oder Mehlwürmern im Beutel. Kaufen und Leihen von Eulen bleiben wie gewohnt.',
    scheduledLabel: 'Geplante Zustellung',
    scheduledHint:
      'Beim Verschicken von Briefen, Gold und Geschenken an Menschen kannst du dann wählen, wann die Eule ungefähr ankommen soll – bis zu drei Tage später als möglich. Sie fliegt sofort los und hält kurz vor dem Ziel ein langes Nickerchen. Vorgewählt ist immer „So früh wie möglich“.',
    asciiHint:
      'Beim Schreiben eines Briefs an einen Menschen kannst du dann für diesen einen Brief eine schlichte Schreibmaschinenschrift wählen – praktisch für Bilder aus Buchstaben und Zeichen (ASCII-Art). Beide sehen den Brief dauerhaft in dieser Schrift. Du wählst sie bei jedem Brief neu; sonst bleibt es bei der Handschrift.',
    helpHint:
      'Alles über Eulen, Briefe, Gold und Sicherheit – und der Erklärbär beantwortet deine Fragen.',
    helpLink: 'Zur Hilfe',
    linksHint:
      'Ausgeschaltet stehen Internetadressen nur als Text im Brief – nichts öffnet sich aus Versehen. Verkleidete Adressen werden weiter markiert.',
    printHint: 'Leichter zu lesen, zum Beispiel auf kleinen Bildschirmen.',
    lettersSave: 'Speichern',
    lettersSaved: 'Gespeichert.',
    /** v3.3.1: the order of one's own owls (SPEC 8.10). */
    owlOrderTitle: 'Reihenfolge deiner Eulen',
    owlOrderIntro:
      'So stehen deine Eulen nebeneinander: unter „Meine Eulen“ (innerhalb von „Bereit für Post“ und „Unterwegs oder beschäftigt“), bei der Eulenwahl für Briefe, Gold und Küken, im Postamt und im Eulenbasar. Bei der Eulenwahl stehen deine eigenen Eulen immer vor Leiheulen, und vorausgewählt ist die erste, die passt.',
    owlOrderLegend: 'Eulen ordnen',
    owlOrderSeniority: 'Nach Dienstalter (Standard)',
    owlOrderSeniorityHint:
      'Die Eule, die du am längsten hast, zuerst – unterwegs die, die schon am längsten fort ist.',
    owlOrderLore: 'Eulenkunde: vom Waldkauz zum Phönix',
    owlOrderLoreHint: 'Nach Art, günstigste zuerst – dann Weibchen vor Männchen, dann nach Name.',
    owlOrderLoreDesc: 'Eulenkunde: vom Phönix zum Waldkauz',
    owlOrderLoreDescHint:
      'Genau umgekehrt: teuerste Art zuerst – dann Männchen vor Weibchen, Namen von Z bis A.',
    owlOrderLadies: 'Damen zuerst: vom Waldkauz zum Phönix',
    owlOrderLadiesHint: 'Weibchen vor Männchen – dann nach Art, günstigste zuerst, dann nach Name.',
    owlOrderGentlemen: 'Herren zuerst: vom Phönix zum Waldkauz',
    owlOrderGentlemenHint:
      'Genau umgekehrt: Männchen vor Weibchen – dann teuerste Art zuerst, Namen von Z bis A.',
    owlOrderSwift: 'Schnellste Schwingen zuerst',
    owlOrderSwiftHint:
      'Die Eule, die gerade am schnellsten fliegen würde, zuerst – die Geschwindigkeit ihrer Art mit ihrer heutigen Motivation.',
    homeTitle: 'Wohnort ändern',
    homeIntro:
      'Bis zu 3-mal pro Kalendermonat möglich. Tippe auf die Karte (nur Land). Überlege sorgfältig, ob du deine echte Adresse wählen möchtest. Eulen, die gerade zu dir unterwegs sind, ändern ihren Kurs.',
    homeLeft: 'Diesen Monat noch {count}-mal möglich.',
    homeBlocked: 'Diesen Monat bist du schon 3-mal umgezogen. Wieder möglich ab {date}.',
    homeSave: 'Wohnort übernehmen',
    homeChanged: 'Dein neuer Wohnort ist gespeichert.',
    deleteTitle: 'Konto löschen',
    deleteIntro:
      'Du wirst sofort abgemeldet. Meldest du dich innerhalb von 24 Stunden wieder an, wird die Löschung abgebrochen. Danach werden alle deine Daten endgültig gelöscht; was andere von dir bekommen haben, bleibt bei ihnen.',
    deletePassword: 'Passwort zur Bestätigung',
    deleteButton: 'Konto löschen',
    deleteConfirm:
      'Dein Konto wirklich löschen? Nach 24 Stunden ist das nicht mehr rückgängig zu machen.',
  },
  contacts: {
    title: 'Adressbuch',
    addTitle: 'Kontakt hinzufügen',
    addIntro:
      'Gib den Namen genau so ein, wie ihn die andere Person verwendet. Ihr seid verbunden, sobald sie dich ebenfalls hinzufügt.',
    name: 'Name',
    add: 'Hinzufügen',
    requestSaved:
      'Anfrage gespeichert. Sobald {name} dich ebenfalls hinzufügt, seid ihr verbunden.',
    limit: 'Heute sind keine weiteren Anfragen möglich (höchstens 20 pro Tag).',
    none: 'Noch keine Kontakte.',
    pending: 'unbestätigt – noch {duration}',
    cancel: 'Zurückziehen',
    inactive: 'inaktiv',
    compared: 'Sicherheitsnummer verglichen',
    notCompared: 'Sicherheitsnummer nicht verglichen',
    keyWarning: 'Schlüsselwarnung',
    keyWarningLong:
      'Die Schlüssel von {name} haben sich geändert. Aus Sicherheitsgründen kannst du {name} nichts mehr schicken. Entferne den Kontakt und koppelt euch neu, nachdem ihr euch außerhalb der App abgesprochen habt.',
    keysChanged:
      'Achtung: {name} hat beim erneuten Koppeln andere Schlüssel als früher. Bitte vergleicht die Sicherheitsnummer außerhalb der App.',
    safetyTitle: 'Sicherheitsnummer mit {name}',
    safetyIntro:
      'Vergleicht diese Nummer außerhalb der App, zum Beispiel am Telefon oder persönlich. Stimmt sie überein, liest niemand dazwischen mit.',
    safetyConfirm: 'Ich habe die Nummer mit {name} außerhalb der App verglichen',
    safetyNote:
      'Diese Bestätigung speichert nur deine Angabe. Die App selbst kann die Identität nicht prüfen.',
    /** v3.3.5: quantum-safe letter keys (SPEC 5.12). */
    kemReady: 'Neue Briefe an {name} sind auch gegen künftige Quantencomputer verschlüsselt.',
    kemMissing:
      '{name} hat PostEulen seit dem Update auf quantensichere Briefe noch nicht geöffnet. Briefe dorthin sind wie bisher Ende-zu-Ende-verschlüsselt, aber noch nicht gegen künftige Quantencomputer geschützt.',
    show: 'Sicherheitsnummer anzeigen',
    hide: 'Ausblenden',
    write: 'Brief schreiben',
    remove: 'Kontakt entfernen',
    removeConfirm:
      'Kontakt {name} wirklich entfernen? Ihr müsst euch danach neu koppeln. Eulen, die zwischen euch unterwegs sind, kehren um.',
  },
  letters: {
    title: 'Briefwechsel',
    /**
     * v1.2.1: the picture on top of the letters page – the desk of the season at home, by day or
     * by night; `view` is one of the desk_… texts below.
     */
    desk_christmas_day: 'Schreibtisch zur Weihnachtszeit',
    desk_christmas_night: 'Schreibtisch in der Weihnachtsnacht',
    desk_winter_day: 'Schreibtisch im Winter',
    desk_winter_night: 'Schreibtisch in der Winternacht',
    desk_spring_day: 'Schreibtisch im Frühling',
    desk_spring_night: 'Schreibtisch in der Frühlingsnacht',
    desk_summer_day: 'Schreibtisch im Sommer',
    desk_summer_night: 'Schreibtisch in der Sommernacht',
    desk_autumn_day: 'Schreibtisch im Herbst',
    desk_autumn_night: 'Schreibtisch in der Herbstnacht',
    desk_november_day: 'Schreibtisch im November',
    desk_november_night: 'Schreibtisch in der Novembernacht',
    none: 'Noch keine Briefe. Füge im Adressbuch einen Kontakt hinzu und schreib den ersten Brief.',
    system: 'Systemnachrichten',
    /** v0.8.5: behind the name in the chat list. */
    owlRestingHere: 'Eine Eule von {name} rastet gerade bei dir',
    owlsRestingHere: '{count} Eulen von {name} rasten gerade bei dir',
    unread: '{count} ungelesen',
    unknown: 'unbekannt',
    from: 'Gebracht von {owl} ({species})',
    carriedBy: 'Unterwegs mit {owl} ({species})',
    carrierLoan: '{species}, Leiheule',
    carrierYours: '{species}, deine Eule',
    carrierOf: '{species}, Eule von {name}',
    /** v0.10.1: head of a letter – when it arrived or when it was sent off. */
    receivedAt: 'Empfangen am {date} um {time}',
    sentOffAt: 'Abgeschickt am {date} um {time}',
    small: 'kurzes Pergament',
    large: 'langes Pergament',
    inFlight: 'Eule unterwegs – Ankunft ca. {time}',
    delivered: 'zugestellt',
    returned: 'nicht zugestellt – die Eule ist umgekehrt',
    /** v0.8.2: the recipient could not show the letter (sender's view). */
    unreadable: 'Die Eule hat den Brief unterwegs verloren.',
    /** v0.8.2: decryption or authenticity check failed (recipient's view). */
    monoOption: 'Schreibmaschinenschrift für diesen Brief (für ASCII-Art)',
    keysLoading: 'Der Brief wird gerade entsiegelt – einen Moment bitte …',
    invalid: 'Der Brief ist unterwegs so nass geworden, dass man ihn nicht mehr lesen kann.',
    /** v3.3.0: the voluntary error report for a letter this device cannot show (SPEC 8.4.2). */
    diagnosis: {
      button: 'Fehlerbericht senden',
      sendAnyway: 'Trotzdem Fehlerbericht senden',
      checking: 'Die Eulenpost sieht noch einmal nach …',
      recovered:
        'Gute Nachricht: Der Brief ist wieder lesbar. Du kannst trotzdem einen Fehlerbericht senden, damit der Administrator der Ursache nachgehen kann.',
      broken: 'Der Fehlerbericht ließ sich gerade nicht zusammenstellen. Bitte später noch einmal.',
      already: 'Zu diesem Brief hast du bereits einen Fehlerbericht gesendet.',
      sent: 'Danke! Dein Fehlerbericht ist beim Administrator angekommen.',
      title: 'Fehlerbericht senden',
      intro:
        'Mit diesem Fehlerbericht kannst du dem Administrator helfen herauszufinden, warum dein Brief nicht gelesen werden konnte. Dazu werden technische Informationen über dein Gerät, deinen Browser, die verwendete PostEulen-Version und den aufgetretenen Fehler übermittelt. Deine Nachrichteninhalte und Anhänge werden dabei niemals übermittelt. Der Administrator kann deine Briefe auch durch diesen Fehlerbericht nicht lesen. Deine Verschlüsselung bleibt vollständig erhalten. Der Bericht ist freiwillig und wird nach 30 Tagen automatisch gelöscht.',
      purposeLabel: 'Wozu',
      purpose: 'Damit der Administrator die Ursache finden und PostEulen verbessern kann.',
      dataLabel: 'Welche Daten',
      data: 'Nur feste Angaben aus einer abgeschlossenen Liste: Versionen, Browser- und Systemfamilie mit Hauptversion, Geräteart, App oder Browser, online oder offline, Fehlercode und Schritt, ob Schlüssel vorhanden sind, Ergebnis des erneuten Versuchs. Kein Briefinhalt, keine Länge, keine Schlüssel, keine Namen, keine Kennungen, keine Adresse, kein Standort.',
      recipientLabel: 'Wer ihn bekommt',
      recipient:
        'Nur der Administrator dieser PostEulen-Instanz. Die andere Seite des Briefs erfährt nichts davon.',
      retentionLabel: 'Wie lange',
      retention:
        '30 Tage ab Eingang, dann wird er automatisch gelöscht. Pro Brief kannst du einen Bericht senden. Deine Zustimmung gilt nur für diesen einen Bericht.',
      showAll: 'Alle Angaben dieses Berichts ansehen',
      send: 'Fehlerbericht senden',
      retry: 'Erneut senden',
      cancel: 'Abbrechen',
      version: 'PostEulen {version}',
      sections: {
        versions: 'Versionen',
        device: 'Gerät und Browser',
        letter: 'Brief (ohne Inhalt)',
        error: 'Fehler',
        retry: 'Erneuter Versuch',
        before: 'Schlüssel vorher',
        after: 'Schlüssel nachher',
        storage: 'Speicher und Funktionen',
        protocol: 'Formate',
      },
      fields: {
        'versions.app': 'PostEulen-Version der App',
        'versions.serviceWorker': 'Service Worker',
        'versions.cache': 'Zwischenspeicher der App',
        browser: 'Browser',
        browserVersion: 'Browser-Hauptversion',
        system: 'Betriebssystem',
        systemVersion: 'System-Hauptversion',
        deviceClass: 'Geräteart',
        mode: 'Geöffnet als',
        network: 'Netz',
        role: 'Deine Seite',
        kind: 'Art',
        status: 'Status',
        read: 'Gelesen',
        openedBefore: 'In dieser Sitzung schon geöffnet',
        code: 'Fehlercode',
        cause: 'Ursache',
        step: 'Schritt',
        'error.at': 'Zuerst bemerkt (UTC)',
        'retry.at': 'Erneut versucht (UTC)',
        sync: 'Abgleich des Kontakt-Tresors',
        fetch: 'Brief neu geladen',
        result: 'Ergebnis',
        vaultLoaded: 'Kontakt-Tresor geladen',
        vaultSynced: 'Kontakt-Tresor abgeglichen',
        ownKeys: 'Eigene Schlüssel',
        contactKeys: 'Schlüssel der Gegenseite',
        pendingSync: 'Laufender Abgleich',
        indexedDb: 'IndexedDB',
        localStorage: 'Lokaler Speicher',
        serviceWorker: 'Service Worker möglich',
        webCrypto: 'Web Crypto',
        webAssembly: 'WebAssembly',
        persistent: 'Dauerhafter Speicher',
        error: 'Speicherfehler',
        letterFormat: 'Briefformat bis',
        vaultFormat: 'Tresorformat',
      } as Record<string, string>,
      values: {
        yes: 'ja',
        no: 'nein',
        unknown: 'unbekannt',
        available: 'vorhanden',
        missing: 'fehlen',
        not_needed: 'nicht nötig',
        none: 'keiner',
        running: 'läuft',
        current: 'aktuell',
        outdated: 'veraltet',
        online: 'online',
        offline: 'offline',
        app: 'App',
        browser: 'Browser',
        ok: 'in Ordnung',
        timeout: 'Zeit abgelaufen',
        failed: 'fehlgeschlagen',
        not_found: 'nicht gefunden',
        readable: 'wieder lesbar',
        sender: 'Absender',
        recipient: 'Empfänger',
        phone: 'Telefon',
        tablet: 'Tablet',
        desktop: 'Computer',
        unavailable: 'nicht verfügbar',
      } as Record<string, string>,
    },
    /** v0.6.1: a link whose address contains unusual characters (shown in technical form). */
    linkWarning: 'Ungewöhnliche Zeichen in der Adresse – genau prüfen, wohin der Link führt.',
    compose: 'Neuen Brief schreiben',
    parchmentShort: 'Kurzes Pergament',
    parchmentLong: 'Langes Pergament',
    parchmentAuto:
      'Dein Brief ist länger als 800 Zeichen und steht deshalb auf langem Pergament – das trägt nicht jede Eule.',
    text: 'Text',
    counter: '{count} von {max} Zeichen',
    noSmileys: 'Pergament kennt keine Smileys.',
    recipients: 'Empfänger (höchstens 5, in dieser Reihenfolge)',
    restLabel: 'Rast bei jedem Empfänger',
    restNone: 'Gar nicht',
    restHours: '{hours} Std.',
    restHint:
      'So lange bleibt die Eule bei jedem Empfänger, erholt sich dort wie zu Hause und nimmt eine Antwort an dich mit. Bekommt sie eine Antwort, fliegt sie sofort weiter.',
    guestGone: 'Die Gast-Eule ist inzwischen weitergeflogen. Wähle eine andere Eule.',
    /** v0.8.5: the preselected rest depends on the kind of owl. */
    restDefaultOwn: 'Vorgewählt für eigene Eulen: 2 Std.',
    restDefaultLoan: 'Vorgewählt für Leiheulen: 24 Std.',
    choicesLoading: 'Die Eulen werden gerufen …',
    guestHint: 'Rastet gerade bei dir (bis {time}) und bringt deine Antwort direkt zu {name}.',
    /** v0.8.5: the visiting owl still has letters for others (their names stay private). */
    guestHintOnward:
      'Rastet gerade bei dir (bis {time}). Sie stellt zuerst ihre übrigen Briefe zu und bringt deine Antwort danach zu {name}.',
    routeHint:
      'PostEulen hat die Empfänger so sortiert, dass die Eule den kürzesten Weg fliegt. Mit ↑ und ↓ kannst du die Reihenfolge trotzdem ändern.',
    addRecipient: 'Weiteren Empfänger hinzufügen',
    choose: 'Kontakt wählen …',
    up: 'Nach oben',
    down: 'Nach unten',
    removeRecipient: 'Entfernen',
    preview: 'Eule wählen',
    chooseOwl: 'Welche Eule soll fliegen?',
    owl: 'Eule: {owl} ({species})',
    owlOption: '{owl} ({species}) – Energie {energy} von {max}, Geschwindigkeit {speed} km/h',
    loanHint:
      'Leiheule: trägt einen Brief an bis zu 3 Empfänger (Gold an einen); zurück kommt sie nur mit einer Antwort.',
    retentionHint:
      'Briefe werden {period} nach der Zustellung beim wöchentlichen Aufräumen (montags früh) automatisch und unwiderruflich gelöscht (Einstellungen).',
    retentionYear: 'ein Jahr',
    retentionDays: '{days} Tage',
    /** v1.3.2: long conversations first show only the latest letters (SPEC 8.4). */
    older: 'Ältere Briefe im Keller suchen',
    olderLoading: 'Die Eulen stöbern im Keller …',
    /** v3.0: until a chat has its letters (SPEC 8.4). */
    sorting: 'Die Eulen suchen deine Briefe zusammen und sortieren sie …',
    loanOffers:
      'Gerade ist keine deiner Eulen einsatzbereit, die diesen Brief tragen kann. Du kannst eine Leiheule des Tages nehmen: Sie wird erst beim Abschicken geliehen (0,1 Gold, Eulen, die auch Gold tragen, 0,2 Gold).',
    loanOfferHint: 'Leiheule des Tages: {price}, erst beim Abschicken.',
    /** v0.10: the owl cannot carry the chosen parchment. */
    cannotCarryLong: 'Trägt kein langes Pergament.',
    arrival: 'Ankunft bei {name}: ca. {time}',
    returnsAt: 'Wieder zu Hause: ca. {time}',
    noOwl:
      'Gerade ist keine Eule einsatzbereit, und heute kannst du keine Leiheule mehr leihen (oder dir fehlen 0,1 Gold). Schau in die Menagerie oder warte, bis eine deiner Eulen zurück ist.',
    /** v1.5.2: what came with a letter – the same plate for every kind (SPEC 8.4). */
    withGold: 'Mit dabei: {amount}',
    withOwl: 'Mit dabei: die Eule {owl}',
    withChick: 'Mit dabei: das Küken {owl}',
    withSpecies: 'Mit dabei: eine Eule ({species})',
    withSpeciesNamed: 'Mit dabei: die Eule {owl} ({species})',
    withSpeciesChick: 'Mit dabei: ein Küken ({species})',
    withSpeciesChickNamed: 'Mit dabei: das Küken {owl} ({species})',
    withItems: 'Mit dabei: {items}',
    /** v3.1.0: letter drafts (SPEC 8.4). */
    draftSave: 'Als Entwurf speichern',
    draftSaved:
      'Entwurf gespeichert ({time}). Wenn du wiederkommst, steht er hier bereit – nur du kannst ihn lesen.',
    draftRestored: 'Dein Entwurf vom {time} liegt wieder auf dem Schreibtisch.',
    draftDiscard: 'Entwurf verwerfen',
    send: 'Absenden',
    sent: 'Die Eule ist losgeflogen.',
    tooLong: 'Der Text ist zu lang.',
    empty: 'Bitte schreib etwas.',
    burnAll: 'Alle Briefe verbrennen',
    deleteConfirm:
      'Alle deine Briefe in diesem Chat unwiderruflich verbrennen? Dein Gegenüber behält seine Kopien.',
    burnCaption: 'Die Briefe gehen im Kamin in Flammen auf.',
    burnAlt: 'Briefe im Kamin',
    noReply: 'Auf Systemnachrichten kann man nicht antworten.',
    notContact: 'Ihr seid nicht mehr verbunden. Alte Briefe bleiben lesbar.',
  },
  system: {
    contact_confirmed: '{name} und du seid jetzt verbunden.',
    contact_removed: '{name} hat die Verbindung gekappt.',
    contact_renamed: '{old} heißt jetzt {name}.',
    /** v3.3.0: a contact moved (SPEC 7.3). */
    contact_moved: '{name} ist umgezogen und wohnt jetzt {km} km von dir entfernt.',
    contact_moved_same: '{name} ist umgezogen und wohnt jetzt am selben Ort wie du.',
    contact_deleted: 'Das Konto von {name} wurde gelöscht.',
    key_warning: 'Schlüsselwarnung für {name}: Briefe an diesen Kontakt sind gesperrt.',
    letter_returned: 'Ein Brief an {name} wurde nicht zugestellt – die Eule ist umgekehrt.',
    letter_returned_gold: 'Gold an {name} wurde nicht zugestellt – die Eule ist umgekehrt.',
    letter_returned_gift:
      'Das Eulengeschenk an {name} wurde nicht zugestellt – die Eule ist umgekehrt und fliegt zu dir zurück.',
    letter_returned_chick:
      'Das Küken für {name} wurde nicht zugestellt – es ist umgekehrt und fliegt zu dir zurück.',
    password_changed: 'Dein Passwort wurde geändert.',
    two_factor_on:
      'Die Zwei-Faktor-Anmeldung ist jetzt eingeschaltet. Bewahre deine zehn Notfallcodes gut auf – ohne App und ohne Notfallcode kommt niemand mehr in dein Konto, auch du nicht.',
    two_factor_off: 'Die Zwei-Faktor-Anmeldung ist jetzt ausgeschaltet.',
    letters_purged:
      '{count} Briefe aus folgenden Chats wurden gelöscht, weil sie älter als deine Löschfrist waren: {chats}.',
    letters_purged_one:
      '1 Brief aus folgendem Chat wurde gelöscht, weil er älter als deine Löschfrist war: {chats}.',
    letters_purged_alt: 'Alte Briefe im Kamin',
    owl_home: '{owl} ist wieder zu Hause und sitzt schon auf dem Fensterbrett.',
    owl_home_letter:
      '{owl} ist wieder zu Hause, sitzt schon auf dem Fensterbrett und hat einen Antwortbrief dabei.',
    owl_home_letters:
      '{owl} ist wieder zu Hause, sitzt schon auf dem Fensterbrett und hat {count} Antwortbriefe dabei.',
    loan_back_one:
      'Die Leiheule {owl} hat dir einen Antwortbrief gebracht und fliegt jetzt zurück ins Eulenpostamt.',
    loan_back:
      'Die Leiheule {owl} hat dir {count} Antwortbriefe gebracht und fliegt jetzt zurück ins Eulenpostamt.',
    gold_arrived: '{name} hat dir {amount} geschickt – die Eule ist gelandet.',
    owl_gift_received: '{name} hat dir die Eule {owl} geschenkt. Sie wohnt ab jetzt bei dir.',
    /** v0.8: gifts and deletion of control-centre bots. */
    bot_owl_gift:
      '{name} hat dir eine Eule geschenkt ({species}). Sie wohnt ab jetzt bei dir und wartet in der Eulenübersicht auf ihren Namen.',
    /** v3.3.0: an owl of a bot's event that came with its name, or as a chick. */
    bot_owl_gift_named:
      '{name} hat dir die Eule {owl} geschenkt ({species}). Sie wohnt ab jetzt bei dir.',
    bot_owl_gift_chick:
      '{name} hat dir ein Küken geschenkt ({species}). Es wohnt ab jetzt bei dir, wartet in der Eulenübersicht auf seinen Namen und wird in {days} Tagen erwachsen.',
    bot_owl_gift_chick_named:
      '{name} hat dir das Küken {owl} geschenkt ({species}). Es wohnt ab jetzt bei dir und wird in {days} Tagen erwachsen.',
    /** v0.8.2 */
    owl_resting:
      '{owl} ({species}), die Eule von {name}, ist zu Besuch und rastet bei dir bis {until}. Unter „Eulen“ kannst du sie pflegen, ihr eine Antwort mitgeben oder sie weiterfliegen lassen.',
    bot_deleted:
      '{name} hat seine Feder für immer niedergelegt und schreibt keine Briefe mehr. Euer Briefwechsel ist mit ihm verschwunden.',
    chick_gift_received: '{name} hat dir das Küken {owl} geschenkt. In 7 Tagen ist es erwachsen.',
    owl_sick:
      '{owl} ist krank geworden und wird jetzt in der Rettungsstation gepflegt. Schau dort vorbei – mit Medizin, Futter, Wasser und Streicheleinheiten ist {owl} bald wieder gesund.',
    owl_healthy: '{owl} ist wieder gesund und darf wieder nach Hause.',
    /** v1.3: a healed wild owl of the rescue centre stays as a post owl. */
    rescue_joined:
      '{owl} möchte sich nicht von dir trennen und bleibt als Posteule bei dir. Du findest {owl} unter „Meine Eulen“.',
    /** v1.3: more than the Earth's circumference flown. */
    owl_globe:
      '🌍 Was für eine Reise! {owl} ist schon {km} km geflogen – weiter als einmal rund um die Erde. Zur Feier trägt {owl} ab heute die Weltkugel hinter dem Namen: {owl} 🌍',
    /** v1.3.2: the distance from the Earth to the Moon and a million kilometres (SPEC 9.2.1). */
    owl_moon:
      '🌙 Wirklich beeindruckend! {owl} ist inzwischen {km} km geflogen – so weit wie von der Erde bis zum Mond. Zur Feier trägt {owl} ab heute statt der Weltkugel den Mond hinter dem Namen: {owl} 🌙',
    owl_crown:
      '👑 Eine Million Kilometer! {owl} ist schon {km} km geflogen. Selbst die alten Eulen im Postamt rücken jetzt auf der Stange ehrfürchtig zur Seite, wenn {owl} landet. Statt des Mondes trägt {owl} ab heute eine Krone hinter dem Namen: {owl} 👑',
    eggs_laid: '{owl} hat Eier gelegt und brütet jetzt 7 Tage.',
    chicks_hatched:
      'Bei {owl} ist ein Küken geschlüpft. Gib ihm in den nächsten 5 Tagen einen Namen – sonst sucht das Los einen aus.',
    chicks_hatched_gift:
      '🐣 Bei {owl} sind {count} Küken geschlüpft! Wichtig: Eines davon musst du innerhalb von 5 Tagen an einen deiner Kontakte verschenken. Gib den Küken Namen und such unter „Meine Eulen“ ganz oben aus, welches Küken zu wem fliegt. Entscheidest du dich nicht rechtzeitig, entscheidet das Los.',
    /** v1.4: beyond the most own owls all chicks must be given away (9.9). */
    chicks_hatched_gift_all:
      'Bei {owl} sind Küken geschlüpft ({count}). Weil du damit mehr als {max} Eulen hättest – so viele Eulenarten gibt es –, dürfen sie nicht bei dir bleiben: Gib ihnen Namen und verschenke sie innerhalb von 5 Tagen an Kontakte, die noch Platz haben. Erst danach entscheidet das Los.',
    /** v1.5.0: every day until the chick is given away – the last day and the days before. */
    clutch_reminder:
      '🐣 Letzte Erinnerung: Bis morgen um diese Zeit musst du eines deiner Küken an einen Kontakt verschenken – sonst entscheidet das Los, wer es bekommt. Unter „Meine Eulen“ ganz oben suchst du es selbst aus.',
    clutch_reminder_days:
      '🐣 Erinnerung: Eines deiner Küken muss an einen Kontakt verschenkt werden. Du hast noch {days} Tage Zeit – danach entscheidet das Los, wer es bekommt. Unter „Meine Eulen“ ganz oben suchst du es selbst aus.',
    clutch_reminder_all:
      '🐣 Letzte Erinnerung: Bis morgen um diese Zeit müssen deine Küken verschenkt sein – sonst verteilt das Los sie auf deine Kontakte. Unter „Meine Eulen“ ganz oben verschenkst du sie selbst.',
    clutch_reminder_all_days:
      '🐣 Erinnerung: Deine Küken müssen an Kontakte verschenkt werden, die noch Platz haben. Du hast noch {days} Tage Zeit – danach verteilt das Los sie. Unter „Meine Eulen“ ganz oben verschenkst du sie selbst.',
    clutch_lot: 'Das Los hat entschieden: Das Küken {owl} fliegt zu {name}.',
    clutch_kept:
      'Keiner deiner aktiven Kontakte hat noch Platz für ein Küken – die übrigen Küken bleiben bei dir.',
    chick_adult: '{owl} ist erwachsen.',
    loan_expired: 'Die Leiheule {owl} ist nicht losgeflogen und ins Eulenpostamt zurückgekehrt.',
    menagerie_done: '{owl} ist aus dem Eulenpostamt zurück. Lohn: {amount}.',
    /** v1.4: bored and escaped owls (9.2.9), the most own owls (9.2.3). */
    owl_bored:
      '{owl} wirkt unzufrieden und gelangweilt. Seit Wochen hat {owl} keinen Brief mehr zu einem Menschen getragen und schaut sehnsüchtig aus dem Fenster. Schick {owl} in den nächsten {days} Tagen mit einem Brief zu einem deiner Kontakte – sonst sucht sich {owl} ein neues Abenteuer.',
    owl_escaped:
      '{owl} hat sich zu sehr gelangweilt und ist in die Freiheit davongeflogen. Vielleicht trägt {owl} jetzt anderswo Briefe aus – zurück kommt {owl} nicht mehr.',
    owl_limit:
      'Deine Voliere ist voll: Du hast so viele Eulen, wie es Eulenarten gibt ({max}). Solange das so bleibt, kannst du keine Eule kaufen oder von anderen Spielern geschenkt bekommen, geheilte wilde Eulen der Rettungsstation fliegen in die Freiheit, und geschlüpfte Küken musst du verschenken. Ab mehr als 5 Eulen kannst du einzelne in die Freiheit entlassen.',
    bot_owl_gift_full:
      '{name} wollte dir eine Eule schenken ({species}). Weil deine Voliere schon voll ist, ist sie in die Freiheit davongeflogen.',
    /** v1.4: holiday mode (8.10, 9.12). */
    vacation_started:
      'Schöne Ferien! Deine Eulen fliegen jetzt zur Eulenpflegestation auf der Insel Inchlonaig im Loch Lomond und sind bis {until} wieder bei dir. Du musst dich um nichts kümmern.',
    vacation_ended:
      'Willkommen zurück! Der Urlaubsmodus ist vorbei, deine Eulen sind wieder zu Hause – ausgeruht und gut versorgt.',
    vacation_ended_early:
      'Du hast den Urlaubsmodus beendet. Deine Eulen machen sich sofort auf den Heimweg von Inchlonaig.',
    /** v1.5.0: the instance celebrates letters between people (the long text: messages.ts). */
    letters_milestone: '🎉 {count} Briefe zwischen Menschen – die Eulerei feiert!',
    /** v2.0.2: the gift holidays begin (SPEC 9.1.5). */
    gift_holiday_christmas:
      '🎄 Frohe Weihnachten aus dem Eulenpostamt! Bis {until} drücken die Posteulen beide Augen zu: Wer aktiv dabei ist, kann so oft Gold und Eulen verschenken und im Eulenbasar tauschen, wie er möchte – mach anderen eine Freude! Danach gelten wieder die üblichen Regeln, und ein Geschenk aus diesen Tagen zählt dann mit.',
    gift_holiday_easter:
      '🥚 Frohe Ostern aus dem Eulenpostamt! Bis {until} drücken die Posteulen beide Augen zu: Wer aktiv dabei ist, kann so oft Gold und Eulen verschenken und im Eulenbasar tauschen, wie er möchte – mach anderen eine Freude! Danach gelten wieder die üblichen Regeln, und ein Geschenk aus diesen Tagen zählt dann mit.',
    deletion_warning:
      'Dein Konto wird in 30 Tagen gelöscht, wenn du dich nicht anmeldest. Jede Nutzung der App verhindert das.',
    deletion_cancelled: 'Die Löschung deines Kontos wurde abgebrochen.',
    broadcast: '{text}',
    /** v1.3.1: owl biscuits or treats of a bot (in the pouch). */
    bag_gift_biscuits:
      '{name} hat dir {count} Eulenkekse in den Brief gelegt. Sie liegen jetzt in deinem Beutel – solange welche darin sind, kostet Füttern nichts.',
    bag_gift_biscuits_one:
      '{name} hat dir einen Eulenkeks in den Brief gelegt. Er liegt jetzt in deinem Beutel – einmal Füttern kostet dich nichts.',
    bag_gift_treats:
      '{name} hat dir {count} Leckerlis in den Brief gelegt. Sie liegen jetzt in deinem Beutel und schmecken jeder Eule – solange welche darin sind, kosten Leckerlis nichts.',
    bag_gift_treats_one:
      '{name} hat dir ein Leckerli in den Brief gelegt. Es liegt jetzt in deinem Beutel und schmeckt jeder Eule – einmal Naschen kostet dich nichts.',
    /** v1.5.1: mealworms for chicks of a bot (in the pouch). */
    bag_gift_mealworms:
      '{name} hat dir {count} Mehlwürmer in den Brief gelegt. Sie liegen jetzt in deinem Beutel – solange welche darin sind, kostet der Mehlwurm für deine Küken nichts.',
    bag_gift_mealworms_one:
      '{name} hat dir einen Mehlwurm in den Brief gelegt. Er liegt jetzt in deinem Beutel – einmal Küken füttern kostet dich nichts.',
    /** v1.3.1: the privilege set by the admin (SPEC 9.1.7). */
    privilege_granted:
      'Der Admin hat dir einen Sonderstatus gegeben: Ab sofort hast du unbegrenzt Gold und darfst so viel Gold und so viele Eulen verschenken, wie du möchtest.',
    privilege_granted_until:
      'Der Admin hat dir bis {until} einen Sonderstatus gegeben: Bis dahin hast du unbegrenzt Gold und darfst so viel Gold und so viele Eulen verschenken, wie du möchtest.',
    privilege_ended:
      'Dein Sonderstatus ist beendet. Ab jetzt gilt wieder dein gewohnter Kontostand, und fürs Verschenken gelten wieder die üblichen Regeln.',
    /** v2.0.0: the owl bazaar (SPEC 9.13). */
    bazaar_trade:
      'Tausch im Eulenbasar: {owl} zieht zu einem neuen Zuhause. Dafür kommt eine Eule zu dir ({species}, {sex}) – sie wartet unter „Meine Eulen“ auf ihren Namen.',
    bazaar_trade_chick:
      'Tausch im Eulenbasar: {owl} zieht zu einem neuen Zuhause. Dafür kommt ein Küken zu dir ({species}, {sex}) – es wartet unter „Meine Eulen“ auf seinen Namen.',
    bazaar_offer_expired: 'Dein Angebot mit {owl} im Eulenbasar ist nach zwei Wochen abgelaufen.',
    bazaar_offer_removed:
      'Dein Angebot mit {owl} im Eulenbasar wurde entfernt, weil {owl} gerade nicht getauscht werden kann.',
    bazaar_offers_closed:
      'Deine {count} Angebote im Eulenbasar wurden entfernt, weil du gerade nicht tauschen darfst.',
    bazaar_offers_closed_one:
      'Dein Angebot im Eulenbasar wurde entfernt, weil du gerade nicht tauschen darfst.',
  },
  /** v1.3.1: the pouch with owl biscuits and treats (Postamt, Meine Eulen, Rettungsstation). */
  bag: {
    text: 'In deinem Beutel befinden sich noch {items}.',
    and: ' und ',
    biscuits: '{count} Eulenkekse',
    biscuitsOne: '1 Eulenkeks',
    treats: '{count} Leckerlis',
    treatsOne: '1 Leckerli',
    mealworms: '{count} Mehlwürmer',
    mealwormsOne: '1 Mehlwurm',
  },
  /** v0.7.2: remaining times – under an hour in minutes; v0.8.5 written out (no "Min.."). */
  duration: {
    minute: '1 Minute',
    minutes: '{n} Minuten',
    hour: '1 Stunde',
    hours: '{n} Stunden',
  },
  /** v0.7.1: a short message to the admin (settings). */
  feedback: {
    title: 'Nachricht an den Admin',
    intro:
      'Klemmt etwas, oder hast du eine Idee, wie PostEulen schöner wird? Schreib dem Admin dieser PostEulen-Instanz eine kurze Nachricht – höchstens 300 Zeichen, eine pro Tag.',
    notEncrypted:
      'Diese Nachricht ist nicht verschlüsselt: Sie liegt lesbar auf dem Server (ohne deinen Namen) und wird nach 90 Tagen gelöscht. Schreib nichts Vertrauliches hinein.',
    label: 'Deine Nachricht',
    counter: '{count} von {max} Zeichen',
    send: 'An den Admin schicken',
    sent: 'Danke! Deine Nachricht ist beim Admin angekommen.',
    blocked: 'Heute hast du schon eine Nachricht geschickt. Die nächste geht ab {time}.',
    empty: 'Bitte schreib etwas.',
    tooLong: 'Die Nachricht ist zu lang (höchstens 300 Zeichen).',
  },
  /** v0.7: greeting on the overview by the time of day at the (fictional) home. */
  greeting: {
    morning: 'Guten Morgen, {name}!',
    day: 'Guten Tag, {name}!',
    evening: 'Guten Abend, {name}!',
    night: 'Hallo {name}, du Nachteule!',
    localTime: 'Bei dir zu Hause ist es gerade {time} Uhr.',
  },
  news: {
    title: 'Neuigkeiten',
    letter_arrived: 'Eine Eule ist mit einem Brief gelandet.',
    gold_arrived: 'Eine Eule hat dir Gold gebracht.',
    owl_gift: 'Dir wurde eine Eule geschenkt.',
    chick_gift: 'Dir wurde ein Küken geschenkt.',
    eggs_laid: 'Eine deiner Eulen hat Eier gelegt.',
    chicks_hatched: 'Küken sind geschlüpft.',
    deletion_warning: 'Dein Konto wird bald wegen Inaktivität gelöscht.',
    broadcast: 'Es gibt eine Nachricht für alle.',
    owl_home: 'Eine deiner Eulen ist wieder zu Hause.',
    owl_home_letters: 'Eine deiner Eulen ist mit Post wieder zu Hause.',
    owl_resting: 'Eine Eule rastet bei dir.',
    letter_resting: 'Eine Eule hat Post gebracht und rastet bei dir.',
    contact_confirmed: 'Ein neuer Kontakt ist jetzt mit dir verbunden.',
    donation: 'Die Eulen haben eine kleine Bitte an dich.',
    owl_sick: 'Eine deiner Eulen ist krank geworden.',
    bazaar_trade: 'Jemand hat im Eulenbasar mit dir getauscht.',
    bazaar_owl: 'Deine neue Eule aus dem Eulenbasar ist gelandet.',
  },
  push: {
    title: 'Benachrichtigungen',
    stateConfirmed: 'aktiv und bestätigt',
    stateUnconfirmed: 'nicht bestätigt',
    stateTesting: 'wird geprüft …',
    stateUnavailable: 'nicht verfügbar',
    stateOff: 'nicht eingerichtet',
    enable: 'Benachrichtigungen einrichten',
    test: 'Test-Benachrichtigung senden',
    testBody: 'Benachrichtigungen sind aktiv.',
    letterBody: 'Eine Eule ist mit einem Brief gelandet.',
    goldBody: 'Eine Eule hat dir Gold gebracht.',
    giftBody: 'Eine Eule ist bei dir eingezogen.',
    chickBody: 'Ein Küken ist bei dir eingezogen.',
    eggsBody: 'Eine deiner Eulen hat Eier gelegt.',
    hatchedBody: 'Küken sind geschlüpft.',
    deletionBody: 'Dein Konto wird bald wegen Inaktivität gelöscht.',
    broadcastBody: 'Es gibt eine Nachricht für alle.',
    homeBody: 'Eine deiner Eulen ist wieder zu Hause.',
    homeLettersBody: 'Eine deiner Eulen ist mit Post wieder zu Hause.',
    restingBody: 'Eine Eule rastet bei dir.',
    /** v1.2.4 */
    letterRestingBody: 'Eine Eule hat Post gebracht und rastet bei dir.',
    contactBody: 'Ein neuer Kontakt ist jetzt mit dir verbunden.',
    donationBody: 'Die Eulen haben eine kleine Bitte an dich.',
    sickBody: 'Eine deiner Eulen ist krank geworden.',
    newsBody: 'Es gibt Neuigkeiten bei PostEulen.',
    headerHint: 'Benachrichtigungen sind noch nicht eingerichtet – so geht’s',
    headerHide: 'Ausblenden bis zur nächsten Anmeldung',
    iosHint:
      'Auf iPhone und iPad gibt es Benachrichtigungen nur, wenn PostEulen über „Zum Home-Bildschirm“ installiert ist.',
    denied:
      'Benachrichtigungen wurden im Browser abgelehnt. Du kannst sie in den Website-Einstellungen wieder erlauben.',
    failedTitle: 'Die Test-Benachrichtigung ist nicht angekommen.',
    intro:
      'Auf Wunsch sagt dir PostEulen Bescheid, wenn eine Eule bei dir landet. Das klappt in der App auf dem Startbildschirm – auf Android mit Chrome und auf dem iPhone mit Safari. Ohne Benachrichtigungen kommt deine Post trotzdem an; du siehst sie, sobald du hineinschaust.',
    failedHint:
      'Versuch es später noch einmal. Klappt es dann immer noch nicht, findest du in der Hilfe ausführliche Tipps – auch für besondere Handys.',
    helpLink: 'Hilfe zu Benachrichtigungen',
    degoogledTitle: 'Android ohne Google-Dienste (LineageOS, GrapheneOS)',
    degoogled1:
      'Chrome, Brave, Vanadium und Cromite liefern Benachrichtigungen nur über Google-Dienste. Ohne diese kommt nichts an – auch beim normalen Firefox nicht.',
    degoogled2:
      'Weg 1: IronFox oder Fennec (F-Droid) plus eine UnifiedPush-App wie Sunup oder ntfy. In IronFox: Einstellungen → IronFox-Einstellungen → Verschiedenes → „Use UnifiedPush“ einschalten und den Browser neu starten. Benachrichtigungen für PostEulen erlauben (IronFox blockiert sie zunächst: Datenschutz und Sicherheit → Website-Einstellungen → Berechtigungen → Benachrichtigungen → „Erlauben erfragen“). Unter GrapheneOS eventuell für IronFox den Exploit-Schutz „Dynamic code loading via storage“ erlauben.',
    degoogled3:
      'Weg 2: GrapheneOS mit „Sandboxed Google Play“ und Chrome (die Play-Dienste brauchen eine Akku-Ausnahme).',
    degoogled4: 'Ohne beides kommen Briefe trotzdem an – du siehst sie beim Öffnen der App.',
    /** v2.0.0: the owl bazaar (SPEC 9.13). */
    bazaarTradeBody: 'Jemand hat im Eulenbasar mit dir getauscht.',
    bazaarOwlBody: 'Deine neue Eule aus dem Eulenbasar ist gelandet.',
  },
  bots: {
    helpHint: 'Lieber selbst nachlesen?',
    helpLink: 'Zur Hilfe',
    label: 'Bot',
    notice:
      'Briefe an Bots sind nicht Ende-zu-Ende-verschlüsselt. Sie liegen lesbar auf dem Server und werden zum Beantworten an einen KI-Anbieter übermittelt (OpenAI oder OpenRouter).',
    crisis:
      'Geht es dir nicht gut? Hilfe gibt es sofort und anonym: TelefonSeelsorge Deutschland 0800 111 0 111, Österreich 142, Schweiz 143. Im Notfall: 112.',
    writableFrom: 'Diesem Bot kannst du wieder ab {time} schreiben (ein Brief pro Kalendertag).',
    type_explainer: 'erklärt dir PostEulen',
    /** v0.8: bots of the control centre. */
    type_central: 'Brieffigur',
    botOwlOnly:
      'Diesem Bot kannst du nur antworten, solange seine Eule bei dir rastet (unter „Eulen“: „Antwort … mitgeben“).',
    pictureAlt: 'Bild {n} von {name}',
    /** v0.8.5: pictures open full screen. */
    pictureOpen: 'Bild vergrößern',
    pictureClose: 'Tippen, klicken oder Escape schließt das Bild.',
    title: 'Bots',
    remove: '{name} entfernen',
    removeAllTitle: 'Bots',
    removeAllIntro:
      'Der Erklärbär und andere Brieffiguren antworten per KI. Brauchst du sie nicht, kannst du alle auf einmal entfernen – dann schreiben dir auch künftige Bots nie. Einzelne entfernst du in ihrem Chat.',
    removeAll: 'Alle Bots entfernen',
    removeAllConfirm:
      'Wirklich alle Bots entfernen, auch den Erklärbären und alle künftigen Bots? Das ist endgültig: Ihre Chats, ihr Gedächtnis und noch geplante Briefe und Geschenke verschwinden, und kein Bot schreibt dir je wieder.',
    removedAll: 'Alle Bots sind entfernt.',
    noneLeft: 'Du hast keine Bots mehr.',
    removeConfirm:
      '{name} wirklich entfernen? Das ist endgültig: Chat, Gedächtnis und noch geplante Briefe und Goldsendungen verschwinden.',
  },
  owls: {
    none: 'Du hast noch keine Eulen. In der Menagerie kannst du eine kaufen.',
    toMenagerie: 'Zur Menagerie',
    unnamed: 'Neue Eule',
    female: 'weiblich',
    /** v1.2.4: kilometres an own owl has flown in all (line below its name). */
    kmFlown: '{km} km',
    male: 'männlich',
    energy: 'Energie {energy} von {max}',
    motivation: 'Motivation {value} %',
    speed: 'Geschwindigkeit {speed} km/h',
    recovery: 'Erholung {recovery} %/h',
    ownCountHint:
      'Du hast {count} von höchstens {max} eigenen Eulen (Küken zählen mit, Leiheulen nicht).',
    ownCountFull:
      'Deine Voliere ist voll: Du hast {count} von höchstens {max} eigenen Eulen (Küken zählen mit, Leiheulen nicht).',
    motivationHint:
      'Motivation (80 % bis 120 %) sinkt jede Nacht um 10 Prozentpunkte. Wasser, Streicheln, Eulenkeks und Lieblingsleckerli heben sie jeweils einmal am Tag um 10 Prozentpunkte. Sie zählt für die nächste Strecke – beim Abflug von zu Hause und neu bei jedem Weiterflug von einem Empfänger: Energie, Geschwindigkeit und Erholung unterwegs verändern sich um den angezeigten Anteil. Zwei verschiedene Pflege-Aktionen an einem Tag schützen außerdem vor Krankheit. Und schick deine Eulen immer wieder mit Briefen zu Menschen – wer drei Wochen lang keinen trägt, langweilt sich.',
    stateHome: 'zu Hause',
    stateFlying: 'unterwegs',
    flyingLetter: 'Fliegt gerade einen Brief zu {names}.',
    flyingGold: 'Bringt gerade Gold zu {names}.',
    flyingHome: 'Fliegt nach Hause.',
    flyingGift: 'Fliegt als Geschenk zu {names}.',
    flyingChick: 'Bringt ein Küken zu {names}.',
    sleepingTo: 'Schläft auf dem Weg zu {names}.',
    sleepingHome: 'Schläft auf dem Heimweg.',
    /** v1.5.1: planned delivery – the nap shortly before the recipient. */
    waitingTo: 'Hält kurz vor {names} ein Nickerchen und kommt wie geplant an.',
    /** v1.3: a sick owl is nursed in the rescue centre (SPEC 8.13). */
    stateRescue: 'Krank – wird in der Rettungsstation gepflegt (Genesung {progress} %).',
    toRescue: 'Zur Rettungsstation',
    perchRescueAlt: 'Leere Stange',
    /** v1.3: the rule on gifts, as the players learn it (SPEC 9.1.5). */
    giftRule:
      'Nur aktive Spieler können alle zwei Wochen Gold oder eine Eule verschenken oder im Eulenbasar tauschen.',
    /** v1.5.2: held back only by a gift in the last two weeks (SPEC 9.1.5). */
    giftRecent:
      'Du hast in den letzten zwei Wochen schon Gold oder eine Eule verschenkt oder getauscht. Ab dem {time} kannst du wieder etwas verschenken.',
    /** v2.0.2: the gift holidays (SPEC 9.1.5). */
    giftHoliday:
      'Feiertage im Eulenpostamt: Bis {time} kannst du so oft Gold und Eulen verschenken, wie du möchtest. Danach zählt dein letztes Geschenk wieder für zwei Wochen.',
    stateBrooding: 'Brütet bis {until}.',
    stateMenagerie: 'Hilft im Eulenpostamt aus bis {until}.',
    loanUntil: 'Leiheule – muss bis {until} losfliegen.',
    chick: 'Küken – erwachsen ab {until}.',
    /** v1.4: lent to the post office, once per owl and quarter (SPEC 9.7). */
    lend: 'An das Postamt verleihen (7 Tage)',
    lendConfirm:
      '{name} für 7 Tage an das Eulenpostamt verleihen? Danach gibt es {amount}. Jede Eule kann nur einmal im Quartal aushelfen.',
    chickNameTitle: 'Wie soll dein Küken heißen?',
    clutchTitle: '🐣 Wichtig: Ein Küken verschenken',
    clutchIntro:
      'Bei zwei oder drei Küken musst du eines an einen Kontakt verschenken – so sind die Regeln der Eulerei. Such bis {until} selbst aus, welches Küken zu wem kommt; sonst entscheidet das Los (dann ohne Begleitbrief, mit einer kostenlosen Eule des Postamts). Küken fliegen noch nicht selbst: Eine Eule, die Gold tragen kann, bringt sie hin.',
    /** v1.4: beyond the most own owls all chicks of the clutch (SPEC 9.9). */
    clutchTitleAll: '🐣 Wichtig: Küken verschenken',
    clutchIntroAll:
      'Mit diesen Küken hättest du mehr Eulen, als es Eulenarten gibt – deshalb musst du alle verschenken, eines nach dem anderen, an Kontakte, die noch Platz haben. Was bis {until} nicht verschenkt ist, verteilt das Los (dann ohne Begleitbrief, mit einer kostenlosen Eule des Postamts). Küken fliegen noch nicht selbst: Eine Eule, die Gold tragen kann, bringt sie hin.',
    clutchChick: 'Welches Küken?',
    clutchNameFirst: 'Bitte gib dem Küken zuerst einen Namen.',
    /** v1.5.0: no active contact has room for a chick right now (9.9). */
    clutchNoRecipients:
      'Gerade hat keiner deiner aktiven Kontakte Platz für ein Küken. Bleibt das bis {until} so, darfst du alle Küken behalten.',
    /** v1.1: with the times of the journey, as on the map. */
    nextStop: 'Nächster Halt: {name} um ca. {time}.',
    backAt: 'Voraussichtlich zurück in {duration} (ca. {time}).',
    and: ' und ',
    pet: 'Streicheln',
    water: 'Wasser geben',
    feed: 'Eulenkeks ({price})',
    snack: '{snack} geben ({price})',
    /** v1.5.0: a chick gets a mealworm once a day (SPEC 9.3, 9.9). */
    mealworm: 'Mehlwurm ({price})',
    /** v1.3.1: instead of the price – from the pouch, or free (bot owls, privileged players). */
    fromBag: 'aus dem Beutel',
    free: 'kostenlos',
    /** v0.10: send gold with this owl (only owls that carry gold). */
    sendGold: 'Gold verschicken',
    /** v0.10: carrying capacity of the species (purchase, loan offers, owl cards). */
    cargo_short: 'Trägt kurzes Pergament',
    cargo_long: 'Trägt kurzes und langes Pergament',
    cargo_gold: 'Trägt kurzes und langes Pergament sowie Gold',
    rename: 'Umbenennen',
    gift: 'Verschenken',
    release: 'In die Freiheit entlassen',
    releaseTitle: '{name} in die Freiheit entlassen',
    releaseIntro:
      'Eine freigelassene Eule kommt nie wieder zurück – sie ist danach unwiderruflich fort, samt Namen und Energie.',
    releaseNameLabel: 'Tippe zur Bestätigung den Namen der Eule ein: {name}',
    releaseNext: 'Weiter',
    releaseSure:
      'Bist du ganz sicher? {name} fliegt für immer davon. Das lässt sich nicht rückgängig machen.',
    releaseFinal: 'Ja, {name} endgültig freilassen',
    releasedFree: '{name} fliegt in die Freiheit davon',
    releaseDone: '{name} ist in die Freiheit geflogen.',
    /** v1.2.1: owls ready for post on top (by energy), then the others (by return). */
    readyGroup: 'Bereit für Post',
    busyGroup: 'Unterwegs oder beschäftigt',
    /** v1.2.1: behind the name of a loan owl in the owl overview. */
    loanMark: '(Leiheule)',
    guestGroup: 'Zu Gast bei dir',
    guestBanner: 'Nur zur Rast hier!',
    guestUntil: 'Fliegt spätestens {time} weiter.',
    guestOf: 'Eule von {name}',
    guestLoanOf: 'Leiheule von {name}',
    guestHint:
      'Du kannst sie pflegen, damit sie gestärkt weiterfliegt, und ihr eine Antwort an {name} mitgeben – dann fliegt sie sofort los.',
    /** v0.8.5: the owl still has letters for others (their names stay private). */
    guestHintOnward:
      'Du kannst sie pflegen, damit sie gestärkt weiterfliegt, und ihr eine Antwort an {name} mitgeben. Dann fliegt sie sofort weiter: Zuerst stellt sie ihre übrigen Briefe zu, danach bringt sie deine Antwort zu {name}.',
    guestReply: 'Antwort an {name} mitgeben',
    /** v0.8.2 */
    guestSendOn: 'Weiterfliegen lassen',
    guestSendOnConfirm: '{name} jetzt ohne Antwort weiterfliegen lassen?',
    restingAt: 'Rastet bei {name} bis {until}.',
    flyingDayAlt: '{name} im Flug',
    flyingNightAlt: '{name} im Nachtflug',
    sleepDayAlt: '{name} schläft unterwegs',
    sleepNightAlt: '{name} rastet nachts',
    napAlt: '{name} hält ein Nickerchen',
    /** v0.10: an owl at home with a motivation of 80 %. */
    grumpyAlt: '{name} schaut grummelig',
    broodingAlt: '{name} brütet',
    perchAlt: 'Leere Stange',
    /** v1.4: bored (SPEC 9.2.9) and on holiday (SPEC 9.12). */
    boredAlt: '{name} langweilt sich',
    perchVacationAlt: 'Leere Stange',
    vacationOut:
      'Fliegt in den Urlaub zur Eulenpflegestation auf Inchlonaig im Loch Lomond (Ankunft ca. {arrives}). Wieder zu Hause ca. {time}.',
    vacationOutTurn:
      'Fliegt in Richtung Inchlonaig und kehrt rechtzeitig um – für diesen Urlaub ist die Insel zu weit. Wieder zu Hause ca. {time}.',
    vacationStay:
      'Erholt sich in der Eulenpflegestation auf Inchlonaig. Fliegt ca. {leaves} los und ist ca. {time} wieder zu Hause.',
    vacationBack: 'Fliegt aus dem Urlaub heim. Wieder zu Hause ca. {time}.',
    vacationIsland: 'Im Urlaub auf Inchlonaig.',
    /** v1.4: a visiting owl sent on without a reply flies off free (freedom picture). */
    guestFlewOn: '{name} fliegt ohne Brief davon',
    /** v0.8.5 */
    perchRestingAlt: 'Leere Stange',
    write: 'Brief schreiben',
    writeTitle: 'Brief mit {name} schicken',
    writeIntro:
      'An wen soll der Brief gehen? Wähle bis zu 3 Kontakte – oder einen Bot, der bekommt seine Briefe nur einzeln. Danach öffnet sich der Briefwechsel mit dieser Eule.',
    writeContacts: 'Kontakte',
    writeBots: 'Bots',
    writeGo: 'Weiter zum Brief',
    writeNobody:
      'Gerade kannst du niemandem schreiben. Füge im Adressbuch einen Kontakt hinzu – ihr müsst euch beide eintragen.',
    homeDayAlt: '{name} am Fenster',
    homeNightAlt: '{name} bei Kerzenschein',
    /** v1.4.2: the feeding elf owl in the info text of the start page. */
    feedingAlt: '{name} beim Fressen',
    nameTitle: 'Wie soll dein Neuzugang heißen? ({species})',
    renameTitle: 'Neuer Name für {name}',
    nameLabel: 'Name (2–20 Zeichen)',
    nameSex: 'Geschlecht: {sex}',
    nameHint:
      'Die erste Benennung ist frei, danach kann eine Eule einmal pro Kalenderjahr umbenannt werden.',
    save: 'Speichern',
    cancel: 'Abbrechen',
    giftTitle: '{name} verschenken',
    giftIntro:
      'Die Eule fliegt selbst zu deinem Kontakt und gehört ihm ab der Ankunft. Geschenke können nicht abgelehnt werden.',
    /** v2.0.1: a chick goes at any time, free of the rule for gifts (SPEC 9.9). */
    giftIntroChick:
      'Küken fliegen noch nicht selbst: Eine Eule, die Gold tragen kann, bringt das Küken zu deinem Kontakt, und es gehört ihm ab der Ankunft. Küken kannst du jederzeit verschenken – das berührt weder deine anderen Geschenke noch den Eulenbasar. Wer ein Küken geschenkt bekommt, kann es nicht weiterverschenken. Geschenke können nicht abgelehnt werden.',
    giftTo: 'An',
    withCover: 'Begleitbrief mitgeben (kurzes Pergament, kostenlos)',
    coverText: 'Begleitbrief',
    giftArrival: 'Ankunft bei {name}: ca. {time}',
    giftSend: 'Verschenken',
    giftSent: '{name} fliegt jetzt zu {recipient}.',
    /** v3.3.0: a chick carried by an owl that carries gold (SPEC 9.9). */
    chickGiftSent: '{owl} bringt {name} jetzt zu {recipient}.',
    carrier: 'Welche Eule bringt das Küken?',
    carrierHint:
      'Eine Eule, die Gold tragen kann: eine eigene oder eine Leiheule aus dem Eulenpostamt (zum üblichen Preis). Eigene Eulen fliegen danach nach Hause.',
    carrierLoading: 'Die Eulen werden gefragt …',
    carrierNone:
      'Gerade kann keine Eule das Küken bringen: Du brauchst eine eigene Eule, die Gold tragen kann und zu Hause ist, oder eine passende Leiheule im Eulenpostamt, die du bezahlen kannst.',
    carrierLoan: 'Leiheule {owl} – {price}',
    carrierFree: '{owl} – kostenlose Eule des Postamts',
    carrierArrival: 'Ankunft ca. {time}',
    overlayClose: 'Bild schließen',
    departs: '{name} fliegt los',
    arrives: '{name} ist gelandet',
    /** v1.1: landing with a letter, shown at the first opportunity. */
    arrivesFrom: '{name} ist gelandet und bringt dir Post von {from}.',
    backHome: '{name} ist wieder zu Hause',
    /** v3.1.0: an own owl fell ill (SPEC 9.8), shown once at the next opportunity. */
    fellIll: '{name} ist krank geworden und wird jetzt in der Rettungsstation gepflegt',
    flewOff: '{name} ist in die Freiheit davongeflogen',
    backHomeLetter: '{name} ist wieder zu Hause – mit einem Antwortbrief',
    backHomeLetters: '{name} ist wieder zu Hause – mit {count} Antwortbriefen',
    feeding: '{name} lässt es sich schmecken',
    drinking: '{name} trinkt einen Schluck',
    snacking: '{name} genießt {snack}',
    petting: '{name} genießt das Streicheln',
    /** v1.5.0: a chick and its mealworm. */
    mealwormEating: '{name} verputzt einen Mehlwurm',
  },
  /** v1.3: the owl rescue centre (SPEC 8.13; texts of the client, lightly edited). */
  rescue: {
    intro:
      'Herzlich willkommen in der Eulenrettungsstation. Hier kannst du dabei helfen, kranke und verletzte Eulen gesund zu pflegen.',
    enter: 'Eintreten',
    inside:
      'Unsere kranken und verletzten Eulen freuen sich, wenn sich jemand um sie kümmert, bis es ihnen wieder besser geht. Medizin verabreichen, Streicheln, Füttern und Wasser geben hilft ihnen dabei, schneller wieder gesund zu werden. Während einige Eulen anschließend dankbar in die Freiheit zurückflattern, kommt es manchmal auch vor, dass sie sich dafür entscheiden, als Posteule bei den Menschen zu bleiben, die sie gepflegt haben. Wer weiß? Vielleicht ist dies der Beginn einer wunderbaren Freundschaft.',
    insideOwn:
      'Wenn du deine eigene kranke Eule hier pflegst, kommt sie anschließend selbstverständlich wieder mit dir nach Hause.',
    rules:
      'Jede Hilfe zählt einmal am Tag: Wasser, Streicheln, Medizin, Füttern und Leckerli. Gestreichelt werden möchten die Eulen so oft du magst. Wasser, Streicheln und Medizin kosten nichts.',
    ownTitle: 'Deine Eulen in Pflege',
    wildTitle: 'Kranke Eulen',
    progress: 'Wieder gesund: {progress} %',
    medicine: 'Medizin geben',
    feed: 'Füttern (Eulenkeks, {price})',
    snack: '{snack} geben ({price})',
    pet: 'Streicheln',
    water: 'Wasser geben',
    medicineCaption: '{name} bekommt Medizin.',
    healed: '{name} ist wieder gesund. Danke, dass du dich um {name} gekümmert hast.',
    goHome: '{name} darf wieder nach Hause.',
    findOut: 'Herausfinden, wohin {name} fliegt',
    freedom: '{name} macht sich dankbar auf den Weg zurück in die Freiheit.',
    stays: '{name} möchte sich nicht von dir trennen, sondern sich dir als Posteule anschließen.',
    healedHint: '{name} ist wieder gesund!',
    sickAlt: '{name} ist krank',
    pictureDay: 'Rettungsstation bei Tag',
    pictureNight: 'Rettungsstation bei Nacht',
    insideDay: 'In der Rettungsstation',
    insideNight: 'Nachts in der Rettungsstation',
  },
  menagerie: {
    intro:
      'Die Menagerie: Hier kannst du Eulen kaufen. Leiheulen gibt es im Eulenpostamt – dorthin kannst du auch eigene Eulen verleihen.',
    /** v0.10: picture of the place, by day or by night at the player's home. */
    pictureDay: 'Menagerie bei Tag',
    pictureNight: 'Menagerie bei Nacht',
    /** v1.1 */
    pictureChristmasDay: 'Verschneite Menagerie',
    pictureChristmasNight: 'Verschneite Menagerie bei Nacht',
    /** v1.2.1: the entrance leads inside, where the owls for sale are. */
    enter: 'Menagerie betreten',
    insideDay: 'In der Menagerie',
    insideNight: 'Nachts in der Menagerie',
    insideChristmasDay: 'Weihnachten in der Menagerie',
    insideChristmasNight: 'Weihnachtsnacht in der Menagerie',
    buyTitle: 'Eulen kaufen',
    price: 'Preis: {price}',
    stats: 'Energie {energy} · Geschwindigkeit {speed} km/h · Erholung {recovery} %/h',
    mythical: 'Ein Phönix wird nie verliehen, legt keine Eier und hilft nicht im Eulenpostamt aus.',
    buy: '{species} kaufen',
    buyConfirm: '{species} wirklich für {price} kaufen?',
    limit: `Du hast schon ${MAX_OWLS} eigene Eulen – so viele, wie es Eulenarten gibt. Mehr gehen nicht.`,
  },
  /** v2.0.0: the owl bazaar – players swap owls one for one, anonymously (SPEC 9.13). */
  bazaar: {
    title: 'Eulenbasar',
    enter: 'Eulenbasar betreten',
    /** v2.0.1: the picture on top of the bazaar (SPEC 9.13). */
    pictureDay: 'Eulenbasar bei Tag',
    pictureNight: 'Eulenbasar bei Nacht',
    intro:
      'Im Eulenbasar tauschen Eulenhalter ihre Eulen – eine gegen eine, ganz ohne Gold. Niemand erfährt, wer ein Angebot gemacht hat oder mit wem du tauschst, und nichts verrät, wo die andere Eule wohnt.',
    rules:
      'Ein Tausch zählt für beide wie ein Eulengeschenk: Danach könnt ihr zwei Wochen lang weder Gold noch eine Eule verschenken und nicht tauschen. Die getauschte Eule erledigt noch ihren Auftrag, fliegt dann zu ihrem neuen Zuhause, behält ihre Kilometer und bekommt dort einen neuen Namen. Auch Küken lassen sich tauschen – sie bringt eine Eule des Postamts.',
    /** v2.0.2: the gift holidays (SPEC 9.1.5). */
    rulesHoliday:
      'Feiertage im Eulenpostamt: Bis {time} kannst du so oft tauschen und verschenken, wie du möchtest. Danach zählt dein letzter Tausch wie ein Eulengeschenk für zwei Wochen. Die getauschte Eule erledigt noch ihren Auftrag, fliegt dann zu ihrem neuen Zuhause, behält ihre Kilometer und bekommt dort einen neuen Namen. Auch Küken lassen sich tauschen – sie bringt eine Eule des Postamts.',
    closed:
      'Gerade darfst du nicht tauschen: Nur aktive Spieler können alle zwei Wochen Gold oder eine Eule verschenken oder im Eulenbasar tauschen.',
    closedUntil:
      'Du hast in den letzten zwei Wochen schon Gold oder eine Eule verschenkt oder getauscht. Ab dem {time} kannst du wieder tauschen.',
    offersTitle: 'Angebote',
    offersNone:
      'Gerade bietet niemand eine Eule an. Schau später wieder vorbei – oder mach selbst ein Angebot.',
    offersAgain: 'Bei jedem Besuch liegen andere Angebote aus.',
    offered: '{species}, {sex}',
    /** v3.3.4: chicks are swapped, too (SPEC 9.13). */
    offeredChick: '{species} (Küken), {sex}',
    wanted: 'Gesucht: {wish}',
    anySpecies: 'beliebige Art',
    anySex: 'beliebiges Geschlecht',
    /** v3.3.5: a wish without species and sex (SPEC 9.13). */
    anyChick: 'irgendein Küken',
    anyAge: 'Küken oder erwachsen',
    adult: 'erwachsen',
    chick: 'Küken',
    female: 'weiblich',
    male: 'männlich',
    daysLeft: 'noch {count} Tage',
    dayLeft: 'noch 1 Tag',
    validity: 'Verbleibende Gültigkeit',
    swap: 'Tauschen',
    noMatch: 'Keine deiner Eulen passt gerade.',
    swapTitle: 'Eule tauschen',
    swapPick: 'Welche deiner Eulen gibst du dafür?',
    swapConfirm:
      '{name} gegen die angebotene Eule tauschen? {name} zieht dann in ein neues Zuhause. Danach kannst du zwei Wochen lang weder Gold noch eine Eule verschenken und nicht tauschen.',
    swapConfirmHoliday:
      '{name} gegen die angebotene Eule tauschen? {name} zieht dann in ein neues Zuhause. Bis {time} darfst du trotzdem weiter tauschen und verschenken; danach zählt dieser Tausch zwei Wochen lang wie ein Geschenk.',
    swapYes: 'Ja, tauschen',
    swapDone: 'Getauscht! Deine neue Eule wartet unter „Meine Eulen“ auf ihren Namen.',
    mineTitle: 'Deine Angebote',
    mineNone: 'Du hast gerade kein Angebot im Basar.',
    mineCount: '{count} von {max} Angeboten',
    newOffer: 'Neues Angebot',
    edit: 'Ändern',
    remove: 'Zurückziehen',
    removeConfirm: 'Angebot mit {name} wirklich zurückziehen?',
    formNew: 'Neues Angebot',
    formEdit: 'Angebot ändern',
    formOwl: 'Deine Eule',
    formSpecies: 'Gesuchte Art',
    formSex: 'Gesuchtes Geschlecht',
    formAge: 'Gesuchtes Alter',
    formHint:
      'Gib mindestens die Art oder das Geschlecht an – oder wähle beim Alter „Küken“, wenn dir jedes Küken recht ist. Ein Phönix kann nicht getauscht werden. Ein Angebot gilt zwei Wochen – Ändern verlängert es nicht.',
    formNoOwls:
      'Gerade kannst du keine Eule anbieten: Sie muss einen Namen haben und zu Hause sein – oder in weniger als 48 Stunden zurück. Küken kannst du anbieten, sobald aus ihrem Gelege keines mehr verschenkt werden muss.',
    formNeedWish: 'Wähle mindestens eine Art oder ein Geschlecht – oder irgendein Küken.',
    save: 'Angebot speichern',
    cancel: 'Abbrechen',
    yourOwl: '{name} ({species}, {sex})',
    yourChick: '{name} (Küken, {species}, {sex})',
    busy: 'Erledigt noch einen Auftrag und fliegt danach zu dir.',
    busyUntil: 'Erledigt noch einen Auftrag und bricht ca. {time} zu dir auf.',
    coming: 'Ist auf dem Weg zu dir.',
    comingAt: 'Ist auf dem Weg zu dir und landet ca. {time}.',
    comingChickAt: 'Eine Eule des Postamts bringt es zu dir, Ankunft ca. {time}.',
    landed: 'Deine neue Eule ist bei dir gelandet',
    landedChick: 'Dein neues Küken ist bei dir angekommen',
    landedNamed: '{name} ist bei dir eingezogen',
  },
  /** v0.10: the post office – loan owls (before in the Menagerie) and the borrowed ones. */
  post: {
    intro:
      'Das Eulenpostamt: Hier leihst du Eulen für einen Brief oder für Gold – jeden Tag andere. Deine geliehenen Eulen kannst du auch gleich hier versorgen und losschicken.',
    pictureDay: 'Eulenpostamt bei Tag',
    pictureNight: 'Eulenpostamt bei Nacht',
    /** v1.1 */
    pictureChristmasDay: 'Verschneites Eulenpostamt',
    pictureChristmasNight: 'Verschneites Eulenpostamt bei Nacht',
    /** v1.2: the entrance leads inside, where the loan owls of the day are. */
    enter: 'Eulenpostamt betreten',
    insideDay: 'Im Eulenpostamt',
    insideNight: 'Nachts im Eulenpostamt',
    insideChristmasDay: 'Weihnachten im Eulenpostamt',
    insideChristmasNight: 'Weihnachtsnacht im Eulenpostamt',
    loanTitle: 'Eulen leihen',
    /** v1.2.4: followed by who is ready to travel right now (loanReady in texts/species.ts). */
    loanWelcome: 'Herzlich willkommen! Möchtest du eine Eule leihen?',
    loanIntro:
      'Eine Leiheule trägt einen Brief an bis zu 3 Empfänger nacheinander (Gold an einen) und verschwindet nach dem letzten. Gibt ihr unterwegs jemand eine Antwort mit, schaut sie sogar noch einmal bei dir vorbei – vorausgesetzt natürlich, du warst lieb zu ihr. Du musst sie innerhalb von 24 Stunden losschicken, sonst fliegt sie zurück (ohne Erstattung). Ist eine Leihe vorbei, verschwindet ihr Angebot bis morgen.',
    loanCount: 'Heute geliehen: {count} von {max}. Morgen gibt es neue Eulen zum Leihen.',
    loanPrice: 'Leihgebühr: {price}',
    loan: '{name} leihen ({species}, {sex})',
    loaned: 'Schon geliehen',
    /** v0.8.5: every offer of the day has been borrowed and its loan is over. */
    allDone: 'Alle Leiheulen von heute sind wieder zurück. Morgen gibt es neue.',
    loanDone: '{name} wartet jetzt hier und bei deinen Eulen.',
    borrowedTitle: 'Deine Leiheulen',
  },
  finance: {
    /** v0.10: in the settings (the overview „Finanzen“ is gone). */
    title: 'Gold und Buchungen',
    balance: 'Dein Gold: {amount}',
    /** v1.3.1: privileged players (SPEC 9.1.7). */
    endless: 'unbegrenzt',
    privileged:
      'Sonderstatus: Du hast unbegrenzt Gold und darfst Gold und Eulen ohne die üblichen Grenzen verschenken. Dein gewohnter Kontostand ({amount}) bleibt solange unberührt.',
    privilegedUntil:
      'Sonderstatus bis {until}: Bis dahin hast du unbegrenzt Gold und darfst Gold und Eulen ohne die üblichen Grenzen verschenken. Dein gewohnter Kontostand ({amount}) bleibt solange unberührt.',
    daily: 'Jeden Tag um {time} Uhr bekommst du {amount}, solange du aktiv bist.',
    dailyRule:
      'In den ersten 30 Tagen nach der Kontoerstellung gibt es 3,0 Gold am Tag, danach 2,0 Gold.',
    transactions: 'Letzte Buchungen',
    none: 'Noch keine Buchungen.',
    date: 'Datum',
    kind: 'Art',
    amount: 'Betrag',
    counterpart: 'Gegenüber',
    type_daily: 'Tägliches Gold',
    type_owl_purchase: 'Eulenkauf',
    type_feed: 'Futter',
    type_snack: 'Lieblingsleckerli',
    type_mealworm: 'Mehlwurm',
    type_large_parchment: 'Langes Pergament',
    type_transfer_out: 'Überweisung',
    type_transfer_in: 'Überweisung erhalten',
    type_transfer_refund: 'Rückbuchung (Eule umgekehrt)',
    type_loan: 'Leiheule',
    type_treatment: 'Behandlung',
    type_menagerie_wage: 'Lohn der Menagerie',
    type_bot_gift: 'Geschenk von {name}',
    type_voucher: 'Gutschein eingelöst',
    sendTitle: '{owl} bringt Gold',
    /** v0.10: the arrival of exactly this owl before sending. */
    check: 'Ankunft berechnen',
    sendHint: '0,1 bis 20,0 Gold; danach müssen dir mehr als 10,0 Gold bleiben.',
    notPossible: 'Überweisen geht erst, wenn du mehr als 10,1 Gold hast.',
    maxNow: 'Gerade möglich: bis {amount}',
    recipient: 'An',
    amountLabel: 'Betrag in Gold (z. B. 1,5)',
    amountInvalid: 'Bitte einen Betrag wie 1,5 eingeben (eine Nachkommastelle).',
    send: 'Gold losschicken',
    sent: '{owl} bringt {amount} zu {name}. Ankunft ca. {time}.',
  },
  map: {
    title: 'Karte',
    legendHome: 'Dein Wohnort',
    legendContact: 'Kontakte',
    legendBot: 'Bots',
    legendOwl: 'Reisende Eulen',
    legendNight: 'Nacht',
    flightsTitle: 'Deine Eulen unterwegs',
    flightsNone: 'Gerade ist keine deiner Eulen unterwegs.',
    flightLine: '{owl}: {purpose} – {where}',
    purposeLetter: 'Brief',
    purposeGold: 'Gold',
    purposeGift: 'Geschenk',
    purposeChick: 'Küken',
    /** v1.4: owls on holiday (SPEC 9.12, 12.1). */
    purposeVacation: 'Urlaub',
    vacationOut: 'fliegt nach Inchlonaig, Ankunft ca. {time}',
    vacationOutTurn: 'fliegt Richtung Inchlonaig und kehrt rechtzeitig um, zurück ca. {time}',
    vacationIsland: 'erholt sich auf Inchlonaig, zurück ca. {time}',
    vacationBack: 'fliegt heim, zurück ca. {time}',
    island: 'Inchlonaig ({count})',
    legendIsland: 'Eulenpflegestation Inchlonaig (im Urlaub)',
    nextStop: 'nächster Halt {name} ca. {time}',
    /** v0.8.5 */
    restingAt: 'rastet bei {name} bis {time}',
    homeAt: 'zurück ca. {time}',
    sleeping: 'schläft gerade',
    /** v1.5.1: planned delivery. */
    waiting: 'hält kurz vor dem Ziel ein Nickerchen bis zur geplanten Ankunft',
    updated: 'Stand {time} – wird alle {minutes} Minuten neu berechnet.',
    loading: 'Karte wird geladen …',
    label: 'Karte von Westeuropa',
    worldLabel: 'Weltkarte',
    zoomIn: 'Vergrößern',
    zoomOut: 'Verkleinern',
    reset: 'Ansicht zurücksetzen',
  },
  nav: {
    main: 'Hauptnavigation',
    letters: 'Briefwechsel',
    owls: 'Eulen',
    /** v1.3: tile and heading of the owl overview (the bottom bar keeps „Eulen“). */
    myOwls: 'Meine Eulen',
    /** v1.3: the row with the language flag and the help above the public pages. */
    tools: 'Sprache und Hilfe',
    /** v1.3: the owl rescue centre (SPEC 8.13). */
    rescue: 'Rettungsstation',
    post: 'Postamt',
    menagerie: 'Menagerie',
    addressBook: 'Adressbuch',
    map: 'Karte',
    settings: 'Einstellungen',
    help: 'Hilfe',
    privacy: 'Datenschutz',
    imprint: 'Impressum',
    donate: 'Spenden',
    donateLink: '(öffnet ko-fi.com in einem neuen Tab)',
    /** v0.9: footer link to the onion address (only once Tor is set up). */
    tor: 'Tor-Netz',
    torLink: '(PostEulen als Onion-Dienst – öffnet sich im Tor Browser)',
    home: 'Übersicht',
  },
  header: {
    gold: 'Gold',
    goldAmount: '{amount} Gold',
  },
  /** v1.3: statistics in the settings (SPEC 8.10). */
  stats: {
    title: 'Statistik',
    lettersSent: 'Verschickte Briefe',
    lettersReceived: 'Erhaltene Briefe',
    days: 'Tage seit Kontoerstellung',
    activeDays: 'Aktive Tage',
    activeValue: '{count} ({percent} %)',
    km: 'Geflogene Kilometer zwischen Menschen',
    kmValue: '{km} km',
    count: '{count}',
    interactionsTitle: 'Zuwendung für Eulen',
    water: 'Wasser gegeben',
    pet: 'Gestreichelt',
    feed: 'Eulenkekse und Mehlwürmer',
    snack: 'Lieblingsleckerli',
    medicine: 'Medizin gegeben',
    countedSince:
      'Einige Werte werden erst seit dem {date} gezählt; ältere sind nur enthalten, soweit sie noch gespeichert waren.',
  },
  units: {
    // v1.3: thousands grouped ("1.234,5 Gold", SPEC 8.12).
    gold: (tenths: number): string => `${formatGold(tenths, ',')} Gold`,
  },
  pages: {
    helpTitle: 'Hilfe',
    privacyTitle: 'Datenschutz',
    imprintTitle: 'Impressum',
    contents: 'Inhalt',
    faqTitle: 'Häufige Fragen',
    toTop: 'Nach oben',
    notFound: 'Diese Seite gibt es nicht. Vielleicht hat eine Eule die Adresse verlegt.',
  },
  /** v0.8.2: timed banners of the admin. */
  /** v1.5.0: the chick to give away – the daily notice and the banner (SPEC 8.5, 9.9). */
  clutchNotice: {
    title: 'Ein Küken sucht ein neues Zuhause',
    titleAll: 'Deine Küken suchen ein neues Zuhause',
    text: 'Bei dir sind {count} Küken geschlüpft – und eines davon musst du an einen deiner Kontakte verschenken. So wollen es die Regeln der Eulerei: Auf diese Weise ziehen neue Eulen auch bei deinen Brieffreunden ein.',
    textAll:
      'Mit deinen Küken hättest du mehr Eulen, als es Eulenarten gibt. Deshalb musst du alle Küken an Kontakte verschenken, die noch Platz haben – eines nach dem anderen.',
    left: 'Du hast Zeit bis {until} – {left}.',
    lot: 'Entscheidest du dich bis dahin nicht, entscheidet das Los, wer ein Küken bekommt. Such es lieber selbst aus!',
    noRecipients:
      'Gerade hat keiner deiner aktiven Kontakte Platz für ein Küken. Bleibt das bis dahin so, darfst du alle Küken behalten.',
    go: 'Jetzt Küken verschenken',
    later: 'Später',
    alt: 'Küken',
    days: 'noch {days} Tage',
    day: 'noch 1 Tag',
    hours: 'noch {hours} Stunden',
    hour: 'noch weniger als 2 Stunden',
    banner: 'Du musst noch ein Küken verschenken – bis {until}, sonst entscheidet das Los.',
    bannerAll: 'Du musst noch Küken verschenken – bis {until}, sonst entscheidet das Los.',
    bannerLink: 'Jetzt verschenken',
  },
  /** v3.0: the live view of an owl on its way (SPEC 8.14). */
  live: {
    button: 'Liveansicht',
    buttonLabel: 'Liveansicht von {owl}',
    title: 'Liveansicht: {owl}',
    consentTitle: 'Bevor du mitfliegst …',
    consentPrivacy:
      'Zum Schutz deiner Privatsphäre lädt PostEulen sonst nie Karten, Bilder oder anderes von fremden Servern – alles kommt aus dem eigenen Eulenturm. Die Liveansicht ist die einzige Ausnahme, und sie gilt nur, wenn du sie ausdrücklich erlaubst.',
    consentProvider:
      'Die Satellitenbilder stellt das Bundesamt für Kartographie und Geodäsie (BKG) bereit: ein Europamosaik aus Aufnahmen der Sentinel-2-Satelliten des EU-Programms Copernicus. Dein Browser holt sie direkt beim BKG ab – der PostEulen-Server sieht, speichert und leitet keines dieser Bilder weiter.',
    consentData:
      'Dabei erfährt das BKG deine IP-Adresse, dass die Anfrage aus PostEulen kommt, und welche Bildausschnitte du ansiehst. Weil die Ausschnitte dem Flug deiner Eule folgen, lassen sich daraus unter Umständen Teile der Flugroute und damit die fiktiven Wohnorte von dir und deinen Brieffreunden ablesen.',
    consentNot:
      'Nicht übermittelt werden Briefinhalte, Benutzernamen und Kontodaten. Cookies und die Adresse der Seite, von der die Anfrage kommt, schickt dein Browser dabei nicht mit.',
    consentKeep:
      'Deine Zustimmung merkt sich nur dieser Browser, nur für dieses Konto und genau 28 Tage. In den Einstellungen kannst du sie jederzeit widerrufen. Lehnst du ab, bleibt alles andere wie gewohnt.',
    /** v3.1.0: the 3D view – heights from a second provider, asked for separately. */
    consentTerrain:
      'Für die Ansicht in 3D mit Bergen, Tälern und Hügeln kommen Höhendaten dazu: die frei verfügbaren „Terrain Tiles“ aus dem Open-Data-Angebot von Amazon Web Services (AWS). Dein Browser holt sie direkt von einem Server von Amazon in den USA ab. Dabei erfährt Amazon deine IP-Adresse und welche Kartenkacheln angefragt werden – also ebenfalls ungefähr, wo deine Eule fliegt. Cookies und die Adresse der Seite schickt dein Browser auch hier nicht mit. Ohne diese Zustimmung gibt es die Liveansicht flach von oben (2D), dann fragt dein Browser nur beim BKG an.',
    terrainTitle: 'Berge und Täler in 3D?',
    terrainKeep:
      'Auch diese Zustimmung merkt sich nur dieser Browser, nur für dieses Konto und genau 28 Tage; in den Einstellungen kannst du sie jederzeit widerrufen.',
    allow3d: 'In 3D erlauben',
    allow2d: 'Nur 2D erlauben',
    allowTerrain: '3D erlauben',
    switchTo3d: '3D: Ansicht mit Bergen und Tälern',
    switchTo2d: '2D: flache Ansicht von oben',
    owlAlt3d: '{owl} im Flug',
    fallbackNoWebgl:
      'Dieses Gerät kann die Ansicht in 3D leider nicht zeichnen. Deine Eule fliegt in der flachen Ansicht weiter.',
    fallbackSlow:
      'Die Ansicht in 3D ist für dieses Gerät gerade zu anstrengend. Deine Eule fliegt in der flachen Ansicht weiter.',
    fallbackHeights:
      'Für diese Gegend kommen gerade keine Höhendaten. Deine Eule fliegt in der flachen Ansicht weiter.',
    fallbackError:
      'Bei der Ansicht in 3D hat etwas gehakt. Deine Eule fliegt in der flachen Ansicht weiter.',
    creditTerrain: 'Höhen: Terrain Tiles (Mapzen, AWS), u. a. EU-DEM (Copernicus), USGS, NOAA –',
    creditTerrainLink: 'alle Quellen',
    settingsTerrainGranted:
      'Die Höhendaten für die Ansicht in 3D hast du bis {date} erlaubt. Dafür lädt dein Browser Kartenkacheln von einem Server von Amazon Web Services (AWS) in den USA.',
    revokeTerrain: 'Nur die Höhendaten widerrufen',
    revokedTerrain:
      'Höhendaten widerrufen. Die Liveansicht zeigt deine Eule wieder flach von oben, bis du der Ansicht in 3D wieder zustimmst.',
    allow: 'Liveansicht erlauben',
    decline: 'Lieber nicht',
    close: 'Liveansicht schließen',
    back: 'Zurück',
    flying: '{owl} fliegt mit {speed} km/h nach {direction}.',
    directions: [
      'Norden',
      'Nordosten',
      'Osten',
      'Südosten',
      'Süden',
      'Südwesten',
      'Westen',
      'Nordwesten',
    ],
    north: 'Norden',
    owlAlt: '{owl} von oben',
    loading: 'Deine Eule steigt auf – die ersten Bilder sind gleich da …',
    loadingSlow:
      'Die Satellitenbilder lassen auf sich warten. Gleich versuchen wir es noch einmal – deine Eule fliegt derweil schon los.',
    slow: 'Die Satellitenbilder lassen auf sich warten. Deine Eule fliegt trotzdem weiter – sobald die Verbindung wieder mag, geht es mit frischen Bildern weiter.',
    slowMap:
      'Die Satellitenbilder lassen auf sich warten – bis dahin siehst du das Gelände wie auf der Karte. Sobald sie da sind, blenden sie sich von selbst ein.',
    dark: 'Es ist dunkel geworden. Deine Eule sieht noch hervorragend – du leider nicht. Schau bei Tageslicht wieder vorbei!',
    landed:
      'Deine Eule ist gelandet – sie liefert ab, rastet oder macht ein Nickerchen. Sobald sie wieder bei Tageslicht fliegt, kannst du wieder mitfliegen.',
    noImagery:
      'Hier enden die Satellitenbilder: Deine Eule fliegt gerade hinaus übers offene Meer oder aus dem Gebiet, das das Europamosaik zeigt. Die Liveansicht endet hier.',
    /** v3.0.1: watching time – a calm line when the view begins, never a countdown. */
    allowance: 'Heute noch {time} Liveansicht, jeweils bis zu {minutes} Minuten am Stück.',
    sessionOver:
      '{minutes} Minuten Liveansicht sind um – Zeit, die Augen ein wenig auszuruhen. Deine Eule fliegt weiter; wenn du magst, öffne die Liveansicht einfach noch einmal.',
    todayOver:
      'Für heute hast du genug mitgeflogen: Die Liveansicht gibt es bis zu {minutes} Minuten am Tag. Ab {time} Uhr kannst du wieder zuschauen – deine Eule fliegt natürlich auch ohne Zuschauer weiter.',
    credit: 'Europäische Union, enthält veränderte Copernicus Sentinel-Daten {year}',
    creditBy: 'Bilder:',
    settingsTitle: 'Liveansicht',
    settingsGranted:
      'Du hast der Liveansicht in diesem Browser bis {date} zugestimmt. Bis dahin lädt dein Browser beim Öffnen einer Liveansicht Satellitenbilder vom Bundesamt für Kartographie und Geodäsie (BKG).',
    settingsNone:
      'Die Liveansicht ist in diesem Browser nicht erlaubt. PostEulen fragt dich, bevor sie zum ersten Mal Bilder von einem fremden Server lädt.',
    revoke: 'Zustimmung widerrufen',
    revoked:
      'Zustimmung widerrufen. Dieser Browser lädt keine Satellitenbilder und Höhendaten mehr, bis du wieder zustimmst.',
  },
  /** v2.0.2: the maintenance mode (SPEC 13 item 17). */
  maintenance: {
    banner:
      'Bald wird im Eulenpostamt aufgeräumt: Vom {start} bis voraussichtlich {end} bleibt es geschlossen. Die Posteulen bekommen frisches Stroh, die Stangen werden geölt und die Postsäcke geflickt. Solange ruht die ganze Eulenwelt – keine Eule fliegt los oder landet, und nichts geht verloren.',
    title: 'Das Eulenpostamt ist gerade geschlossen',
    text: 'Die Posteulen bekommen frisches Stroh, die Stangen werden geölt und die Postsäcke geflickt. Bis voraussichtlich {end} bleiben die Türen zu – danach öffnet sich diese Seite von selbst.',
    textNoEnd:
      'Die Posteulen bekommen frisches Stroh, die Stangen werden geölt und die Postsäcke geflickt. Bald sind die Türen wieder offen.',
    calm: 'Keine Sorge: Deine Briefe, deine Eulen und dein Gold sind sicher verwahrt. Solange gewartet wird, ruht die ganze Eulenwelt; was in der Zeit fällig wäre, holen die Eulen gleich danach nach.',
    again: 'Nochmal nachsehen',
    pages: 'Weiterhin erreichbar',
  },
  banner: {
    hide: 'Hinweis ausblenden',
    /** v1.4.2: hardly any free space left on the server (SPEC 13 item 14). */
    storageFull:
      'Im Eulenturm wird der Platz knapp. Bitte sag dem Administrator Bescheid, damit im Eulenturm neuer Platz geschaffen wird. Bis dahin können keine Briefe geschrieben werden.',
  },
  admin: {
    title: 'PostEulen – Verwaltung',
    /** v3.3.2: also in the bots control centre (SPEC 16.3). */
    updateNotice:
      'Es gab ein Update. Bitte lade diese Seite neu – bis dahin funktionieren Anmelden und Speichern nicht.',
    /** v1.2.1: the server dashboard at the top of the panel (SPEC 13 item 13). */
    serverTitle: 'Server der Instanz',
    serverIntro:
      'Grobe Werte des Servers: Prozessor (alle Kerne zusammen) und Arbeitsspeicher im Durchschnitt der letzten 7 Tage, dazu die Belegung der Festplatte mit den Spieldaten. Je voller der Ring, desto höher die Auslastung – von Grün bis Rot. Darunter Laufzeit, wartende Updates, die automatischen Updates und die Prüfung öffentlicher Blocklisten.',
    serverCpu: 'Prozessor',
    serverRam: 'Arbeits\u00ADspeicher',
    serverDisk: 'Festplatte',
    serverAverage: 'Ø 7 Tage',
    serverNow: 'jetzt',
    serverNone: 'noch keine Messwerte',
    serverMeasured: 'Letzte Messung: {time}.',
    serverSince: 'Gemessen wird erst seit {since}, der Durchschnitt umfasst nur diese Zeit.',
    serverMissing:
      'Für Prozessor und Arbeitsspeicher liegen noch keine Messwerte vor. Der Zeitgeber posteulen-stats misst alle 10 Minuten; den Prozessor zeigt der Ring ab der zweiten Messung.',
    /** v1.4.3: below the rings – uptime, updates, nightly updates, blocklists (SPEC 13 item 13). */
    infoUptime: 'Laufzeit seit dem letzten Neustart',
    infoUptimeValue: '{duration} (seit {time})',
    infoDebian: 'Updates für den Server (Debian)',
    infoDebianNone: 'keine – alles aktuell',
    infoDebianOne: '1 Paket wartet',
    infoDebianSome: '{count} Pakete warten',
    infoUnknown: 'konnte nicht geprüft werden',
    infoReboot:
      'Debian verlangt einen Neustart (er folgt nach den nächsten automatischen Updates).',
    infoPosteulen: 'Updates für PostEulen',
    infoPosteulenCurrent: 'keine – Version {version} ist die neueste',
    infoPosteulenNew: 'Version {latest} ist verfügbar (installiert: {version})',
    infoPosteulenUnknown: 'konnte nicht geprüft werden (installiert: {version})',
    infoNotYet: 'noch nicht geprüft',
    infoChecked: 'Geprüft wird stündlich, zuletzt {time}.',
    infoNeverChecked:
      'Noch nicht geprüft. Der Zeitgeber posteulen-check prüft stündlich und kurz nach jedem Neustart.',
    durationDay: '{n} Tag',
    durationDays: '{n} Tage',
    durationHour: '{n} Stunde',
    durationHours: '{n} Stunden',
    durationMinute: '{n} Minute',
    durationMinutes: '{n} Minuten',
    autoTitle: 'Automatische Updates',
    autoIntro:
      'Jede Nacht nach der Sicherung installiert der Server die Updates für Debian und alle installierten Pakete (apt full-upgrade) und danach für PostEulen (posteulen-update, nur signierte Versionen). Verlangt Debian danach einen Neustart, startet der Server neu. Was nicht klappt, steht verständlich im Fehlerprotokoll.',
    autoSwitch: 'Automatische Updates jede Nacht',
    autoSavedOn: 'Automatische Updates sind eingeschaltet.',
    autoSavedOff:
      'Automatische Updates sind ausgeschaltet. Updates dann bitte von Hand einspielen.',
    autoLast: 'Letzter Lauf',
    autoNever: 'noch keiner',
    autoResult_ok: 'erfolgreich',
    autoResult_error: 'mit Fehlern – siehe Fehlerprotokoll',
    autoResult_off: 'ausgelassen (abgeschaltet)',
    autoResult_skipped: 'ausgelassen, weil die Sicherung fehlgeschlagen ist',
    autoDebian: 'Debian: {count} Pakete aktualisiert',
    autoDebianError: 'Debian: fehlgeschlagen',
    autoPe_current: 'PostEulen: war aktuell',
    autoPe_updated: 'PostEulen: neue Version eingespielt',
    autoPe_error: 'PostEulen: fehlgeschlagen',
    autoRebooted: 'Danach neu gestartet.',
    blockTitle: 'Öffentliche Blocklisten',
    blockIntro:
      'Einmal am Tag prüft der Server, ob seine Domain (mit www, admin und bots) oder eine seiner öffentlichen Adressen auf einer großen öffentlichen Blockliste für Spam, Werbung oder Tracking steht. Ein Eintrag erscheint auch im Fehlerprotokoll.',
    blockTorOnly:
      'Dieser Bereich ist nur bei Clearnet-Installationen aktiv. Eine Instanz nur im Tor-Netz hat weder Domain noch öffentliche Adresse, die auf solchen Listen stehen könnte.',
    blockNone: 'Noch nicht geprüft. Die Prüfung läuft einmal am Tag am frühen Morgen (UTC).',
    blockChecked: 'Zuletzt geprüft: {time}.',
    blockGroup_spam_ip: 'Spam – Adressen des Servers',
    blockGroup_spam_domain: 'Spam – Domain',
    blockGroup_ads: 'Werbung und Tracking',
    blockState_clean: 'nicht gelistet',
    blockState_listed: 'GELISTET',
    blockState_unknown: 'nicht prüfbar',
    blockNoAddress: 'keine öffentliche Adresse gefunden',
    blockUnknownHint:
      '„Nicht prüfbar“ heißt: Die Liste beantwortet die Frage von diesem Server aus nicht (oft, weil er einen großen öffentlichen DNS-Resolver benutzt) oder war gerade nicht erreichbar.',
    /** v1.5.3: the daily check at osv.dev (SPEC 13 item 13). */
    osvTitle: 'Bekannte Sicherheitslücken (osv.dev)',
    osvIntro:
      'Einmal am Tag fragt der Server bei der öffentlichen Schwachstellen-Datenbank osv.dev nach, ob die Bausteine (npm-Pakete) der installierten Version bekannte Sicherheitslücken haben. Dabei erfährt osv.dev (betrieben von Google) die Adresse des Servers und welche Pakete in welcher Version hier laufen – nichts über Nutzer oder Inhalte. Neue Funde stehen zusätzlich im Fehlerprotokoll. Ein fehlgeschlagener Abgleich ist nie eine Entwarnung.',
    osvSwitch: 'Täglicher Abgleich mit osv.dev',
    osvSavedOn: 'Der Abgleich mit osv.dev ist eingeschaltet.',
    osvSavedOff: 'Der Abgleich mit osv.dev ist abgeschaltet.',
    osvOff: 'Nicht geprüft – der Abgleich ist abgeschaltet.',
    osvNever: 'Noch nicht geprüft. Der Abgleich läuft einmal am Tag am frühen Morgen (UTC).',
    osvFailed:
      '⚠ Abgleich fehlgeschlagen – das ist keine Entwarnung. Einzelheiten im Fehlerprotokoll.',
    osvClean: 'Keine bekannten Sicherheitslücken in {count} Paketen.',
    osvFound: '⚠ {found} bekannte Sicherheitslücken in den {count} geprüften Paketen:',
    osvMore: '… und {count} weitere (alle im Fehlerprotokoll).',
    osvChecked: 'Zuletzt geprüft: {time}.',
    /** v2.0.1: the daily check for signs of an intrusion (SPEC 13 item 13). */
    iocTitle: 'Spuren eines Einbruchs',
    iocIntro:
      'Einmal am Tag sucht der Server bei sich selbst nach typischen Spuren eines Einbruchs: neue offene Ports, Programme in temporären Ordnern oder aus dem Arbeitsspeicher, neue Konten mit Root-Rechten oder Anmelde-Shell, geänderte SSH-Schlüssel und SSH- oder sudo-Konfiguration, Autostarts (systemd, cron), die weder aus einem Debian-Paket noch von PostEulen stammen, und veränderte Dateien in PostEulen und in Debian-Paketen. Der erste Lauf hält den Zustand des Servers als Grundzustand fest; danach wird jede Abweichung gemeldet – hier und im Fehlerprotokoll. Ohne Netz und ohne Spielerdaten. Das ersetzt keine gründliche Untersuchung, fängt aber die offensichtlichen Fälle.',
    iocNever: 'Noch nicht geprüft. Die Prüfung läuft einmal am Tag am Morgen (UTC).',
    iocFailed:
      '⚠ Prüfung fehlgeschlagen – das ist keine Entwarnung. Einzelheiten im Fehlerprotokoll.',
    iocBaseline:
      'Grundzustand festgehalten am {time}. Ab jetzt meldet die Prüfung jede Abweichung.',
    iocClean: '✔ Keine Auffälligkeiten seit dem Grundzustand ({time}).',
    iocFound: '⚠ {count} Auffälligkeiten seit dem Grundzustand ({time}):',
    iocMore: '… und {count} weitere.',
    iocAccept: 'Ist in Ordnung',
    iocAcceptConfirm:
      'Alle angezeigten Auffälligkeiten in den Grundzustand übernehmen? Sie werden danach nicht mehr gemeldet. Bestätige nur, was du selbst oder ein Update verursacht hast – sonst den Server genauer untersuchen.',
    iocAccepted: 'Übernommen – diese Auffälligkeiten gelten ab jetzt als normal.',
    iocChecked: 'Zuletzt geprüft: {time}.',
    ioc_port: 'Neuer offener Port',
    ioc_tmp: 'Ausführbare Datei in einem temporären Ordner',
    ioc_process: 'Programm aus einem temporären Ordner oder dem Speicher',
    ioc_account: 'Konto mit Root-Rechten oder Anmelde-Shell',
    ioc_access: 'SSH-Schlüssel, SSH- oder sudo-Konfiguration',
    ioc_autostart: 'Autostart nicht aus einem Paket',
    ioc_release: 'Datei in PostEulen verändert',
    ioc_system: 'Systemdatei aus einem Debian-Paket verändert',
    /** v0.8.3: all times of the panels in the time zone of the device. */
    timeZoneNote: 'Alle Uhrzeiten in der Zeitzone dieses Geräts ({zone}).',
    loginHeading: 'Anmeldung für die Verwaltung',
    password: 'Passwort',
    login: 'Anmelden',
    wrong: 'Das Passwort stimmt nicht.',
    sessionExpired:
      'Nach 10 Minuten ohne Aktivität wurdest du abgemeldet. Bitte melde dich neu an.',
    logout: 'Abmelden',
    changeTitle: 'Erstpasswort ändern',
    changeIntro:
      'Bitte vergib jetzt ein eigenes Passwort (mindestens 15 Zeichen). Vorher ist nichts anderes möglich.',
    passwordTitle: 'Adminpasswort ändern',
    currentPassword: 'Aktuelles Passwort',
    newPassword: 'Neues Passwort',
    newPasswordRepeat: 'Neues Passwort wiederholen',
    /** v2.0.1: under the new password, followed by a suggestion (SPEC 7.2, 13). */
    passwordHint: 'Mindestens 15 Zeichen. Am besten ein Satz, den nur du kennst.',
    save: 'Speichern',
    changed: 'Das Adminpasswort wurde geändert.',
    registrationTitle: 'Registrierung',
    /** v1.4.2: free space for the database (SPEC 13 item 14). */
    registrationStorage:
      'Wegen Platzmangel im Eulenturm geht die Registrierung gerade nur mit Einladungscode.',
    storageTitle: 'Speicherplatz für die Datenbank',
    storageIntro:
      'Ist auf der Partition der Datenbank höchstens so viel frei wie die Schranke, können Spieler keine Briefe mehr schreiben, die offene Registrierung geht nur noch mit Einladungscode, und alle sehen einen Hinweis, dass im Eulenturm Platz geschaffen werden muss. Ab der Warnschwelle steht ein Hinweis im Fehlerprotokoll. Sind wieder mehr als die Warnschwelle frei, ist alles wieder wie vorher.',
    storageFree: '{gb} GB frei',
    storageFreeUnknown: 'Freier Platz unbekannt',
    storageStateOk: 'alles in Ordnung',
    storageStateLow: 'Warnschwelle erreicht',
    storageStateFull: 'Schranke erreicht: Briefe und offene Registrierung sind gesperrt',
    storageBlock: 'Schranke in GB (Briefe gesperrt)',
    storageWarn: 'Warnschwelle in GB (Hinweis im Fehlerprotokoll)',
    modeClosed: 'geschlossen',
    modeInvite: 'nur mit Einladungscode',
    modeOpen: 'offen für alle',
    modeSaved: 'Gespeichert.',
    invitesTitle: 'Einladungscodes',
    invitesIntro: 'Einmal verwendbar, 48 Stunden gültig. Der Code wird nur jetzt angezeigt.',
    inviteCreate: 'Neuen Code erzeugen',
    inviteNew: 'Neuer Code: {code} (gültig bis {until})',
    inviteHint: 'Code …{hint}, gültig bis {until}',
    inviteRevoke: 'Widerrufen',
    invitesNone: 'Keine offenen Codes.',
    vouchersTitle: 'Gutscheine',
    vouchersIntro:
      'Ein Gutschein über Gold, eine Eule, Eulenkekse oder Leckerlis, einmal einlösbar (in den Einstellungen der App), 90 Tage gültig. Kekse und Leckerlis kommen in den Beutel des Spielers. Der Code wird nur jetzt angezeigt; wer ihn einlöst, bleibt unbekannt.',
    voucherKind: 'Art des Gutscheins',
    voucherGold: 'Gold',
    voucherOwl: 'Eule',
    /** v1.3.1 */
    voucherBiscuits: 'Eulenkekse',
    voucherTreats: 'Leckerlis',
    voucherMealworms: 'Mehlwürmer',
    voucherCount: 'Anzahl (1 bis 50)',
    voucherCountRange: 'Bitte eine Anzahl von 1 bis 50 angeben.',
    voucherBiscuitsWhat: '{count} Eulenkekse',
    voucherTreatsWhat: '{count} Leckerlis',
    voucherMealwormsWhat: '{count} Mehlwürmer',
    voucherAmount: 'Betrag in Gold (0,1 bis 100)',
    voucherGoldRange: 'Bitte einen Betrag von 0,1 bis 100 Gold angeben.',
    voucherSpecies: 'Art der Eule',
    voucherRandom: 'zufällige Art (ohne Phönix)',
    /** v3.3.0: adult owl or chick. */
    voucherAge: 'Die Eule kommt als',
    voucherAdult: 'erwachsene Eule',
    voucherChick: 'Küken (nach 7 Tagen erwachsen)',
    voucherPhoenixAdult: 'Der Phönix hat keine Küken – er kommt immer erwachsen.',
    voucherAsAdult: 'Eule: {species}',
    voucherAsChick: 'Küken: {species}',
    voucherCreate: 'Gutschein erzeugen',
    voucherNew: 'Neuer Gutschein: {code} (gültig bis {until})',
    voucherHint: 'Gutschein …{hint}: {what}, gültig bis {until}',
    voucherHintRedeemed: 'Gutschein …{hint}: {what} – eingelöst',
    vouchersNone: 'Keine Gutscheine.',
    /** v1.3.1: privileged players (SPEC 9.1.7, 13). */
    privilegedTitle: 'Sonderstatus für Spieler',
    privilegedIntro:
      'Spieler mit Sonderstatus haben unbegrenzt Gold und dürfen Gold und Eulen ohne die üblichen Grenzen verschenken (keine Zwei-Wochen-Regel, kein Mindestrest, beim Kaufen keine Höchstzahl eigener Eulen – sonst so viele, wie es Arten gibt, derzeit 23). Ihr gewohnter Kontostand bleibt unberührt und gilt nach dem Ende wieder. Der Spieler bekommt beim Erteilen und beim Ende eine Systemnachricht.',
    privilegedName: 'Nutzername',
    privilegedDuration: 'Dauer',
    privilegedForever: 'Dauerhaft',
    privilegedUntilOption: 'Befristet bis',
    privilegedUntil: 'Ende (Datum und Uhrzeit)',
    privilegedGrant: 'Sonderstatus erteilen',
    privilegedGranted: '{name} hat jetzt den Sonderstatus.',
    privilegedEntry: '{name} – seit {since}, {until}',
    privilegedEntryForever: 'dauerhaft',
    privilegedEntryUntil: 'bis {until}',
    privilegedRevoke: 'Widerrufen',
    privilegedRevokeConfirm: 'Sonderstatus von {name} jetzt widerrufen?',
    privilegedNone: 'Niemand hat gerade den Sonderstatus.',
    privilegedPast: 'Bitte ein Ende in der Zukunft wählen.',
    /** v1.5.3: news from the admin panel for chosen players (SPEC 13 item 16). */
    adminInfoTitle: 'Admin-Info per Systemnachricht',
    adminInfoIntro:
      'Bis zu drei Spieler bekommen Neuigkeiten aus dem Adminpanel als Systemnachricht (ohne Push): jeden neuen Eintrag im Fehlerprotokoll (auch Blocklisten, Sicherheitslücken, Speicherplatz, Tor und automatische Updates), jede Nachricht der Nutzer mit vollem Text (ohne Absender), eine Stunde vor jedem Event des Bots-Kontrollzentrums, was es enthält, und jeden Montag die Zahlen dieser Seite. Die Spieler erfahren, wann die Admin-Info beginnt und endet. Diese Nachrichten verschwinden nach 90 Tagen und sofort, wenn der Zugang endet. Gib die Admin-Info nur Menschen, denen du die Inhalte anvertrauen würdest.',
    adminInfoGrant: 'Admin-Info einrichten',
    adminInfoGranted: '{name} bekommt jetzt die Admin-Info.',
    adminInfoRevokeConfirm:
      'Admin-Info für {name} jetzt beenden? Die bisherigen Admin-Nachrichten verschwinden aus dem Systemchat.',
    adminInfoNone: 'Niemand bekommt gerade die Admin-Info.',
    adminInfoFull: 'Es bekommen schon drei Spieler die Admin-Info. Beende zuerst einen Zugang.',
    feedbackTitle: 'Nachrichten der Nutzer',
    feedbackIntro:
      'Kurze Nachrichten aus den Einstellungen der App (höchstens 300 Zeichen, eine pro Konto und Tag), ohne Absender. Sie werden nach 90 Tagen automatisch gelöscht.',
    feedbackNone: 'Keine Nachrichten.',
    feedbackDelete: 'Löschen',
    statsTitle: 'Statistik',
    statsCreated: 'Konten insgesamt erstellt: {count}',
    statsCurrent: 'Konten vorhanden: {count}',
    /** v1.1 */
    statsOnion: 'davon über die Onion-Adresse erstellt: {count} (gezählt seit Version 1.1.0)',
    statsActive: 'In den letzten 30 Tagen aktiv: {count}',
    statsLetters: 'Briefe zwischen Menschen: {total} insgesamt, {last7} in den letzten 7 Tagen',
    statsOwlsTitle: 'Eulen im Besitz der Spieler',
    statsOwlsIntro: 'Aktueller Bestand je Art – ohne Leiheulen und ohne Eulen der Bots.',
    statsOwlsSpecies: 'Art',
    statsOwlsCount: 'Eulen',
    statsOwlsChicks: 'davon Küken',
    statsOwlsTotal: 'Zusammen',
    torTitle: 'Tor-Netz (Onion-Dienst)',
    torIntro:
      'PostEulen ist parallel als Onion-Dienst im Tor-Netz erreichbar – dieselbe App mit denselben Konten, Briefen und Spielständen. Die Adresse ändert sich nie; ihre Schlüssel sind Teil jeder Sicherung. Über Tor sieht der Server keine IP-Adressen: Jede Anmeldung braucht dort die Rechenaufgabe, teure Aktionen zählen je Konto, und bei der Registrierung zählen alle Tor-Besucher zusammen wie eine einzige IP-Adresse.',
    /** v1.4.2: a Tor-only instance (SPEC 16.6). */
    torOnlyIntro:
      'Diese Instanz läuft nur im Tor-Netz (installiert mit „--tor-only“). Sie hat keine Domain im Web, und der Zugang über Tor lässt sich nicht abschalten – sonst wäre sie nicht mehr erreichbar.',
    torAddress: 'Onion-Adresse',
    torNoAddress: 'noch keine',
    torState: 'Zustand',
    torStateOk: 'läuft',
    torStateOff: 'abgeschaltet',
    torStateError: 'Fehler – Einzelheiten im Fehlerprotokoll',
    torStatePending: 'wird eingerichtet',
    torNotSetUp:
      'nicht eingerichtet – das Installations- bzw. Update-Skript richtet Tor ein („sudo posteulen-update“)',
    torStateSince: 'seit {time}',
    torSwitch: 'Zugang über das Tor-Netz eingeschaltet',
    torSwitchHint:
      'Abschalten stoppt den Tor-Dienst auf dem Server innerhalb weniger Sekunden, und der Link „Tor-Netz“ auf der Startseite verschwindet. Die normale Seite läuft weiter. Einschalten stellt alles mit derselben Adresse wieder her.',
    torOffConfirm:
      'Den Zugang über das Tor-Netz wirklich abschalten? Wer gerade über Tor angemeldet ist, kommt erst nach dem Einschalten wieder hinein.',
    torSavedOn: 'Tor wird eingeschaltet – das dauert auf dem Server einige Sekunden.',
    torSavedOff: 'Tor wird abgeschaltet.',
    /** v1.4: own onion addresses of the admin panel and the bots control centre (SPEC 16.5). */
    torPanelsTitle: 'Adminpanel und Bots-Kontrollzentrum im Tor-Netz',
    torPanelsIntro:
      'Auch das Adminpanel und das Bots-Kontrollzentrum haben je eine eigene, dauerhafte Onion-Adresse. Es gilt derselbe Schutz wie im Web; jede Anmeldung über Tor braucht die Rechenaufgabe, und Fehlversuche über Tor bremsen nie die Anmeldung im Web. Eigene Regeln aus admin-*.caddy bzw. bots-*.caddy gelten auch dort. Abgeschaltet antwortet die jeweilige Onion-Adresse nicht mehr, und ihr Link auf der Startseite verschwindet.',
    torAdminAddress: 'Onion-Adresse des Adminpanels',
    torBotsAddress: 'Onion-Adresse des Bots-Kontrollzentrums',
    torAdminSwitch: 'Adminpanel über das Tor-Netz erreichbar',
    torBotsSwitch: 'Bots-Kontrollzentrum über das Tor-Netz erreichbar',
    torPanelOffConfirm:
      'Wirklich abschalten? Wer gerade über diese Onion-Adresse angemeldet ist, kommt erst nach dem Einschalten wieder hinein.',
    torPanelSaved: 'Gespeichert.',
    inactivityTitle: 'Löschfrist bei Inaktivität',
    inactivityIntro:
      'Konten ohne Nutzung werden nach dieser Zahl von Tagen gelöscht (mindestens 60). 30 Tage vorher kommt eine Warnung; eine Verkürzung löscht niemanden ohne diese Warnung.',
    inactivityDays: 'Tage',
    inactivitySave: 'Speichern',
    broadcastTitle: 'Rundnachricht an alle',
    broadcastIntro:
      'Erscheint im Systemchat aller Konten, mit Benachrichtigung. Höchstens 3.000 Zeichen. Der Verlauf hier behält jede Rundnachricht 180 Tage.',
    broadcastText: 'Text',
    broadcastSend: 'An alle senden',
    broadcastConfirm: 'Diese Nachricht wirklich an alle Konten senden?',
    broadcastSent: 'Gesendet an {count} Konten.',
    broadcastsNone: 'Noch keine Rundnachrichten.',
    /** v3.3.0: the AI settings with OpenAI and OpenRouter (SPEC 13 item 5). */
    aiTitle: 'KI-Einstellungen',
    aiIntro:
      'Die KI schreibt die Briefe der Bots, prüft Briefe an Bots vorab und übersetzt Event-Briefe. Beide Keys werden verschlüsselt gespeichert und nie wieder angezeigt. Briefe gehen ohne Namen und Kennungen an den aktiven Anbieter – an OpenAI mit „store: false“, an OpenRouter mit „Zero Data Retention“ nur an Anbieter, die nichts speichern.',
    aiActive: 'Aktiver Anbieter',
    aiActiveHint: 'Alle KI-Funktionen nutzen den aktiven Anbieter mit dem dort gewählten Modell.',
    aiActiveBadge: 'aktiv',
    aiKeySince: 'Key hinterlegt seit {date}.',
    aiNoKey: 'Kein Key hinterlegt.',
    aiKey: 'Neuer API-Key für {provider}',
    aiSaveKey: 'Key speichern',
    aiDeleteKey: 'Key löschen',
    aiDeleteConfirm:
      'Den Key von {provider} wirklich löschen? Ist {provider} der aktive Anbieter, antworten die Bots danach nicht mehr.',
    aiModel: 'Modell für {provider}',
    aiModelHint: 'Aus der Liste wählen oder den Namen von Hand eintragen.',
    aiModelSearch: 'Modelle von {provider} durchsuchen',
    aiModelList: 'Modelle von {provider}',
    aiModelsLoading: 'Die Modelle werden geladen …',
    aiModelsCount: 'Treffer: {count}',
    aiModelsNone: 'Kein Modell passt zur Suche.',
    aiModelsReload: 'Liste neu laden',
    aiModelZdr: 'ohne Datenspeicherung',
    aiModelNoZdr: 'nur mit Datenspeicherung',
    aiZdr: 'Zero Data Retention: nur Anbieter, die Eingaben und Antworten nicht speichern',
    aiZdrHint:
      'Empfohlen und voreingestellt. Modelle, die es bei OpenRouter nur mit Datenspeicherung gibt, funktionieren damit nicht – PostEulen schaltet diese Einstellung nie von selbst ab und weicht auch nicht auf solche Anbieter aus.',
    aiZdrWarning:
      'Achtung: Das OpenRouter-Modell „{model}“ gibt es nur bei Anbietern, die Daten speichern. Mit „Zero Data Retention“ schlagen alle Aufrufe damit fehl – bitte ein Modell ohne Datenspeicherung wählen.',
    aiFallback: 'Bei einem Fehler einmal den anderen Anbieter mit seinem Modell versuchen',
    aiFallbackHint:
      'Standardmäßig aus. Eingeschaltet gehen Briefe im Fehlerfall auch an den anderen Anbieter – dafür braucht er einen Key und ein Modell.',
    aiLimitsHint: 'Die Tageslimits zählen die Aufrufe beider Anbieter zusammen.',
    aiLimitExplainer: 'Tageslimit des Erklärbärs',
    aiUsed: 'Heute verbraucht: {used} von {limit}',
    aiBotsLimit: 'Tageslimit der Bots aus dem Kontrollzentrum',
    aiBotsUsed: 'Bots heute verbraucht: {used} von {limit}',
    aiSave: 'Einstellungen speichern',
    aiTest: 'Verbindung zu {provider} testen',
    aiTestOk: 'Verbindung zu {provider} in Ordnung.',
    errorsTitle: 'Fehlerprotokoll',
    errorsNone: 'Keine Einträge.',
    errorCause: 'Ursache',
    errorAction: 'Was tun',
    errorRead: 'Als gelesen markieren',
    errorDelete: 'Löschen',
    /** v3.3.0: voluntary error reports in the error log (SPEC 13 item 7). */
    diagBadge: 'mit Fehlerbericht',
    diagCase: 'Fall {id}',
    diagTitle: 'Fehlerbericht',
    diagExpired: 'Die Fehlerberichte zu diesem Eintrag sind nach 30 Tagen gelöscht worden.',
    diagSender: 'Absender',
    diagRecipient: 'Empfänger',
    diagReceived: 'eingegangen {time} · Server {backend}',
    diagField: 'Angabe',
    diagDiffers: 'unterschiedlich',
    diagHintsTitle: 'Mögliche Ursachen und nächste Schritte (Vermutungen, keine sicheren Befunde)',
    diagCopy: 'Diagnosebericht kopieren',
    diagDownload: 'Als JSON herunterladen',
    diagCopyPair: 'Beide Berichte kopieren',
    diagDownloadPair: 'Beide als JSON herunterladen',
    diagCopied: 'Kopiert.',
    diagCopyAll: 'Alle Fehlermeldungen kopieren',
    diagCopiedAll: '{count} Einträge mit allen Fehlerberichten kopiert.',
    diagCopyManual:
      'Kopieren ging nicht automatisch. Der Text ist unten markiert – bitte mit Strg+C (Mac: ⌘+C) kopieren.',
    diagCopyManualLabel: 'Alle Fehlermeldungen als Text',
    diagHint_cause_missing_keys:
      'Der Kontakt-Tresor des Geräts kannte keine Schlüssel der Gegenseite – etwa nach einer Trennung oder wenn der Kontakt neu verbunden wurde. Prüfen, ob beide noch verbunden sind; ein erneuter Abgleich hilft oft.',
    diagHint_cause_incomplete_sync:
      'Der Abgleich des Kontakt-Tresors lief nicht zu Ende (Netz, Zeitlimit). Meist hilft es, die App neu zu laden; bleibt es so, Server-Erreichbarkeit und Fehler beim Tresor prüfen.',
    diagHint_cause_missing_local_data:
      'Die eigenen Schlüssel fehlten auf dem Gerät – etwa nach dem Löschen von Website-Daten. Neu anmelden lädt sie wieder.',
    diagHint_cause_decryption:
      'Der Brief ließ sich nicht entschlüsseln: veralteter Schlüssel, beschädigtes Chiffrat oder ein Fehler beim Versiegeln. Liegen Berichte beider Seiten vor, vergleichen.',
    diagHint_cause_signature:
      'Die Signatur passte zu keinem bekannten Schlüssel des Absenders – häufig ein Schlüsselwechsel des Absenders oder ein veralteter Kontakt-Tresor beim Empfänger.',
    diagHint_cause_metadata:
      'Die signierten Angaben weichen von denen des Servers ab. Das kann auf einen Programmfehler beim Speichern oder auf einen Eingriff am Server hindeuten.',
    diagHint_cause_format:
      'Unerwartetes Format – möglicherweise unterschiedliche App-Versionen der beiden Seiten.',
    diagHint_cause_length:
      'Längenfehler – möglicherweise ein Fehler beim Versiegeln oder Speichern.',
    diagHint_cause_mapping:
      'Absender oder Empfänger passten nicht – ein Programmfehler bei der Zuordnung oder ein Eingriff am Server.',
    diagHint_cause_missing_server_data:
      'Der Server lieferte den Brief unvollständig – Datenbank und Speicherplatz prüfen.',
    diagHint_cause_unexpected_plaintext:
      'Der Server lieferte einen unverschlüsselten Brief in einem Gespräch zwischen Menschen – ernst nehmen und den Server prüfen.',
    diagHint_cause_unknown: 'Die Ursache ließ sich nicht einordnen.',
    diagHint_readable_again:
      'Beim erneuten Versuch war der Brief wieder lesbar – vermutlich ein vorübergehendes Problem (Abgleich, Netz, Zwischenspeicher).',
    diagHint_versions_differ: 'Die beiden Seiten nutzen unterschiedliche App-Versionen.',
    diagHint_outdated_app:
      'Die App oder ihr Zwischenspeicher war nicht auf dem Stand des Servers – ein Neuladen bzw. Update der App kann helfen.',
    diagHint_only_recipient: 'Bisher liegt nur der Bericht des Empfängers vor.',
    diagHint_only_sender: 'Bisher liegt nur der Bericht des Absenders vor.',
    diagHint_both_decrypt:
      'Beide Seiten konnten den Brief nicht entschlüsseln – das spricht eher für ein beschädigtes Chiffrat oder einen Fehler beim Versiegeln als für einen Schlüssel auf einem Gerät.',
    diagHint_sync_incomplete: 'Der Kontakt-Tresor war am Ende nicht abgeglichen.',
    /** v0.6.1: merged entries („23× · zuletzt 7. Nov. 2026, 14:05“). */
    errorRepeated: '{count}× · zuletzt {time}',
    unread: 'neu',
    severity_info: 'Info',
    severity_warning: 'Warnung',
    severity_error: 'Fehler',
    /** v0.8 */
    switchLanguage: 'English',
    /** v0.8.2 */
    bannersTitle: 'Banner für alle',
    bannersIntro:
      'Ein Hinweis oben in der App für alle angemeldeten Konten – auch für Konten, die erst später entstehen –, vom Beginn bis zum Ende (höchstens 90 Tage). Jeder kann ihn für sich ausblenden. Ohne englischen Text sehen englische Konten den deutschen.',
    bannerTextDe: 'Text (Deutsch, bis 500 Zeichen)',
    bannerTextEn: 'Text (Englisch, optional)',
    bannerStart: 'Beginn',
    bannerEnd: 'Ende',
    bannerCreate: 'Banner einstellen',
    bannerSaved: 'Das Banner ist eingestellt.',
    bannerDelete: 'Löschen',
    bannersNone: 'Keine Banner.',
    bannerPeriod: '{start} bis {end}',
    /** v2.0.2: the maintenance mode (SPEC 13 item 17). */
    maintenanceTitle: 'Wartungsmodus',
    maintenanceIntro:
      'Während einer Wartung sind App und Bots-Kontrollzentrum für alle geschlossen und zeigen einen Hinweis; nur dieses Adminpanel bleibt erreichbar. Offene Apps werden sofort getrennt, die Eulenwelt ruht (was in der Zeit fällig wäre – Landungen, Zustellungen, Events, Tagesgold –, folgt danach in der richtigen Reihenfolge), und gleich nach dem Beginn wird eine Sicherung erstellt. Ab der Ankündigung sehen alle ein Banner, das sich nicht wegklicken lässt. Die Tage der Wartung zählen für alle aktiven Spieler als aktive Tage.',
    maintenanceLimits: 'Höchstens {hours} Stunden; Beginn höchstens {days} Tage im Voraus.',
    maintenanceStartNow: 'Sofort beginnen',
    maintenanceStart: 'Beginn',
    maintenanceEnd: 'Ende',
    maintenanceAnnounce: 'Ankündigen ab (Banner)',
    maintenancePlan: 'Wartung planen',
    maintenanceSave: 'Änderung speichern',
    maintenanceCancel: 'Geplante Wartung absagen',
    maintenanceEndNow: 'Wartung jetzt beenden',
    maintenanceChangeEnd: 'Ende ändern',
    maintenanceNone: 'Keine Wartung geplant.',
    maintenancePlanned: 'Geplant: {start} bis {end}. Banner ab {announce}.',
    maintenanceActive: 'Die Wartung läuft seit {start}. Geplantes Ende: {end}.',
    maintenanceDone: 'Letzte Wartung: {start} bis {end}.',
    maintenanceBackupRequested: 'Sicherung: wird erstellt …',
    maintenanceBackupOk: 'Sicherung: erstellt um {time}.',
    maintenanceBackupFailed: 'Sicherung: fehlgeschlagen – siehe Fehlerprotokoll.',
    maintenanceConfirmNow:
      'Die Wartung beginnt sofort, und alle Nutzer werden getrennt. Fortfahren?',
    maintenanceSaved: 'Gespeichert.',
  },
  /** v0.8: the bots control centre (bots.<domain>, SPEC 10.12). */
  centre: {
    title: 'PostEulen – Bots-Kontrollzentrum',
    loginHeading: 'Anmeldung im Bots-Kontrollzentrum',
    /** v2.0.2: the maintenance mode (SPEC 13 item 17). */
    maintenanceTitle: 'Wartung',
    maintenanceText:
      'Die Instanz wird gerade gewartet. Das Bots-Kontrollzentrum ist bis voraussichtlich {end} geschlossen. Events, die in diese Zeit fallen, gehen gleich danach auf die Reise.',
    maintenanceTextNoEnd:
      'Die Instanz wird gerade gewartet. Das Bots-Kontrollzentrum ist bald wieder offen. Events, die in diese Zeit fallen, gehen gleich danach auf die Reise.',
    maintenanceBanner:
      'Wartung angekündigt: Vom {start} bis voraussichtlich {end} sind App und Bots-Kontrollzentrum geschlossen. Events, die in diese Zeit fallen, gehen gleich danach auf die Reise.',
    maintenanceAgain: 'Nochmal nachsehen',
    sessionExpired:
      'Nach 12 Stunden ohne Aktivität wurdest du abgemeldet. Bitte melde dich neu an.',
    overviewTitle: 'Bots',
    overviewIntro:
      'Bots sind Brieffiguren für alle Spielerinnen und Spieler: eine Identität, ein Charakter, ein Plan. Briefwechsel, Gedächtnis und Zustellung hat jede und jeder für sich. Der Erklärbär ist fest eingebaut und erscheint hier nicht.',
    none: 'Noch keine Bots.',
    newName: 'Name des neuen Bots (3–30 Zeichen)',
    create: 'Bot anlegen',
    createConfirm:
      'Den Bot „{name}“ anlegen? Er ist zunächst ein leerer Entwurf: ohne Wohnort, für niemanden sichtbar, er tut nichts.',
    state_draft: 'Entwurf',
    state_active: 'aktiv',
    state_paused: 'pausiert',
    statsTotal: 'Insgesamt',
    statsRecent: 'Letzte 30 Tage',
    statsLine: '{sent} abgeschickt · {delivered} zugestellt · {read} gelesen · {replies} Antworten',
    plannedCount: '{count} geplante Events',
    open: 'Öffnen',
    back: '← Alle Bots',
    mapTitle: 'Bot-Eulen unterwegs',
    mapIntro:
      'Alle Eulen von Bots, die gerade hinfliegen, rasten oder zurückfliegen – ohne Namen der Spieler und nur grob verortet, damit kein Wohnort zu erkennen ist.',
    /** v0.8.5: legend of the map. */
    legendTitle: 'Legende',
    legendHome: 'Wohnort eines Bots (Raute)',
    legendFlying: 'Bot-Eule fliegt hin (blauer Kreis)',
    legendResting: 'Bot-Eule rastet beim Spieler (grünes Quadrat)',
    legendReturning: 'Bot-Eule fliegt zurück (orangefarbenes Dreieck)',
    legendPicked: 'Gewählter Wohnort (roter Ring)',
    mapNone: 'Gerade ist keine Bot-Eule unterwegs.',
    mapLabel: 'Weltkarte mit Bot-Eulen',
    owl_flying: 'fliegt hin',
    owl_resting: 'rastet',
    owl_returning: 'fliegt zurück',
    owlSleeping: 'schläft gerade',
    zoomIn: 'Vergrößern',
    zoomOut: 'Verkleinern',
    mapReset: 'Ganze Welt',
    tabPlanned: 'Geplante Events',
    tabPast: 'Vergangene Events',
    tabSettings: 'Einstellungen',
    name: 'Name (3–30 Zeichen, eindeutig, für alle Spieler)',
    character: 'Charakter und Hintergrund (geht an die KI)',
    characterHint:
      'Wer ist der Bot, wie schreibt er, was mag er? Das bekommt die KI bei jeder Antwort und jeder Anpassung mit.',
    home: 'Wohnort (überall auf Land)',
    homeHint: 'Auf die Karte tippen oder Koordinaten eingeben.',
    lat: 'Breite in Grad',
    lon: 'Länge in Grad',
    noHome: 'noch kein Wohnort',
    pickedPlace: 'Gewählt: {lat}, {lon}',
    owlMode: 'Eulen des Bots',
    owlOwn: 'eigene Eule (jede Spielerin und jeder Spieler bekommt eine eigene Ausgabe davon)',
    owlLoan: 'zufällige Leiheulen',
    owlSpecies: 'Art der eigenen Eule',
    owlName: 'Name der eigenen Eule',
    owlSex: 'Geschlecht der eigenen Eule',
    owlSexF: 'weiblich',
    owlSexM: 'männlich',
    motivation: 'Motivation der Bot-Eulen (0,5 bis 20; 1 = normal)',
    motivationHint:
      'Gilt dauerhaft für eigene Eule und Leiheulen: Geschwindigkeit, Energie und Erholung mal Motivation. Mit 20 gehen Briefe auch auf andere Kontinente. Bot-Eulen werden nie krank, legen keine Eier und verlieren keine Motivation.',
    restHours: 'Rast beim Spieler in Stunden (0 bis 168)',
    restHint: 'So lange wartet die Eule beim Spieler; so lange kann er ihr eine Antwort mitgeben.',
    playerOwls: 'Spieler dürfen dem Bot auch mit eigenen Eulen und Leiheulen schreiben',
    save: 'Speichern',
    saved: 'Gespeichert.',
    problems: 'Für die Aktivierung fehlt noch: {list}',
    problem_name: 'Name',
    problem_home: 'Wohnort an Land',
    problem_owl_species: 'Art der Eule',
    problem_owl_name: 'Name der Eule',
    problem_owl: 'gültige Eulen-Einstellungen',
    activate: 'Aktivieren',
    activateConfirm:
      'Den Bot „{name}“ wirklich aktivieren? Ab jetzt nimmt er an der Spielwelt teil und führt seine geplanten Events aus.',
    pause: 'Pausieren',
    pauseConfirm:
      '„{name}“ pausieren? Er verschickt nichts Neues; Eulen unterwegs fliegen normal weiter. Events, die während der Pause fällig werden, entfallen.',
    resume: 'Fortsetzen',
    exportBot: 'Bot exportieren (ZIP)',
    deleteTitle: 'Bot endgültig löschen',
    deleteIntro:
      'Atomar und unwiderruflich: geplante Events und Briefe unterwegs entfallen, Eulen der Spieler kehren mit nicht zugestellten Briefen um, alle Chatverläufe und Zusammenfassungen werden gelöscht. Wer Kontakt hatte, bekommt eine Systemnachricht.',
    deleteName: 'Zum Bestätigen den Namen des Bots eintippen',
    delete: 'Endgültig löschen',
    eventNew: 'Neues Event planen',
    eventEdit: 'Event bearbeiten',
    dueAt: 'Zeitpunkt (Ortszeit dieses Geräts)',
    withMove: 'Umzug',
    moveTo: 'Neuer Wohnort',
    withLetter: 'Brief an alle Spieler',
    parchment: 'Pergament',
    parchmentSmall: 'kurz (bis 800 Zeichen)',
    parchmentLarge: 'lang (bis 15.000 Zeichen)',
    eventOwl: 'Eule',
    owlDefault: 'wie in den Einstellungen',
    textFirstDe: 'Deutsch – Erstkontakt (für Spieler ohne früheren Brief dieses Bots)',
    textFollowDe: 'Deutsch – Folgebrief',
    textFirstEn: 'Englisch – Erstkontakt',
    textFollowEn: 'Englisch – Folgebrief',
    pictures: 'Bilder (höchstens 2; JPEG, PNG oder WebP, je bis 5 MB)',
    addPicture: 'Bild hinzufügen',
    removePicture: 'Bild entfernen',
    gift: 'Geschenk an jeden Spieler',
    giftNone: 'keins',
    giftGold: 'Gold',
    giftOwl: 'Eule',
    giftAmount: 'Gold pro Spieler (0,1 bis 100)',
    giftSpecies: 'Eulenarten (bei mehreren bekommt jeder Spieler zufällig eine davon)',
    /** v3.3.0: owl gifts (SPEC 10.8). */
    giftChick: 'Als Küken verschenken',
    giftChickHint:
      'Das Küken wird 7 Tage nach der Ankunft erwachsen. Es fliegt nicht selbst, sondern wird von einer Eule gebracht, die Gold tragen kann (Leiheulen wählt das Postamt passend aus).',
    giftOwlNeedsLetter:
      'Eine geschenkte Eule kommt immer mit einem Brief – bitte einen Brief anlegen.',
    giftOwlLimit: 'Eulen und Küken aus Events ziehen auch bei voller Voliere ein.',
    speciesTexts: 'Unterschiedliche Brieftexte je Eulenart',
    speciesTextsHint:
      'Jeder Spieler bekommt nur den Brief zu seiner Eulenart. Pergament, Bilder, Eule und KI-Kontext gelten für alle.',
    speciesTextLabel: '{species} · {field}',
    naming: 'Namensvergabe',
    namingRecipient: 'Der Empfänger vergibt den Namen',
    namingStandard:
      'Zufälliger Name aus der Standardnamensliste (passend zu Geschlecht und Sprache des Empfängers)',
    namingEvent: 'Zufälliger Name aus einer eigenen Event-Namensliste',
    namesMale: 'Namen für männliche Eulen (einer pro Zeile)',
    namesFemale: 'Namen für weibliche Eulen (einer pro Zeile)',
    namesHint:
      'Gilt nur für dieses Event, für alle Eulenarten und unabhängig von der Sprache. Jeder Name wird erst einmal vergeben, bevor sich Namen wiederholen.',
    previewSpecies: 'Eulenart',
    /** v1.3.1: owl biscuits or treats in the letter (pouch of the player). */
    giftBiscuits: 'Eulenkekse',
    giftTreats: 'Leckerlis',
    giftMealworms: 'Mehlwürmer',
    giftCount: 'Anzahl pro Spieler (1 bis 10)',
    giftNeedsLetter:
      'Eulenkekse, Leckerlis und Mehlwürmer liegen einem Brief bei – bitte einen Brief anlegen.',
    context: 'Zusätzlicher Kontext für die KI (Hintergrund für Antworten nach diesem Event)',
    preview: 'Vorschau',
    previewTitle: 'So sieht der Brief bei den Spielern aus',
    previewLanguage: 'Sprache',
    previewVariant: 'Fassung',
    variantFirst: 'Erstkontakt',
    variantFollow: 'Folgebrief',
    previewParchment: 'Pergament: {size}',
    previewGift: 'Mit dabei: {gift}',
    aiTest: 'KI-Personalisierung testen',
    aiTestIntro:
      'Ein ausgedachter Spielerbrief – die KI zeigt, wie sie den Folgebrief dieses Events daraufhin anpassen würde (wer dem Bot schreibt, kennt ihn schon). Als bisheriger Verlauf dient der Brief des vorigen Events. Im echten Betrieb bekommt die KI die letzten 15 Briefe mit dem Spieler und eine Zusammenfassung der älteren. Es wird nichts verschickt, gespeichert oder gezählt (außer im KI-Kontingent).',
    aiLetter: 'Ausgedachter Spielerbrief',
    aiRun: 'Testen',
    aiResult: 'So würde der Bot schreiben:',
    aiProblem_no_key:
      'Für den aktiven KI-Anbieter ist kein Key oder kein Modell hinterlegt (Adminpanel, „KI-Einstellungen“).',
    aiProblem_limit: 'Das Tageslimit der Bots ist für heute erreicht.',
    aiProblem_error: 'Die KI hat nicht geantwortet. Bitte später erneut versuchen.',
    aiProblem_filtered:
      'Der Vorfilter hat den ganzen Testbrief entfernt (Drogen, Sexualität oder Gewalt). Auf so einen Brief antwortet der Bot nicht.',
    saveEvent: 'Event speichern',
    cancel: 'Abbrechen',
    edit: 'Bearbeiten',
    deleteEvent: 'Löschen',
    deleteEventConfirm: 'Dieses Event wirklich löschen?',
    /** v3.1.0: only one of the four versions of the letter is filled in (SPEC 10.8). */
    oneTextConfirm:
      'Du hast nur eine der vier Fassungen ausgefüllt. Soll dieser Brief für alle vier Felder verwendet werden (Erstkontakt und Folgebrief, Deutsch und Englisch)? Ist ein funktionierender KI-Zugang hinterlegt, wird er dabei für die andere Sprache automatisch übersetzt.',
    oneTextUntranslated:
      'Die automatische Übersetzung hat nicht geklappt – der Brief steht jetzt in allen vier Feldern in derselben Sprache.',
    plannedTitle: 'Geplante Events (chronologisch)',
    plannedNone: 'Keine geplanten Events.',
    summaryMove: 'Umzug',
    summaryLetter: 'Brief',
    summaryGold: '{amount} Gold',
    summaryOwl: 'Eule ({species})',
    summaryChick: 'Küken ({species})',
    summaryBiscuits: '{count} Eulenkekse',
    summaryTreats: '{count} Leckerlis',
    summaryMealworms: '{count} Mehlwürmer',
    select: 'Für den Export auswählen',
    exportSelected: 'Ausgewählte Events exportieren',
    pastTitle: 'Vergangene Events (Archiv)',
    pastNone: 'Noch keine vergangenen Events.',
    /** v0.8.5 */
    pastRetention:
      '36 Monate nach dem Versand wird ein Event endgültig gelöscht – mit Texten, Zahlen, Zustellungen und Bildern, die sonst nichts mehr nutzt. Die Statistik der Bots bleibt.',
    pastState_running: 'läuft (Briefe oder Antworten unterwegs)',
    pastState_archived: 'abgeschlossen',
    pastState_skipped: 'nicht ausgeführt',
    pastStarted: 'Versand: {time}',
    reachFirst: 'Erste Ankunft bei einem Spieler: {time}',
    reachLast: 'Letzte Ankunft bei einem Spieler: {time}',
    reachAbout: 'ca. {time}',
    reachHint:
      'ca. = geschätzt aus den Flügen zum nächsten und zum entferntesten Spieler mit den heutigen Einstellungen (ohne Wartezeit auf die eigene Bot-Eule).',
    pastArchived: 'Abgeschlossen: {time}',
    /** v1.5.2: editing and deleting events that ran (SPEC 10.8, 10.10). */
    pastEdit: 'Texte bearbeiten',
    pastEditIntro:
      'Dieses Event ist schon gelaufen. Du kannst nur noch die Texte, die Bilder und den Kontext ändern. Die Änderung erreicht nur Briefe, die noch niemand gelesen hat – auch solche, die gerade unterwegs sind. Briefe, die die KI persönlich auf einen Spielerbrief angepasst hatte, passt sie mit dem neuen Text noch einmal an; bis dahin behalten sie den alten Text. Gelesene Briefe bleiben, wie sie sind.',
    pastEdited:
      'Gespeichert. Ungelesene Briefe mit neuem Text: {changed}. Persönlich angepasste Briefe, die die KI neu anpasst: {rewriting}.',
    /** v1.5.3: changing an event that ran needs the password (SPEC 10.8). */
    pastEditPasswordHint:
      'Weil eine Änderung viele KI-Aufrufe auslösen kann, fragt das Kontrollzentrum vor dem Speichern noch einmal nach seinem Passwort.',
    pastDelete: 'Endgültig löschen',
    pastDeleteTitle: 'Event endgültig löschen',
    pastDeleteWarning:
      'Achtung, das lässt sich nicht rückgängig machen! Das Event verschwindet mit allen seinen Briefen aus den Briefwechseln aller Spieler – auch mit Briefen, die schon gelesen wurden. Bot-Eulen dieses Events, die noch unterwegs sind oder bei Spielern rasten, verschwinden ersatzlos mit allem, was sie tragen. Gelöscht werden auch die Antworten der Spieler auf diesen Brief (bis zum nächsten Brief eines Events) und die spontanen Antworten des Bots darauf; Eulen von Spielern, die gerade eine solche Antwort tragen, kehren um. Geschenke, die schon angekommen sind (Gold, Eule, Beutel), bleiben bei den Spielern. Ein Umzug des Bots bleibt, ebenso die Gesamtstatistik des Bots.',
    pastDeletePassword: 'Zur Bestätigung: Passwort des Kontrollzentrums',
    pastDeleteRun: 'Event endgültig löschen',
    pastDeleted: 'Gelöscht. Briefe des Events: {letters}. Antworten von Spielern: {replies}.',
    pastNumbers:
      '{recipients} Empfänger · {sent} abgeschickt · {delivered} zugestellt · {read} gelesen · {replies} Antworten',
    importTitle: 'Export und Import',
    importIntro:
      'Ein Import ergänzt nur: Einstellungen vorhandener Bots bleiben, vorhandene Event-IDs werden übersprungen, vergangene Events landen im Archiv und werden nie verschickt. Neue Bots kommen als Entwurf.',
    exportAll: 'Alle Bots exportieren (ZIP)',
    importFile: 'Export-Datei (ZIP)',
    importTarget: 'Events in diesen Bot übernehmen (optional)',
    importTargetNone: '– wie in der Datei –',
    importPreview: 'Vorschau anzeigen',
    importApply: 'Jetzt importieren',
    importDone: 'Import abgeschlossen.',
    importBot_new: '{name}: neu (als Entwurf)',
    importBot_merge: '{name}: wird ergänzt (Einstellungen bleiben)',
    importBot_conflict: '{name}: Konflikt – wird übersprungen ({reason})',
    conflict_name_taken: 'Name schon vergeben',
    conflict_name_invalid: 'Name ungültig',
    conflict_id_elsewhere: 'ID gehört zu einem anderen Bot',
    importEvents: '{planned} geplant · {past} ins Archiv · {skip} übersprungen (ID vorhanden)',
    loading: 'Lädt …',
  },
  /** v1.4.3: the second factor (SPEC 5.11) – app, admin panel and control centre. */
  twoFactor: {
    title: 'Zwei-Faktor-Anmeldung',
    intro:
      'Mit der Zwei-Faktor-Anmeldung brauchst du beim Anmelden außer dem Passwort einen sechsstelligen Code, den eine App auf deinem Handy oder Computer alle 30 Sekunden neu erzeugt – zum Beispiel KeePassXC, Aegis oder FreeOTP. Wer nur das Passwort kennt, kommt dann nicht hinein.',
    warning:
      'Wichtig: Beim Einschalten bekommst du zehn Notfallcodes. Mit jedem davon kommst du einmal ohne App hinein und kannst die Zwei-Faktor-Anmeldung auch ausschalten. Hast du weder die App noch einen Notfallcode, bleibt das Konto für immer verschlossen – niemand kann es wieder öffnen.',
    warningPanel:
      'Wichtig: Beim Einschalten bekommst du zehn Notfallcodes. Mit jedem davon kommst du einmal ohne App hinein und kannst die Zwei-Faktor-Anmeldung auch ausschalten. Ohne App und Notfallcode hilft nur noch „sudo posteulen-cli {command}“ auf dem Server: Es setzt Passwort und Zwei-Faktor-Anmeldung zurück.',
    off: 'Die Zwei-Faktor-Anmeldung ist ausgeschaltet.',
    on: 'Die Zwei-Faktor-Anmeldung ist eingeschaltet. Noch {count} Notfallcodes übrig.',
    onOne: 'Die Zwei-Faktor-Anmeldung ist eingeschaltet. Noch 1 Notfallcode übrig.',
    onNone:
      'Die Zwei-Faktor-Anmeldung ist eingeschaltet. Alle Notfallcodes sind verbraucht – schalte sie aus und wieder ein, um neue zu bekommen.',
    password: 'Passwort',
    start: 'Einschalten',
    stepPassword: 'Passwort wird geprüft …',
    scan: 'Lies den QR-Code mit deiner App ein oder tippe den Schlüssel ab. Gib danach den Code ein, den die App zeigt.',
    qrAlt: 'QR-Code für die App',
    secret: 'Schlüssel zum Abtippen',
    confirm: 'Bestätigen und einschalten',
    cancel: 'Abbrechen',
    codesTitle: 'Deine Notfallcodes',
    codes:
      'Sie werden nur jetzt angezeigt. Schreib sie auf oder speichere sie an einem sicheren Ort außerhalb dieses Geräts (zum Beispiel in KeePassXC). Jeder Code gilt genau einmal.',
    codesCopy: 'Codes kopieren',
    codesCopied: 'Die Codes sind in der Zwischenablage.',
    codesDone: 'Ich habe die Codes sicher aufbewahrt',
    disable: 'Ausschalten',
    disableIntro:
      'Zum Ausschalten brauchst du das Passwort und einen Code aus der App oder einen Notfallcode.',
    code: 'Code aus der App oder Notfallcode',
    codeHint: '6 Ziffern aus deiner App oder einer deiner Notfallcodes (z. B. ABCDE-FGH23).',
    wrong: 'Der Code stimmt nicht. Codes der App gelten nur 30 Sekunden – nimm den aktuellen.',
    enabled: 'Die Zwei-Faktor-Anmeldung ist jetzt eingeschaltet.',
    disabled: 'Die Zwei-Faktor-Anmeldung ist jetzt ausgeschaltet.',
    loginHeading: 'Zwei-Faktor-Anmeldung',
    loginIntro: 'Gib den Code aus deiner App ein – oder einen deiner Notfallcodes.',
    loginSubmit: 'Anmelden',
    stepCode: 'Code wird geprüft …',
  },
  errors: {
    gift_not_allowed:
      'Nur aktive Spieler können alle zwei Wochen Gold oder eine Eule verschenken oder im Eulenbasar tauschen.',
    gift_recent:
      'Du hast in den letzten zwei Wochen schon Gold oder eine Eule verschenkt oder getauscht. Ein Geschenk oder Tausch ist alle zwei Wochen möglich.',
    rescue_done_today: 'Das hat diese Eule heute schon bekommen. Morgen wieder!',
    rescue_healed: 'Diese Eule ist schon wieder gesund.',
    rescue_not_healed: 'Diese Eule ist noch nicht wieder gesund.',
    /** v1.3.1 */
    user_not_found: 'Ein Konto mit diesem Namen gibt es nicht.',
    privilege_until: 'Bitte ein Ende in der Zukunft wählen.',
    privilege_not_found: 'Dieser Spieler hat keinen Sonderstatus.',
    admin_info_until: 'Bitte ein Ende in der Zukunft wählen.',
    admin_info_full: 'Es bekommen schon drei Spieler die Admin-Info. Beende zuerst einen Zugang.',
    admin_info_not_found: 'Dieser Spieler bekommt keine Admin-Info.',
    gift_needs_letter:
      'Eulenkekse, Leckerlis und Mehlwürmer liegen einem Brief bei – bitte einen Brief anlegen.',
    /** v3.3.0: owl gifts of bot events (SPEC 10.8). */
    gift_owl_needs_letter:
      'Eine geschenkte Eule kommt immer mit einem Brief – bitte einen Brief anlegen.',
    gift_chick_carrier:
      'Ein Küken bringt eine Eule, die Gold tragen kann. Die eigene Eule dieses Bots kann das nicht – wähle für dieses Event eine Leiheule oder in den Einstellungen eine andere Art.',
    gift_name_invalid:
      'Ein Name der Namensliste ist kein gültiger Eulenname (2 bis 20 Zeichen, nur Buchstaben, Ziffern und einzelne Leerzeichen).',
    gift_names_missing:
      'Bitte trage für männliche und für weibliche Eulen jeweils mindestens einen Namen ein.',
    stale: 'Inzwischen ist hier ein anderes Konto angemeldet. Bitte lade die Seite neu.',
    account_mismatch: 'Inzwischen ist hier ein anderes Konto angemeldet. Bitte lade die Seite neu.',
    banner_invalid:
      'Der Text des Banners enthält Zeichen, die nicht erlaubt sind (z. B. Emojis), oder fehlt.',
    banner_period: 'Bitte ein Ende in der Zukunft wählen, höchstens 90 Tage nach dem Beginn.',
    /** v2.0.2: the maintenance mode (SPEC 13 item 17). */
    maintenance: 'Die Instanz wird gerade gewartet. Bitte versuche es später noch einmal.',
    maintenance_period: 'Bitte einen Beginn ab jetzt und ein Ende nach dem Beginn wählen.',
    maintenance_too_long: 'Eine Wartung dauert höchstens 72 Stunden.',
    maintenance_too_far: 'Eine Wartung lässt sich höchstens 90 Tage im Voraus planen.',
    maintenance_none: 'Gerade ist keine passende Wartung geplant oder im Gange.',
    internal: 'Da ist etwas schiefgegangen. Bitte versuche es später noch einmal.',
    not_found: 'Das gibt es hier nicht.',
    bad_request: 'Die Anfrage war ungültig.',
    forbidden_origin: 'Diese Anfrage ist von hier aus nicht erlaubt.',
    unsupported_media_type: 'Bitte nur JSON senden.',
    payload_too_large: 'Die Anfrage ist zu groß.',
    client_outdated: 'Die App ist veraltet. Bitte neu laden.',
    storage_full:
      'Im Eulenturm ist gerade kein Platz für neue Briefe. Bitte sag dem Administrator Bescheid.',
    storage_limits_invalid:
      'Bitte ganze oder halbe Gigabyte eingeben (0,5 bis 1.000), die Warnung größer als die Schranke.',
    rate_limited: 'Langsam, die Eulen kommen nicht hinterher. Bitte warte kurz.',
    tor_disabled:
      'Der Zugang über das Tor-Netz ist gerade abgeschaltet. Bitte versuch es später noch einmal oder nutze die normale Adresse.',
    offline: 'Keine Verbindung – Eulen brauchen Netz.',
    unauthorized: 'Bitte melde dich an.',
    login_failed: 'Name oder Passwort stimmen nicht.',
    registration_closed: 'Neue Konten können gerade nicht erstellt werden.',
    invite_invalid: 'Der Einladungscode ist ungültig oder abgelaufen.',
    captcha_invalid:
      'Die Prüfung gegen Missbrauch ist fehlgeschlagen. Bitte versuche es noch einmal.',
    name_unavailable: 'Diesen Namen gibt es schon (oder einen zum Verwechseln ähnlichen).',
    name_too_short: 'Der Name ist zu kurz (mindestens 3 Zeichen).',
    name_too_long: 'Der Name ist zu lang (höchstens 20 Zeichen).',
    bot_name_too_long: 'Der Name ist zu lang (höchstens 30 Zeichen).',
    name_invalid_characters: 'Der Name enthält Zeichen, die nicht erlaubt sind.',
    name_invalid_spaces: 'Keine Leerzeichen am Anfang oder Ende und keine doppelten Leerzeichen.',
    name_reserved: 'Dieser Name ist reserviert.',
    home_invalid: 'Dieser Wohnort geht nicht. Bitte wähle einen Ort an Land auf der Karte.',
    reservation_expired: 'Das hat zu lange gedauert. Bitte versuche es noch einmal.',
    reauth_required: 'Bitte gib dein Passwort noch einmal ein.',
    two_factor_wrong:
      'Der Code stimmt nicht. Codes der App gelten nur 30 Sekunden – nimm den aktuellen.',
    two_factor_setup_expired: 'Das Einschalten hat zu lange gedauert. Bitte noch einmal von vorn.',
    two_factor_active: 'Die Zwei-Faktor-Anmeldung ist schon eingeschaltet.',
    password_change_required: 'Bitte ändere zuerst das Erstpasswort.',
    admin_not_set_up: 'Die Verwaltung ist noch nicht eingerichtet (posteulen-cli admin-init).',
    contact_limit: 'Heute sind keine weiteren Anfragen möglich (höchstens 20 pro Tag).',
    recipient_invalid: 'An diesen Empfänger kann gerade kein Brief geschickt werden.',
    recipient_inactive: 'Dieser Kontakt ist inaktiv und kann keine Briefe empfangen.',
    key_warning: 'Wegen einer Schlüsselwarnung ist der Versand an diesen Kontakt gesperrt.',
    gold_insufficient: 'Dafür reicht dein Gold nicht.',
    letter_token_expired: 'Das hat zu lange gedauert. Bitte noch einmal auf „Absenden“ tippen.',
    vault_version: 'Das Adressbuch wurde inzwischen geändert. Bitte neu laden.',
    push_endpoint_invalid: 'Dieser Push-Dienst wird nicht unterstützt.',
    push_not_subscribed: 'Benachrichtigungen sind noch nicht eingerichtet.',
    owl_not_ready: 'Diese Eule ist gerade nicht einsatzbereit.',
    voucher_invalid: 'Dieser Gutschein ist ungültig, abgelaufen oder schon eingelöst.',
    feedback_daily: 'Heute hast du schon eine Nachricht an den Admin geschickt.',
    feedback_empty: 'Bitte schreib etwas.',
    feedback_too_long: 'Die Nachricht ist zu lang (höchstens 300 Zeichen).',
    feedback_invalid: 'Die Nachricht enthält Zeichen, die nicht erlaubt sind.',
    owl_recipients: 'So viele Empfänger kann diese Eule nicht anfliegen (höchstens 5).',
    owl_limit: `Du hast schon ${MAX_OWLS} eigene Eulen – so viele, wie es Eulenarten gibt. Mehr gehen nicht.`,
    recipient_owl_limit: `Dieser Kontakt hat schon ${MAX_OWLS} Eulen und kann keine weitere bekommen.`,
    owl_lent_this_quarter:
      'Diese Eule hat in diesem Quartal schon im Eulenpostamt ausgeholfen. Im nächsten Quartal geht es wieder.',
    vacation_exists: 'Du hast schon einen Urlaub geplant oder bist gerade im Urlaub.',
    vacation_start_past: 'Der Beginn liegt in der Vergangenheit.',
    vacation_start_too_late: 'Ein Urlaub lässt sich höchstens drei Monate im Voraus planen.',
    vacation_too_short: 'Ein Urlaub dauert mindestens einen Tag.',
    vacation_too_long: 'Ein Urlaub dauert höchstens sechs Wochen.',
    vacation_year_full: 'In diesem Kalenderjahr hast du schon dreimal Urlaub gemacht.',
    vacation_none: 'Gerade ist kein Urlaub geplant oder unterwegs.',
    owl_not_for_sale: 'Diese Eule ist in der Menagerie nicht zu kaufen.',
    owl_fed_today: 'Diese Eule hat heute schon gefressen und ist satt.',
    owl_chick_care: 'Küken bekommen nur Mehlwürmer und Streicheleinheiten.',
    owl_watered_today: 'Diese Eule hat heute schon getrunken.',
    owl_snacked_today: 'Diese Eule hat heute schon ihr Lieblingsleckerli bekommen und ist satt.',
    owl_cannot_carry:
      'Diese Eule kann das nicht tragen. Wähle eine andere Eule oder ein kurzes Pergament.',
    /** v1.5.1: planned delivery. */
    arrive_too_late:
      'So lange kann die Eule nicht warten – höchstens drei Tage später als möglich. Bitte wähle eine frühere Ankunft.',
    schedule_off:
      'Die geplante Zustellung ist ausgeschaltet. Du kannst sie in den Einstellungen bei den Briefen einschalten.',
    schedule_not_here: 'Eine geplante Ankunft geht nur zu Menschen und nicht mit einer Gast-Eule.',
    owl_not_home: 'Das geht nur, wenn die Eule zu Hause ist.',
    owl_name_mismatch:
      'Der Name stimmt nicht. Bitte tippe den Namen der Eule genau so ein, wie er dasteht.',
    owl_release_limit:
      'Freilassen geht nur, solange du mehr als 5 eigene Eulen hast (Küken zählen mit).',
    owl_rename_blocked: 'Diese Eule kann erst im nächsten Kalenderjahr wieder umbenannt werden.',
    owl_name_too_short: 'Der Name ist zu kurz (mindestens 2 Zeichen).',
    owl_name_too_long: 'Der Name ist zu lang (höchstens 20 Zeichen).',
    owl_name_invalid_characters: 'Der Name enthält Zeichen, die nicht erlaubt sind.',
    owl_name_invalid_spaces:
      'Keine Leerzeichen am Anfang oder Ende und keine doppelten Leerzeichen.',
    transfer_amount: 'Bitte gib 0,1 bis 20,0 Gold ein.',
    loan_not_offered: 'Diese Eulenart gibt es heute nicht zu leihen.',
    loan_limit: 'Du hast heute schon alle vier Leiheulen geliehen. Morgen gibt es neue.',
    loan_species: 'Diese Leiheule hast du heute schon geliehen.',
    owl_not_sick: 'Diese Eule ist nicht krank.',
    owl_unnamed: 'Bitte gib dem Küken zuerst einen Namen.',
    clutch_done: 'Aus diesem Gelege ist schon alles verschenkt, was verschenkt werden musste.',
    name_change_blocked: 'Du kannst deinen Namen erst im nächsten Kalenderjahr wieder ändern.',
    home_change_blocked: 'Den Wohnort kannst du höchstens 3-mal pro Kalendermonat ändern.',
    bot_write_lock: 'Diesem Bot hast du heute schon geschrieben. Morgen geht es wieder.',
    bot_owls_only:
      'Diesem Bot kannst du nur mit seiner eigenen Eule antworten, solange sie bei dir rastet.',
    bot_incomplete: 'Der Bot ist noch nicht vollständig: Name, Wohnort und Eule fehlen.',
    home_not_land: 'Dieser Ort liegt im Wasser. Bitte einen Ort an Land wählen.',
    event_empty: 'Ein Event braucht einen Umzug, einen Brief oder ein Geschenk.',
    event_in_past: 'Der Zeitpunkt liegt in der Vergangenheit.',
    event_started:
      'Dieses Event ist schon gelaufen. Texte, Bilder und Kontext änderst du unter „Vergangene Events“.',
    event_planned: 'Dieses Event ist noch geplant. Bitte unter „Geplante Events“ bearbeiten.',
    event_texts: 'Bitte alle vier Fassungen des Briefs ausfüllen (ohne Emojis).',
    media_invalid: 'Das Bild lässt sich nicht lesen. Erlaubt sind JPEG, PNG und WebP.',
    media_too_large: 'Das Bild ist zu groß (höchstens 5 MB).',
    media_unknown: 'Ein Bild gehört nicht zu diesem Bot.',
    import_invalid: 'Die Datei ist kein gültiger PostEulen-Bot-Export.',
    name_mismatch: 'Der eingetippte Name stimmt nicht.',
    letter_too_long: 'Der Text ist zu lang.',
    letter_invalid: 'Der Text enthält Zeichen, die nicht erlaubt sind.',
    letter_empty: 'Bitte schreib etwas.',
    /** v3.3.0: error reports (SPEC 8.4.2). */
    diagnosis_sent: 'Zu diesem Brief hast du bereits einen Fehlerbericht gesendet.',
    diagnosis_limit: 'Heute hast du schon genug Fehlerberichte gesendet. Morgen geht es wieder.',
    diagnosis_busy:
      'Gerade kommen sehr viele Fehlerberichte an. Bitte versuch es später noch einmal.',
    /** v3.3.0: AI settings. */
    ai_no_key: 'Für diesen Anbieter ist kein Key hinterlegt.',
    ai_no_model: 'Für diesen Anbieter ist kein Modell gewählt.',
    ai_failed: 'Der Anbieter ist gerade nicht erreichbar.',
    ai_key_invalid: 'Der Anbieter lehnt den Key ab.',
    ai_model_unknown: 'Dieses Modell kennt der Anbieter für diesen Key nicht.',
    ai_model_no_zdr:
      'Dieses Modell gibt es bei OpenRouter nur bei Anbietern, die Daten speichern – mit „Zero Data Retention“ ist es nicht nutzbar.',
    transfer_remaining: 'Nach der Überweisung müssen dir mehr als 10,0 Gold bleiben.',
    /** v2.0.0: the owl bazaar (SPEC 9.13). */
    bazaar_offer_gone: 'Dieses Angebot gibt es nicht mehr.',
    bazaar_owl_not_ready:
      'Diese Eule kann gerade nicht getauscht werden: Sie muss erwachsen sein, einen Namen haben und zu Hause sein – oder in weniger als 48 Stunden zurück.',
    bazaar_owl_unfit: 'Diese Eule passt nicht zu dem, was gesucht wird.',
    bazaar_owl_offered: 'Für diese Eule gibt es schon ein Angebot.',
    bazaar_offer_limit: 'Du hast schon drei Angebote im Basar.',
    bazaar_wish_invalid:
      'Gib mindestens eine Art oder ein Geschlecht an oder wünsch dir irgendein Küken – aber keinen Phönix.',
  },
  images: {
    placeholderAlt: 'Bild folgt',
  },
} as const;

/** The shape of `de` with plain strings, so other languages can fill it (v0.4). */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => R
    : T extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : { readonly [K in keyof T]: Widen<T[K]> };

export type Texts = Widen<typeof de>;

/** Replaces `{key}` placeholders. Unknown keys stay visible to make mistakes obvious. */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}

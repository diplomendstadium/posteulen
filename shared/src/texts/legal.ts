/**
 * Privacy policy and imprint (SPEC 8.11): standard texts of the project. Whoever runs an
 * instance is responsible for adapting them on their own (SPEC 8.11, PROMPT).
 */
import { ADMIN_INFO, ACCOUNT, FEEDBACK, LETTER, LIVE, OPERATIONS } from '../constants.ts';
import { TERRAIN_SOURCES } from '../live/terrain-credits.ts';
import { de } from './de.ts';
import type { HelpSection } from './help.ts';
import {
  IMPRINT_INTRO_EN,
  IMPRINT_SECTIONS_EN,
  PRIVACY_INTRO_EN,
  PRIVACY_SECTIONS_EN,
} from './legal-en.ts';

export const PRIVACY_INTRO =
  'Kurz gesagt: PostEulen speichert so wenig wie möglich. Briefe zwischen Menschen kann nur ihr lesen, IP-Adressen werden nicht gespeichert, und es gibt weder Werbung noch Analyse-Werkzeuge.';

export const PRIVACY_SECTIONS: readonly HelpSection[] = [
  {
    id: 'gespeichert',
    title: 'Was gespeichert wird',
    blocks: [
      'PostEulen fragt weder nach E-Mail-Adresse noch nach Klarname oder Telefonnummer. Gespeichert wird nur, was die App zum Funktionieren braucht:',
      [
        'Konto: Nutzername, fiktiver Wohnort (auf etwa 1 km gerundet), Tag der Registrierung, Tag deiner letzten Aktivität (nur der Tag, keine Uhrzeit) und die gewählte Sprache der App. Dazu 15 Tage lang, an welchen Tagen du aktiv warst und wie viele Briefe du an diesen Tagen an Menschen geschickt und von Menschen bekommen hast – nur die Zahl, nie mit wem; daran erkennt PostEulen, wer gerade verschenken und tauschen darf.',
        'Anmeldung: ein OPAQUE-Datensatz. Aus ihm lässt sich dein Passwort nicht ermitteln; das Passwort selbst verlässt nie dein Gerät.',
        'Zwei-Faktor-Anmeldung (nur wenn du sie einschaltest): das Geheimnis für die Codes deiner App, verschlüsselt mit einem Schlüssel des Servers, der Zeitpunkt des Einschaltens, der zuletzt benutzte Zeitschritt und die noch nicht benutzten Notfallcodes nur als nicht umkehrbare Prüfwerte. Ausschalten oder Kontolöschung entfernt alles.',
        `Sitzung: ein Prüfwert deines Sitzungs-Cookies und der Zeitpunkt der letzten Nutzung; nach ${ACCOUNT.USER_SESSION_IDLE_DAYS} Tagen ohne Nutzung gelöscht.`,
        'Schlüssel: deine öffentlichen Schlüssel lesbar, deine privaten Schlüssel und dein Kontakt-Tresor nur verschlüsselt. Den Schlüssel dafür kennt nur dein Gerät, während du angemeldet bist.',
        'Kontakte: wer mit wem verbunden ist, offene Kontaktanfragen (höchstens 24 Stunden) und Schlüsselwarnungen.',
        'Briefe zwischen Menschen: nur verschlüsselt. Lesbar für den Server sind Absender, Empfänger, Zeitpunkte, Pergamentgröße, Zustell- und Lesestatus (nur ja/nein).',
        'Spielstand: Gold, die letzten 20 Buchungen, Eulen mit ihren Werten und Flügen, Beginn und Ende deiner Urlaube (Urlaubsmodus).',
        'Bot-Chats und Systemnachrichten: im Klartext (siehe unten).',
        `Briefentwürfe (freiwillig, je Chat einer): nur verschlüsselt mit einem Schlüssel, den nur du hast – lesbar für den Server sind nur ungefähre Größe, Zeitpunkt und zu welchem Chat er gehört. Gelöscht beim Absenden, beim Verwerfen, mit dem Chat, mit dem Konto und spätestens ${LETTER.RETENTION_MAX_DAYS} Tage nach dem letzten Speichern.`,
        `Nachrichten an den Admin (freiwillig, aus den Einstellungen): im Klartext und ohne Absender, ${FEEDBACK.RETENTION_DAYS} Tage lang. Am Konto steht nur der Tag der letzten Nachricht (für die Grenze von einer Nachricht pro Tag). Hat der Admin bis zu drei Spieler für die Admin-Info eingetragen, bekommen sie den Text ohne Absender ebenfalls als Systemnachricht. Dieselben Spieler erhalten auch neue Einträge des Fehlerprotokolls, eine Vorschau auf Events der Bots und einmal in der Woche die zusammengezählten Zahlen der Instanz – nichts davon nennt einzelne Konten. Bei ihnen wird das nach ${ADMIN_INFO.RETENTION_DAYS} Tagen gelöscht, und sofort, wenn ihr Zugang endet.`,
        'Benachrichtigungen: die Adresse deines Push-Abos und noch nicht bestätigte Benachrichtigungen (ohne Inhalte).',
        `Namenssperren: für gelöschte oder alte Namen nur ein nicht umkehrbarer Prüfwert, ${ACCOUNT.NAME_LOCK_DAYS} Tage lang.`,
      ],
      'Der Admin sieht nur zusammengezählte Statistiken (zum Beispiel Anzahl der Konten und Briefe pro Tag), ein Fehlerprotokoll ohne personenbezogene Daten und die Nachrichten, die Nutzer ihm freiwillig schicken (ohne Absender; was darin steht, entscheidest du). Er hat keine Nutzerliste, keinen Zugriff auf Briefe und kann nichts an Konten ändern. Die Datenbank selbst enthält die oben genannten Daten aber zwangsläufig lesbar.',
    ],
  },
  {
    id: 'verschluesselung',
    title: 'Ende-zu-Ende-Verschlüsselung und ihre Grenzen',
    blocks: [
      'Briefe zwischen Menschen, auch Begleitbriefe zu Gold, Eulen und Küken, werden auf deinem Gerät verschlüsselt und signiert. Weder der Betreiber noch jemand mit einer Kopie der Datenbank kann sie lesen.',
      'Grenzen: Der Server sieht die Metadaten – wer wem wann schreibt, Kontaktbeziehungen, Pergamentgröße, Zustell- und Lesestatus, fiktive Wohnorte und Spielstände. Und wer dein entsperrtes Gerät in der Hand hat, kann deine Briefe lesen.',
      'Entschlüsselte Briefe liegen nur im Arbeitsspeicher deines Geräts, nie dauerhaft. Für „angemeldet bleiben“ speichert der Browser deine Schlüssel zusätzlich verschlüsselt in seiner Datenbank (IndexedDB), dazu eine verschlüsselte Kopie der Schlüssel deiner Kontakte, mit der er Manipulationen am Server erkennt; beim Abmelden wird beides gelöscht.',
    ],
  },
  {
    id: 'bots',
    title: 'Bots und KI-Anbieter',
    blocks: [
      de.bots.notice,
      'Zum Beantworten schickt der Server den Rollentext des Bots, eine kurze Zusammenfassung eures Briefwechsels, die letzten 6 Briefe (bei Bots aus dem Kontrollzentrum die letzten 15) und deinen neuen Brief an den KI-Anbieter, den der Betreiber gewählt hat: OpenAI (OpenAI, L.L.C., USA bzw. OpenAI Ireland Ltd.) oder OpenRouter (OpenRouter, Inc., USA), das die Anfrage an das gewählte Sprachmodell eines weiteren Anbieters weiterleitet. Fällt der gewählte Anbieter aus, kann der Betreiber erlauben, dass dieselbe Anfrage einmal an den anderen geht. Namen, Nutzer-IDs oder andere Kennungen werden nicht übermittelt. Bei OpenAI ist die Speicherung abgeschaltet, soweit die Schnittstelle das erlaubt (store: false); OpenAI kann Anfragen trotzdem für eine begrenzte Zeit zur Missbrauchserkennung aufbewahren. Über OpenRouter gehen Anfragen voreingestellt nur an Anbieter, die Eingaben und Antworten nicht speichern („Zero Data Retention“); schaltet der Betreiber das ab, können die Anbieter dahinter Anfragen nach ihren eigenen Regeln speichern. OpenRouter selbst speichert nach eigenen Angaben die Texte nicht, nur Angaben zur Anfrage wie Zeitpunkt und Umfang. Schreib Bots deshalb nichts Persönliches.',
      'Vor jeder Antwort geht jeder deiner Briefe an einen Bot zuerst allein an den KI-Anbieter, mit der Bitte, nur die Sätze und Absätze über Drogen, Sexualität und Gewalt zu entfernen. Diese bereinigte Fassung speichert der Server beim Brief (im Klartext wie den Brief selbst) und schickt nur sie für Antworten und Zusammenfassungen an den KI-Anbieter; sie wird mit dem Brief gelöscht.',
      'Die Zusammenfassung liegt im Klartext beim Bot-Chat. Sie wird gelöscht, wenn du den Chat löschst, den Bot entfernst oder dein Konto gelöscht wird.',
      'Neben dem Erklärbär gibt es Bots, die der Betreiber im Bots-Kontrollzentrum anlegt. Ihre geplanten Briefe gehen an alle Konten, die Bots nicht entfernt haben; hast du einem solchen Bot geschrieben, passt die KI seinen nächsten Brief an dich an. Im Kontrollzentrum sieht der Betreiber nur zusammengezählte Zahlen (Briefe abgeschickt, zugestellt, gelesen, Antworten) und auf einer Karte, wo Bot-Eulen gerade fliegen oder rasten – ohne Namen, aber eine rastende Eule steht an deinem fiktiven Wohnort. Die tägliche Sicherung der Bots enthält nur ihre Einstellungen, geplanten Briefe und Bilder, keine Briefe von Spielern. Verschickte Events eines Bots werden 36 Monate nach dem Versand samt ihren Zustellungen an die Spieler endgültig gelöscht.',
      'Möchtest du das nicht, schreib den Bots einfach nicht oder entferne sie in ihrem Chat – oder alle, auch künftige, in den Einstellungen.',
    ],
  },
  {
    id: 'fehlerbericht',
    title: 'Freiwillige Fehlerberichte',
    blocks: [
      'Kann dein Gerät einen Brief nicht anzeigen, kannst du dem Administrator dieser Instanz freiwillig einen Fehlerbericht senden – nur nachdem du im Fenster davor alle Angaben gesehen und zugestimmt hast. Die Zustimmung gilt nur für diesen einen Bericht und wird nicht gespeichert.',
      'Der Bericht enthält nur feste technische Angaben aus einer abgeschlossenen Liste: die PostEulen-Version von App, Server und Zwischenspeicher, Browser- und Systemfamilie mit Hauptversion, Geräteart (Telefon, Tablet, Computer), ob PostEulen als App oder im Browser läuft und online ist, Fehlercode, Schritt und Ursache, Zeitpunkte auf die Minute gerundet, ob der Brief gelesen war, ob Schlüssel und Kontakt-Tresor vorhanden und abgeglichen sind und welche Speicher- und Kryptofunktionen der Browser hat. Nie enthalten: Briefinhalte oder Teile davon, Anhänge, Längen, Schlüssel, Fingerabdrücke, Signaturen, Passwörter, Namen, Konto-, Brief- oder Kontaktkennungen, IP-Adressen, Standort oder die vollständige Kennung deines Browsers. Der Administrator kann deine Briefe auch damit nicht lesen; die Verschlüsselung bleibt unverändert.',
      'Gespeichert wird der Bericht mit einer Fallnummer, die für beide Seiten desselben Briefs gleich ist, aber keine Rückschlüsse auf andere Briefe zulässt. Am Brief wird nur vermerkt, dass deine Seite schon berichtet hat (ein Bericht pro Brief). Den Bericht sieht nur der Administrator; Turmwächter erfahren nur, dass es einen gibt. Er wird 30 Tage nach Eingang automatisch gelöscht, früher, wenn der Administrator den Eintrag löscht. Dein Gegenüber erfährt nichts davon.',
    ],
  },
  {
    id: 'push',
    title: 'Benachrichtigungen',
    blocks: [
      'Benachrichtigungen laufen über den Push-Dienst deines Browsers oder Systems: Apple, Google, Mozilla oder einen UnifiedPush-Server (zum Beispiel ntfy oder den Server deiner Verteiler-App). Die Inhalte sind verschlüsselt und enthalten nie Namen oder Brieftexte. Der Push-Dienst sieht aber, wann dein Gerät eine Benachrichtigung bekommt.',
      'Das Push-Abo wird beim Abmelden, bei der Anmeldung auf einem anderen Gerät und beim Löschen des Kontos entfernt.',
    ],
  },
  {
    id: 'liveansicht',
    title: 'Liveansicht: Satellitenbilder vom BKG und Höhendaten von AWS',
    blocks: [
      'Die Liveansicht zeigt eine fliegende eigene Eule oder Leiheule über Satellitenbildern. Sie ist freiwillig und die einzige Stelle, an der PostEulen Inhalte von einem fremden Server lädt. Bevor dein Browser dort irgendetwas anfragt, fragt PostEulen dich um Erlaubnis; lehnst du ab, wird nichts geladen.',
      [
        'Anbieter: Bundesamt für Kartographie und Geodäsie (BKG), Frankfurt am Main, Deutschland – der Kartendienst „Sentinel-2 Europamosaik“ unter sgx.geodatenzentrum.de. Die Bilder enthalten veränderte Copernicus-Sentinel-Daten der Europäischen Union.',
        'Dein Browser fragt die Bilder direkt beim BKG ab; der PostEulen-Server ist daran nicht beteiligt und sieht die Bilder nicht.',
        'Das BKG erhält dabei technisch notwendig deine IP-Adresse, die Uhrzeit, Angaben deines Browsers (zum Beispiel den User-Agent), die Herkunft der Anfrage (die Adresse dieser PostEulen-Instanz, ohne Unterseite) und die angefragten Bildausschnitte. Weil die Ausschnitte dem Flug deiner Eule folgen, lassen sich daraus unter Umständen Teile ihrer Route und fiktive Wohnorte ablesen.',
        'Nicht übermittelt werden Briefinhalte, Benutzernamen, Konto- oder Spieldaten. Dein Browser schickt dabei keine Cookies mit und verwirft Cookies, die der Dienst setzen möchte.',
        `Deine Zustimmung speichert nur dein Browser in seinem lokalen Speicher, für dieses Konto und ${LIVE.CONSENT_DAYS} Tage lang; danach fragt PostEulen erneut. Dort merkt er sich auch, wie lange du die Liveansicht heute schon genutzt hast (nur den Tag und die Zeit). Der Server erfährt von beidem nichts. Deine Zustimmung kannst du jederzeit in den Einstellungen unter „Liveansicht“ widerrufen; beim Löschen deines Kontos werden Zustimmung und Zeit ebenfalls entfernt.`,
        'Über das Tor-Netz gibt es die Liveansicht nicht.',
      ],
      'Ansicht in 3D (freiwillig, mit eigener Zustimmung): Für Berge und Täler kommen Höhendaten dazu. Ohne diese Zustimmung gibt es die Liveansicht nur flach von oben, und dein Browser fragt nur beim BKG an.',
      [
        'Anbieter: Amazon Web Services (AWS) – die frei verfügbaren „Terrain Tiles“ aus dem Open-Data-Angebot von AWS (Registry of Open Data), gespeichert unter elevation-tiles-prod.s3.amazonaws.com in den USA (Amazon Web Services, Inc., Seattle, USA).',
        'Dein Browser fragt die Höhendaten direkt dort ab; der PostEulen-Server ist daran nicht beteiligt. Amazon erhält dabei technisch notwendig deine IP-Adresse, die Uhrzeit, Angaben deines Browsers (zum Beispiel den User-Agent) und die angefragten Kartenkacheln – also ebenfalls ungefähr, wo deine Eule fliegt. Die Adresse der Seite (Referrer) und Cookies schickt dein Browser nicht mit. Dabei werden Daten in die USA übermittelt.',
        `Die Zustimmung zu den Höhendaten und welche Ansicht (2D oder 3D) du zuletzt gewählt hast, speichert ebenfalls nur dein Browser, für dieses Konto und ${LIVE.CONSENT_DAYS} Tage lang. Du kannst sie in den Einstellungen unter „Liveansicht“ allein widerrufen; der Widerruf der Liveansicht nimmt sie mit.`,
      ],
      'Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Wie das BKG die Daten verarbeitet, steht in dessen Datenschutzerklärung (www.bkg.bund.de), für AWS in der Datenschutzerklärung von Amazon Web Services (aws.amazon.com/privacy).',
      'Die Höhendaten stammen aus vielen Quellen, die genannt werden möchten (im Wortlaut):',
      [...TERRAIN_SOURCES],
    ],
  },
  {
    id: 'cookie',
    title: 'Ein einziges Cookie',
    blocks: [
      'PostEulen setzt genau ein Cookie: das Sitzungs-Cookie, ohne das die Anmeldung nicht funktioniert. Es ist technisch notwendig, nur für PostEulen lesbar und enthält eine zufällige Zeichenfolge; der Server speichert davon nur einen Prüfwert. Es gibt keine Tracking-Cookies, keine Werbung, keine Analyse-Werkzeuge und keine Inhalte von fremden Servern – mit der einen, freiwilligen Ausnahme der Liveansicht (siehe oben).',
      'Die Sprache, die du vor der Anmeldung wählst, ob du den Hinweis zu Benachrichtigungen ausgeblendet hast, welche Hinweise des Betreibers (Banner) du weggeklickt hast, bis wann du der Liveansicht zugestimmt hast und wie lange du sie heute genutzt hast, merkt sich nur dein Browser in seinem lokalen Speicher, nicht der Server.',
    ],
  },
  {
    id: 'ip',
    title: 'Keine IP-Adressen, keine Protokolle',
    blocks: [
      'Deine IP-Adresse wird nicht gespeichert. Sie liegt nur kurz im Arbeitsspeicher, um Angriffe wie massenhaftes Passwortraten zu bremsen, und verschwindet von selbst. Der Webserver führt kein Zugriffsprotokoll; auch Fehlerprotokolle enthalten keine IP-Adressen, Namen oder Inhalte. Browser-Kennungen (User-Agent) und Fingerabdrücke werden nicht erfasst.',
      'Zugang über das Tor-Netz: PostEulen ist zusätzlich als Onion-Dienst erreichbar. Dabei sieht der Server deine IP-Adresse gar nicht; alle Besucher über Tor erscheinen ihm gleich. Für diesen Zugang hält der Server Verbindungen ins Tor-Netz; es werden dabei keine Daten über dich an Dritte übermittelt.',
    ],
  },
  {
    id: 'backups',
    title: 'Backups',
    blocks: [
      `Der Server sichert die Datenbank täglich verschlüsselt. Sicherungen werden nach ${OPERATIONS.BACKUP_RETENTION_DAYS} Tagen gelöscht, auch die Kopie außerhalb des Servers. Gelöschte Daten verschwinden deshalb spätestens nach ${OPERATIONS.BACKUP_RETENTION_DAYS} Tagen auch aus den Backups.`,
    ],
  },
  {
    id: 'loeschung',
    title: 'Löschung',
    blocks: [
      `Du kannst dein Konto jederzeit in den Einstellungen löschen. Nach ${ACCOUNT.SELF_DELETE_GRACE_HOURS} Stunden (falls du dich nicht wieder anmeldest) und sobald deine letzten Eulen alles zugestellt haben, werden alle Daten deines Kontos gelöscht: Profil, Anmeldedaten, Schlüssel, Tresor, Sitzungen, Push-Abo, Benachrichtigungen, deine Briefkopien, Bots samt Chats, Eulen, Buchungen und Kontakte. Was andere von dir empfangen haben, bleibt bei ihnen.`,
      `Automatische Löschung: Konten ohne Aktivität werden nach einer vom Betreiber festgelegten Frist gelöscht (mindestens ${ACCOUNT.AUTO_DELETE_MIN_DAYS}, üblich ${ACCOUNT.AUTO_DELETE_DEFAULT_DAYS} Tage). ${ACCOUNT.AUTO_DELETE_WARNING_DAYS} Tage vorher bekommst du eine Warnung.`,
      `Briefe und Systemnachrichten werden ${LETTER.RETENTION_MAX_DAYS} Tage nach ihrer Zustellung automatisch und unwiderruflich gelöscht, bei allen Beteiligten. In den Einstellungen kannst du deine eigenen Kopien schon nach 30, 90 oder 180 Tagen löschen lassen. Gelöscht wird einmal pro Woche (montags, 04:00 UTC); ein Brief kann deshalb bis zu sieben Tage länger gespeichert bleiben als seine Frist, nach einem ausgefallenen Lauf bis zum nächsten Montag. Selbst verbrannte Briefe sind sofort gelöscht.`,
      'Chats löschst du selbst; ein Brief verschwindet aus der Datenbank, sobald ihn weder Absender noch Empfänger mehr haben.',
    ],
  },
];

export const IMPRINT_INTRO =
  'PostEulen ist ein technisches Experiment für den Eigengebrauch – gebastelt aus Neugier, Pergament und einer gesunden Portion Eulenliebe. Es ist kein Produkt, kein Dienst mit Erreichbarkeitsversprechen und erst recht kein Unternehmen.';

export const IMPRINT_SECTIONS: readonly HelpSection[] = [
  {
    id: 'kontakt',
    title: 'Kontakt',
    blocks: [
      'Zum Entwickler geht es am schnellsten über Mastodon: @iak@23.social (https://23.social/@iak). Eulen werden dort leider nicht angenommen.',
    ],
  },
  {
    id: 'haftung',
    title: 'Haftung',
    blocks: [
      'Die Nutzung erfolgt auf eigene Gefahr. Wir übernehmen keinerlei Haftung – weder dafür, dass Eulen pünktlich, vollständig oder überhaupt ankommen, noch für verlorene Briefe, verlorenes Gold, verlorene Passwörter, verlegte Eulen oder Daten, die bei einem Ausfall verschwinden. Ein Anspruch auf Verfügbarkeit besteht nicht; der Dienst kann jederzeit ohne Ankündigung eingestellt werden.',
      'Für Inhalte, die Nutzer einander schreiben, sind allein diese selbst verantwortlich – lesen können wir sie ohnehin nicht. Antworten der Bots erzeugt eine KI; sie können falsch sein und sind keine Beratung.',
      'Für Inhalte verlinkter fremder Seiten sind ausschließlich deren Betreiber verantwortlich.',
    ],
  },
];

export interface LegalTexts {
  readonly privacyIntro: string;
  readonly privacy: readonly HelpSection[];
  readonly imprintIntro: string;
  readonly imprint: readonly HelpSection[];
}

/**
 * v1.4.2: on a Tor-only instance (SPEC 16.6) there are no notifications – nothing goes to push
 * services, so the privacy policy leaves out what it says about them. v3.0: nor is there a live
 * view, so its section and mentions go as well.
 */
const PUSH_ITEMS = [
  'Benachrichtigungen: die Adresse deines Push-Abos und noch nicht bestätigte Benachrichtigungen (ohne Inhalte).',
  'Notifications: the address of your push subscription and notifications not yet confirmed (without content).',
];
const PUSH_PHRASES: readonly (readonly [string, string])[] = [
  [
    ', ob du den Hinweis zu Benachrichtigungen ausgeblendet hast, welche Hinweise des Betreibers (Banner) du weggeklickt hast, bis wann du der Liveansicht zugestimmt hast und wie lange du sie heute genutzt hast',
    ' und welche Hinweise des Betreibers (Banner) du weggeklickt hast',
  ],
  [
    ', whether you have hidden the note about notifications, which notices of the operator (banners) you have closed, until when you have allowed the live view and how long you have used it today',
    ' and which notices of the operator (banners) you have closed',
  ],
  // No live view on a Tor-only instance (SPEC 8.14, 16.6).
  [' – mit der einen, freiwilligen Ausnahme der Liveansicht (siehe oben)', ''],
  [' – with the one, voluntary exception of the live view (see above)', ''],
  ['Sitzungen, Push-Abo, ', 'Sitzungen, '],
  ['sessions, push subscription, ', 'sessions, '],
];

function withoutPush(sections: readonly HelpSection[]): readonly HelpSection[] {
  const text = (value: string): string =>
    PUSH_PHRASES.reduce((result, [from, to]) => result.split(from).join(to), value);
  return sections
    .filter((section) => section.id !== 'push' && section.id !== 'liveansicht')
    .map((section) => ({
      ...section,
      blocks: section.blocks.map((block) =>
        typeof block === 'string'
          ? text(block)
          : block.filter((item) => !PUSH_ITEMS.includes(item)).map(text),
      ),
    }));
}

/** Privacy policy and imprint in a language (v0.4; v1.4.2 Tor only). */
export function legalOf(language: 'de' | 'en', torOnly = false): LegalTexts {
  const texts = legalTexts(language);
  return torOnly ? { ...texts, privacy: withoutPush(texts.privacy) } : texts;
}

function legalTexts(language: 'de' | 'en'): LegalTexts {
  return language === 'en'
    ? {
        privacyIntro: PRIVACY_INTRO_EN,
        privacy: PRIVACY_SECTIONS_EN,
        imprintIntro: IMPRINT_INTRO_EN,
        imprint: IMPRINT_SECTIONS_EN,
      }
    : {
        privacyIntro: PRIVACY_INTRO,
        privacy: PRIVACY_SECTIONS,
        imprintIntro: IMPRINT_INTRO,
        imprint: IMPRINT_SECTIONS,
      };
}

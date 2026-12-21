/**
 * v1.5.3: the system messages of the admin info (SPEC 13 item 16, Anhang C) – news from the
 * admin panel for up to three players chosen by the admin. Shown like the longer messages of the
 * system chat (title and paragraphs, „• “ for list items), in the language of the view. Entries
 * of the error log and messages to the admin keep the words they were written in.
 */
import type { LongMessage } from './messages.ts';

export interface AdminInfoTools {
  /** Fills a template; numbers in the notation of the language. */
  readonly fill: (template: string, values: Readonly<Record<string, string | number>>) => string;
  /** Date and time in the local time of the home. */
  readonly dateTime: (ms: number) => string;
  /** An amount of gold in tenths, e.g. „5,0 Gold“. */
  readonly gold: (tenths: number) => string;
  readonly species: (id: string) => string;
}

const DE = {
  grantedTitle: 'Post aus dem Eulenturm',
  granted:
    'Der Admin hat dich in den Kreis der Turmwächter aufgenommen: Ab sofort bringt dir eine Eule aus dem Eulenturm Nachricht, wenn in der Verwaltung dieser Instanz etwas geschieht – jeden neuen Eintrag im Fehlerprotokoll, jede Nachricht der Spieler an den Admin, eine Stunde vor jedem Brief, Geschenk oder Umzug eines Bots, was er vorhat, und jeden Montag einen Wochenbericht mit den wichtigsten Zahlen.',
  grantedUntil: 'Diese Aufgabe hast du bis {until}.',
  grantedCare:
    'Bitte behandle diese Nachrichten vertraulich. Sie kommen ganz still und verschwinden nach 90 Tagen von selbst aus deinem Systemchat.',
  endedTitle: 'Abschied aus dem Eulenturm',
  ended:
    'Deine Wache im Eulenturm ist zu Ende: Ab sofort bringt dir keine Eule mehr Nachrichten aus der Verwaltung dieser Instanz. Die bisherigen Turm-Nachrichten haben wir aus deinem Systemchat geräumt. Danke für deine Aufmerksamkeit!',
  errorTitle: 'Eulenturm: neuer Eintrag im Fehlerprotokoll',
  severity: { error: 'Fehler', warning: 'Warnung', info: 'Info' } as Record<string, string>,
  errorSeverity: 'Schweregrad: {severity}',
  errorComponent: 'Bereich: {component}',
  errorWhat: 'Was passiert ist: {what}',
  errorCause: 'Wahrscheinliche Ursache: {cause}',
  errorAction: 'Was zu tun ist: {action}',
  /** v3.3.0: a voluntary error report – only that it exists, never its data. */
  errorDiagnosis:
    'Dazu liegt ein ausführlicher Fehlerbericht vor. Ihn sieht nur der Administrator im Adminpanel.',
  feedbackTitle: 'Eulenturm: Nachricht an den Admin',
  feedback: 'Jemand hat dem Admin über die Einstellungen geschrieben (ohne Absender):',
  eventTitle: 'Eulenturm: {bot} schickt bald eine Eule los',
  event: 'Um {at} startet ein Event von {bot}. Es enthält:',
  eventLetter: '• einen Brief an alle Spieler',
  eventMove: '• einen Umzug von {bot} an einen neuen Wohnort',
  eventGold: '• ein Geschenk: {gold} für jeden Spieler',
  eventOwl: '• ein Geschenk: eine Eule ({species}) für jeden Spieler',
  eventChick: '• ein Geschenk: ein Küken ({species}) für jeden Spieler',
  eventBiscuits: '• {count} Eulenkekse für den Beutel jedes Spielers',
  eventTreats: '• {count} Leckerlis für den Beutel jedes Spielers',
  eventMealworms: '• {count} Mehlwürmer für den Beutel jedes Spielers',
  weeklyTitle: 'Eulenturm: Wochenbericht',
  weekly: 'Die wichtigsten Zahlen der Instanz von heute:',
  weeklyAccounts: '• Konten: {accounts}, davon in den letzten 30 Tagen aktiv: {active}',
  weeklyLetters:
    '• Briefe zwischen Menschen: {lettersWeek} in den letzten 7 Tagen, {lettersTotal} insgesamt',
  weeklyOwls: '• Eulen im Besitz der Spieler: {owls}',
  weeklyErrors:
    '• Fehlerprotokoll der letzten 7 Tage: {errors} Fehler, {warnings} Warnungen, {infos} Infos; ungelesen: {unread}',
  weeklyFeedback: '• Nachrichten der Spieler an den Admin in den letzten 7 Tagen: {feedback}',
  weeklyLoad:
    '• Server (Durchschnitt 7 Tage): Prozessor {cpu}, Arbeitsspeicher {ram}; Festplatte jetzt {disk}',
  unknown: 'unbekannt',
  weeklyApt: '• Wartende Updates für Debian: {apt}',
  weeklyVersion: '• PostEulen {version} – aktuell',
  weeklyUpdate: '• PostEulen {version} – Version {latest} ist verfügbar',
  osv: {
    ok: '• Bekannte Sicherheitslücken (osv.dev): keine',
    found: '• Bekannte Sicherheitslücken (osv.dev): {count} – Einzelheiten im Adminpanel',
    failed: '• Bekannte Sicherheitslücken (osv.dev): Abgleich fehlgeschlagen – keine Entwarnung',
    off: '• Bekannte Sicherheitslücken (osv.dev): nicht geprüft (abgeschaltet)',
    none: '• Bekannte Sicherheitslücken (osv.dev): noch nicht geprüft',
  } as Record<string, string>,
};

const EN: typeof DE = {
  grantedTitle: 'Post from the owl tower',
  granted:
    'The admin has made you one of the tower wardens: from now on an owl from the owl tower brings you word whenever something happens in the administration of this instance – every new entry of the error log, every message from players to the admin, an hour before each letter, gift or move of a bot what it is up to, and every Monday a weekly report with the most important figures.',
  grantedUntil: 'This task is yours until {until}.',
  grantedCare:
    'Please treat these messages as confidential. They arrive quietly and disappear from your system chat by themselves after 90 days.',
  endedTitle: 'Farewell from the owl tower',
  ended:
    'Your watch in the owl tower is over: from now on no owl brings you news from the administration of this instance. We have cleared the tower messages so far from your system chat. Thank you for keeping watch!',
  errorTitle: 'Owl tower: new entry in the error log',
  severity: { error: 'error', warning: 'warning', info: 'info' },
  errorSeverity: 'Severity: {severity}',
  errorComponent: 'Area: {component}',
  errorWhat: 'What happened: {what}',
  errorCause: 'Likely cause: {cause}',
  errorAction: 'What to do: {action}',
  /** v3.3.0: a voluntary error report – only that it exists, never its data. */
  errorDiagnosis:
    'A detailed error report came with it. Only the administrator sees it, in the admin panel.',
  feedbackTitle: 'Owl tower: message to the admin',
  feedback: 'Someone wrote to the admin from the settings (without sender):',
  eventTitle: 'Owl tower: {bot} will soon send an owl',
  event: 'At {at} an event of {bot} starts. It holds:',
  eventLetter: '• a letter to all players',
  eventMove: '• a move of {bot} to a new home',
  eventGold: '• a gift: {gold} for every player',
  eventOwl: '• a gift: an owl ({species}) for every player',
  eventChick: '• a gift: a chick ({species}) for every player',
  eventBiscuits: '• {count} owl biscuits for the pouch of every player',
  eventTreats: '• {count} treats for the pouch of every player',
  eventMealworms: '• {count} mealworms for the pouch of every player',
  weeklyTitle: 'Owl tower: weekly report',
  weekly: 'The most important figures of the instance as of today:',
  weeklyAccounts: '• Accounts: {accounts}, active in the last 30 days: {active}',
  weeklyLetters:
    '• Letters between people: {lettersWeek} in the last 7 days, {lettersTotal} in total',
  weeklyOwls: '• Owls owned by players: {owls}',
  weeklyErrors:
    '• Error log of the last 7 days: {errors} errors, {warnings} warnings, {infos} infos; unread: {unread}',
  weeklyFeedback: '• Messages from players to the admin in the last 7 days: {feedback}',
  weeklyLoad: '• Server (7-day average): processor {cpu}, memory {ram}; disk now {disk}',
  unknown: 'unknown',
  weeklyApt: '• Updates waiting for Debian: {apt}',
  weeklyVersion: '• PostEulen {version} – up to date',
  weeklyUpdate: '• PostEulen {version} – version {latest} is available',
  osv: {
    ok: '• Known security holes (osv.dev): none',
    found: '• Known security holes (osv.dev): {count} – details in the admin panel',
    failed: '• Known security holes (osv.dev): check failed – not an all-clear',
    off: '• Known security holes (osv.dev): not checked (switched off)',
    none: '• Known security holes (osv.dev): not checked yet',
  },
};

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const number = (value: unknown): number => (typeof value === 'number' ? value : 0);

/** The message of the admin info, or undefined for any other type. */
export function adminInfoText(
  type: string,
  params: Readonly<Record<string, string | number>>,
  language: 'de' | 'en',
  tools: AdminInfoTools,
): LongMessage | undefined {
  const w = language === 'en' ? EN : DE;
  const { fill } = tools;
  switch (type) {
    case 'admin_info_granted':
      return {
        title: w.grantedTitle,
        paragraphs: [
          w.granted,
          ...(typeof params['until'] === 'number'
            ? [fill(w.grantedUntil, { until: tools.dateTime(params['until']) })]
            : []),
          w.grantedCare,
        ],
      };
    case 'admin_info_ended':
      return { title: w.endedTitle, paragraphs: [w.ended] };
    case 'admin_info_error':
      return {
        title: w.errorTitle,
        paragraphs: [
          fill(w.errorSeverity, {
            severity: w.severity[text(params['severity'])] ?? text(params['severity']),
          }),
          fill(w.errorComponent, { component: text(params['component']) }),
          fill(w.errorWhat, { what: text(params['what']) }),
          fill(w.errorCause, { cause: text(params['cause']) }),
          fill(w.errorAction, { action: text(params['action']) }),
          ...(params['diagnosis'] === 1 ? [w.errorDiagnosis] : []),
        ],
      };
    case 'admin_info_feedback':
      return { title: w.feedbackTitle, paragraphs: [w.feedback, text(params['text'])] };
    case 'admin_info_event': {
      const bot = text(params['bot']);
      const items: string[] = [];
      if (params['letter'] === 1) items.push(w.eventLetter);
      if (params['move'] === 1) items.push(fill(w.eventMove, { bot }));
      if (typeof params['gold'] === 'number')
        items.push(fill(w.eventGold, { gold: tools.gold(params['gold']) }));
      // v3.3.0: several species (one of them for every player), possibly as chicks.
      if (typeof params['species'] === 'string')
        items.push(
          fill(params['chick'] === 1 ? w.eventChick : w.eventOwl, {
            species: params['species']
              .split(',')
              .map((id) => tools.species(id))
              .join(' / '),
          }),
        );
      if (typeof params['biscuits'] === 'number')
        items.push(fill(w.eventBiscuits, { count: params['biscuits'] }));
      if (typeof params['treats'] === 'number')
        items.push(fill(w.eventTreats, { count: params['treats'] }));
      if (typeof params['mealworms'] === 'number')
        items.push(fill(w.eventMealworms, { count: params['mealworms'] }));
      return {
        title: fill(w.eventTitle, { bot }),
        paragraphs: [fill(w.event, { bot, at: tools.dateTime(number(params['at'])) }), ...items],
      };
    }
    case 'admin_info_weekly': {
      const percent = (key: string): string => {
        const value = number(params[key]);
        return params[key] === undefined || value < 0 ? w.unknown : `${value} %`;
      };
      const apt = number(params['apt']);
      const osvState = text(params['osv']);
      const osvFound = number(params['osvFound']);
      const osv =
        osvState === 'ok' && osvFound > 0 ? 'found' : osvState in w.osv ? osvState : 'none';
      return {
        title: w.weeklyTitle,
        paragraphs: [
          w.weekly,
          fill(w.weeklyAccounts, {
            accounts: number(params['accounts']),
            active: number(params['active']),
          }),
          fill(w.weeklyLetters, {
            lettersWeek: number(params['lettersWeek']),
            lettersTotal: number(params['lettersTotal']),
          }),
          fill(w.weeklyOwls, { owls: number(params['owls']) }),
          fill(w.weeklyErrors, {
            errors: number(params['errors']),
            warnings: number(params['warnings']),
            infos: number(params['infos']),
            unread: number(params['unread']),
          }),
          fill(w.weeklyFeedback, { feedback: number(params['feedback']) }),
          fill(w.weeklyLoad, { cpu: percent('cpu'), ram: percent('ram'), disk: percent('disk') }),
          fill(w.weeklyApt, { apt: apt < 0 ? w.unknown : apt }),
          text(params['latest']) === ''
            ? fill(w.weeklyVersion, { version: text(params['version']) })
            : fill(w.weeklyUpdate, {
                version: text(params['version']),
                latest: text(params['latest']),
              }),
          fill(w.osv[osv] ?? '', { count: osvFound }),
        ],
      };
    }
    default:
      return undefined;
  }
}

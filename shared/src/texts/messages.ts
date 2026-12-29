/**
 * Longer system messages of PostEulen itself (v0.3): the request for donations every five
 * weeks and the notes after an update. Paragraphs are separate strings; a paragraph starting
 * with "• " is a list item. "{link}" marks where the donation link goes.
 *
 * Rule for every new version (PROMPT.md): add an entry to UPDATE_NOTES – written for people
 * without any technical knowledge, with a wink and a touch of wizardry and owl keeping, but
 * accurate and not over the top. No technical details.
 */

export interface LongMessage {
  readonly title: string;
  readonly paragraphs: readonly string[];
}

/** Three requests, sent in turn (DONATION.TEXTS). */
export const DONATION_TEXTS: readonly LongMessage[] = [
  {
    title: 'Eine kleine Bitte aus der Eulerei',
    paragraphs: [
      'PostEulen kostet dich keinen einzigen Cent. Für uns, die PostEulen bauen, ist es leider nicht ganz so umsonst: Server, Strom und sehr viel Kaffee wollen bezahlt werden – und die Eulen bestehen neuerdings auf frischen Haselnusstalern.',
      'Niemand muss etwas geben, und PostEulen bleibt für alle kostenlos. Versprochen. Wenn du aber magst und es dir leisten kannst, freuen wir uns riesig über eine kleine Spende: {link}',
      'Danke, dass du hier Briefe schreibst!',
    ],
  },
  {
    title: 'Psst … die Eulen haben nachgerechnet',
    paragraphs: [
      'Kostenlos ist PostEulen nur auf deiner Seite des Fensterbretts. Auf unserer Seite stapeln sich die Rechnungen für Server und Futter – und die Schneeeule hat schon angefangen, daran zu knabbern.',
      'Spenden ist völlig freiwillig. Hier gibt es keine Werbung und keine Bezahlschranke, und dabei bleibt es auch. Wer kann und möchte, wirft gern ein paar Münzen in die Eulenkasse: {link}',
      'Herzlichen Dank – auch fürs einfach Dabeisein.',
    ],
  },
  {
    title: 'Ein Brief in eigener Sache',
    paragraphs: [
      'Alle fünf Wochen schicken wir dir diese kleine Nachricht, danach lassen wir dich wieder in Ruhe. Ehrenwort. PostEulen ist kostenlos und soll es bleiben. Dahinter stecken aber Menschen, die abends programmieren, statt Eulen zu streicheln.',
      'Niemand ist verpflichtet, etwas zu geben. Wenn du PostEulen magst und ein paar Euro übrig hast, hilft jede Spende, den Eulenschlag am Laufen zu halten: {link}',
      'Danke! Die Eulen lassen grüßen.',
    ],
  },
];

export interface UpdateNote extends LongMessage {
  /** Release the note belongs to, without pre-release suffix (e.g. "0.3.0"). */
  readonly version: string;
}

export const UPDATE_NOTES: readonly UpdateNote[] = [
  {
    version: '3.3.5',
    title: 'Ein Schloss für übermorgen: Version 3.3.5',
    paragraphs: [
      'Der Schlosser war da und hat an die Zukunft gedacht:',
      '• Briefe bekommen ein zweites, neues Schloss. Es soll auch dann noch halten, wenn eines Tages Quantencomputer an alten Schlössern rütteln. Du musst nichts tun: Sobald du und dein Kontakt die App nach dem Update einmal geöffnet habt, ist jeder neue Brief zwischen euch damit verschlossen. Bis dahin sagt dir ein kleiner Hinweis beim Schreiben, wer noch fehlt.',
      '• Eure Sicherheitsnummern bleiben dieselben, und alle bisherigen Briefe bleiben lesbar.',
      '• Im Eulenbasar darfst du dir jetzt einfach irgendein Küken wünschen. Art und Geschlecht sind dir dann schnuppe, Hauptsache flauschig.',
      '• Hinter den Kulissen hat die Verwaltung des Eulenturms ein eigenes Zimmer mit eigener Tür bekommen. Davon merkst du nichts, außer dass wir noch ruhiger schlafen.',
      'Guten Flug und ein gutes neues Jahr!',
    ],
  },
  {
    version: '3.3.4',
    title: 'Küken auf dem Markt: Version 3.3.4',
    paragraphs: [
      'Im Eulenbasar piept es:',
      '• Auch Küken mit Namen darfst du jetzt tauschen. Bei deinen Angeboten stellst du ein, ob du eine erwachsene Eule oder ein Küken suchst oder ob es dir egal ist. Weil Küken noch nicht fliegen, bringt eine Eule des Postamts sie kostenlos in ihr neues Zuhause.',
      '• Wer regelmäßig mit jemandem Briefe wechselt, darf nun viel leichter Gold und Eulen verschenken und im Basar tauschen. Schau ruhig noch einmal nach, falls es bisher nie geklappt hat.',
      '• Eulen werden nur noch halb so oft krank, gut gepflegte noch viel seltener.',
      '• Außerdem hat uns jemand von außen gründlich in die Federn geschaut. Was dabei auffiel, ist geputzt – das meiste davon merkst du nicht, und genau so soll es sein.',
      'Guten Flug und einen guten Rutsch!',
    ],
  },
  {
    version: '3.3.3',
    title: 'Zwei Nachzügler im Postsack: Version 3.3.3',
    paragraphs: [
      'Ganz unten im Postsack lagen noch zwei Kleinigkeiten:',
      '• In den allerersten Wochen hieß es bei manchem Brief, die Eule habe ihn verloren, obwohl er heil angekommen war. Solche alten Briefe werden jetzt noch einmal geprüft. Deshalb kann einmalig ein Brief aus dem November als ungelesen bei dir auftauchen – er ist nicht neu, nur rehabilitiert.',
      '• War PostEulen während eines Updates geöffnet, merkte sich der Browser unter Umständen eine falsche Datei. Das passiert nicht mehr.',
      'Guten Flug und frohe Weihnachten!',
    ],
  },
  {
    version: '3.3.2',
    title: 'Trockengelegte Briefe: Version 3.3.2',
    paragraphs: [
      'Kurz vor dem Fest haben die Eulen noch einmal hinter die Regale geschaut – und dort ein paar Briefe gefunden, die gar nicht nass waren:',
      '• Wer ein Küken verschenkt und einen Brief dazugelegt hat, bekam manchmal zu hören, die Eule habe ihn verloren. Der Brief war aber nur falsch beschriftet. Diese Briefe lassen sich jetzt wieder lesen, auf beiden Seiten. Konnte dein Gerät einen davon nicht zeigen, wartet er wieder als ungelesen auf dich.',
      '• Der Turmwächter wird nicht mehr geweckt, nur weil jemand beim Abschicken in ein Funkloch geraten ist. Dein Brief bleibt in so einem Fall im Schreibfeld stehen – schick ihn einfach noch einmal los.',
      'Guten Flug und frohe Weihnachten!',
    ],
  },
  {
    version: '3.3.1',
    title: 'Ordnung auf der Stange: Version 3.3.1',
    paragraphs: [
      'Zwischen den Jahren haben die Eulen ihre Stangen neu verteilt – und dir dabei ein Wörtchen mitzureden gegeben:',
      '• In den Einstellungen bestimmst du jetzt, in welcher Reihenfolge deine Eulen sitzen: nach Dienstalter wie gewohnt, nach Eulenkunde vom bescheidenen Waldkauz bis zum Phönix, Damen zuerst, alles auch umgekehrt – oder die schnellsten Schwingen ganz vorn, so wie sie heute gelaunt sind. Die Reihenfolge gilt überall, wo deine Eulen nebeneinander stehen: bei „Meine Eulen“, beim Briefeschreiben, bei Gold und Küken, im Postamt und auf dem Basar.',
      '• Ein paar Karten klebten aneinander wie nasse Federn. Sie haben wieder Luft zum Atmen, und ein Wächter achtet künftig darauf, dass das so bleibt.',
      '• Hinter den Kulissen hat der Eulenturm seine Fensterläden noch etwas fester verriegelt, und er fühlt sich jetzt auch auf kleinen ARM-Rechnern zu Hause.',
      'Guten Flug und einen guten Rutsch!',
    ],
  },
  {
    version: '3.3.0',
    title: 'Frischer Wind im Eulenturm: Version 3.3.0',
    paragraphs: [
      'Pünktlich zu den Wintertagen haben die Eulen ihr Gefieder aufgeschüttelt und ein paar Dinge neu sortiert:',
      '• Küken fliegen nicht mehr allein durch die Gegend. Eine Eule, die Gold tragen kann, nimmt sie behutsam mit – deine eigene oder eine Leiheule vom Postamt. Du siehst vorher, wann das Küken ankommt.',
      '• Jede Strecke dauert jetzt mindestens fünf Minuten. Ist der Weg kürzer, dreht die Eule eine gemütliche Schleife, statt in Windeseile anzukommen.',
      '• Ziehst du um, erfahren deine bestätigten Kontakte es per Systemnachricht – samt der Entfernung zu ihrem eigenen Zuhause.',
      '• Unter „Meine Eulen“ steht jetzt, wie viele eigene Eulen du hast und wie viele es höchstens sein dürfen. Gutscheine können jetzt auch ein Küken bringen, und Bots verschenken bei besonderen Anlässen manchmal eine Eule.',
      '• Die Liveansicht in 3D zeigt auch in sehr breiten Fenstern keine Kanten mehr. Fehlen die Luftbilder, malt PostEulen das Gelände im Stil der Karte, und die Bilder blenden sich sanft ein, sobald sie da sind.',
      '• Kann dein Gerät einen Brief nicht lesen, kannst du dem Betreiber freiwillig einen Fehlerbericht schicken. Vorher versucht PostEulen es noch einmal, und du siehst genau, was gesendet würde – nie der Brief, keine Namen, keine Schlüssel.',
      '• Die Bots können jetzt über OpenAI oder OpenRouter antworten. Welcher Anbieter gerade mitliest, steht wie immer unter Datenschutz.',
      'Guten Flug und frohe Festtage!',
    ],
  },
  {
    version: '3.2.1',
    title: 'Zwei lose Federn: Version 3.2.1',
    paragraphs: [
      'Beim Aufräumen nach der großen Begutachtung haben die Eulen noch zwei lose Federn gefunden und wieder eingesteckt:',
      '• Wer PostEulen zum allerersten Mal öffnet und gleich ein Konto anlegt, behält jetzt alles, was er schon eingetippt hat. Vorher konnte das Formular auf manchen Geräten – vor allem iPhones und iPads – plötzlich wieder leer sein.',
      '• Nach einem Passwortwechsel bleibst du angemeldet. Manchmal hat dich PostEulen genau in diesem Moment versehentlich abgemeldet.',
      'Guten Flug und frohes Schreiben!',
    ],
  },
  {
    version: '3.2.0',
    title: 'Der Eulenturm wurde begutachtet: Version 3.2.0',
    paragraphs: [
      'Diesmal hat ein fremder Gutachter mit Lupe und Laterne jeden Winkel des Eulenturms abgeleuchtet – jede Treppe, jedes Schloss, jeden Riegel. Sein Urteil: sorgfältig gebaut. Ein paar Fensterläden klapperten trotzdem, und die haben wir festgezurrt:',
      '• Dein Gerät merkt sich die Schlüssel deiner Kontakte jetzt selbst. Würde jemand sie heimlich austauschen oder verschwinden lassen – ganz gleich wo –, schlägt es Alarm und hält deine Eule am Boden, bis ihr die Sicherheitsnummer verglichen habt.',
      '• Briefe ohne Siegel nimmt dein Gerät nur noch von den Bots an. Von Menschen kommt nichts Unversiegeltes mehr durch.',
      '• Ehrlich gesagt: Briefe an die Bots sind nicht verschlüsselt, und damit sie antworten können, liest eine KI bei OpenAI sie mit – ohne deinen Namen. Wer das nicht möchte, entfernt die Bots in den Einstellungen. Löschst du dein Konto, verschwinden diese Briefe jetzt restlos mit.',
      '• Im Eulenbasar verrät eine getauschte Eule unterwegs nicht mehr, wie sie bei ihrem alten Halter hieß.',
      '• Wird der Eulenturm gewartet, ruht wirklich alles – kein Bot und keine Benachrichtigung schleicht sich mehr vorbei.',
      'Den ganzen Bericht des Gutachters gibt es übrigens offen zum Nachlesen – auf der Seite des Projekts im Ordner „audits“. Guten Flug und frohes Schreiben!',
    ],
  },
  {
    version: '3.1.1',
    title: 'Ortskundige Eulen: Version 3.1.1',
    paragraphs: [
      'Die Eulen haben sich ein dickes Ortsverzeichnis unter den Flügel geklemmt:',
      '• Wer umzieht, muss sein Dorf nicht mehr mit der Lupe auf der Karte suchen: Tipp in den Einstellungen beim Wohnort einfach den Namen deines Orts in „Ort suchen“, wähle ihn aus der Liste, und der Pin landet mitten im Ort. Rund 60.000 Städte und Dörfer stehen im Verzeichnis – gesucht wird nur auf deinem Gerät.',
      '• In der Liveansicht in 3D fliegt die Kamera jetzt etwas tiefer und schaut flacher über die Schulter deiner Eule. Dazu sind Berge und Täler ein wenig kräftiger gezeichnet – die Alpen sehen jetzt so eindrucksvoll aus, wie sie sich von oben anfühlen.',
      '• Auf der Startseite zeigen fünf Bilder, wie es bei PostEulen aussieht – praktisch, wenn du jemanden zum Briefeschreiben einladen möchtest.',
      'Guten Flug und frohes Schreiben!',
    ],
  },
  {
    version: '3.1.0',
    title: 'Über Berg und Tal: Version 3.1.0',
    paragraphs: [
      'Die Eulen haben ihre Flugkarten um ein paar Höhenlinien erweitert:',
      '• In der Liveansicht kannst du jetzt in 3D mitfliegen: Ein Tipp auf „3D“, und du schaust deiner Eule schräg über die Schulter – über Berge, Täler und Hügel. Vor den Alpen steigt sie rechtzeitig auf und gleitet dahinter wieder hinab. Die Höhendaten kommen von einem weiteren Anbieter, deshalb fragt PostEulen dich vorher eigens. Mit „2D“ geht es jederzeit zurück zur flachen Ansicht.',
      '• Fällt dir mitten im Brief nichts mehr ein? Mit „Als Entwurf speichern“ legst du ihn beiseite. Öffnest du den Chat wieder, liegt er samt Eule und Empfängern auf dem Schreibtisch – verschlüsselt, nur für dich.',
      '• Wird eine deiner Eulen krank, zeigt sie sich dir beim nächsten Besuch einmal mit ihrem Krankenbild, damit du gleich in der Rettungsstation nach ihr sehen kannst.',
      '• Auf großen Bildschirmen stehen die Briefe jetzt gerade, damit die Handschrift deines Gegenübers gestochen scharf bleibt.',
      'Guten Flug und frohes Schreiben!',
    ],
  },
  {
    version: '3.0.1',
    title: 'Federn im Farbtopf: Version 3.0.1',
    paragraphs: [
      'Die Eulen haben nach dem großen Ausflug über die Wolken ein paar Dinge nachjustiert:',
      '• In der Liveansicht trägt deine Eule jetzt ungefähr die Farben ihrer Art – eine Schneeeule leuchtet weiß, ein Bartkauz kommt grau daher – und fliegt ohne Schatten.',
      '• Damit die Augen sich zwischendurch ausruhen, dauert eine Liveansicht höchstens 5 Minuten; danach kannst du sie einfach wieder öffnen. Insgesamt gibt es 60 Minuten Liveansicht am Tag. Wie viel dir heute noch bleibt, steht beim Öffnen oben.',
      '• Eine Eule fliegt jetzt höchstens drei Freunde nacheinander an. So bleibt ihr noch Puste für den Heimweg.',
      '• In der Rettungsstation warten nun immer eine kleinere wilde Eule, die bald wieder auf den Beinen ist, und eine größere, die mehr Geduld braucht. Fliegt eine davon, rückt eine neue derselben Sorte nach.',
      'Guten Flug und frohes Schreiben!',
    ],
  },
  {
    version: '3.0.0',
    title: 'Mit den Eulen über den Wolken: Version 3.0.0',
    paragraphs: [
      'Die Eulen haben sich etwas Großes ausgedacht – und nebenbei ein wenig aufgeräumt:',
      '• Neu ist die Liveansicht: Fliegt eine deiner Eulen bei Tageslicht über Europa, findest du unter ihr in „Meine Eulen“, im Postamt und unter der Karte den Knopf „Liveansicht“. Dann schaust du ihr von oben über die Schulter, während unter ihr echte Satellitenbilder vorbeiziehen – genau so schnell, wie sie wirklich fliegt. Die Bilder kommen direkt vom Bundesamt für Kartographie und Geodäsie; deshalb fragen die Eulen dich vorher um Erlaubnis, und du kannst sie in den Einstellungen jederzeit zurücknehmen. Nachts sieht deine Eule übrigens hervorragend – du leider nicht.',
      '• Das Pergament suchen die Eulen jetzt selbst aus: Wird dein Brief länger als 800 Zeichen, liegt er von selbst auf dem langen Pergament.',
      '• Lange Briefwechsel öffnen sich schneller: Zuerst siehst du die letzten 10 Briefe, und jeder Tipp auf den Keller-Knopf holt die nächsten 30 herauf.',
      '• Beim Abmelden fragen die Eulen nur noch kurz, ob du wirklich gehen möchtest.',
      'Guten Flug und frohes Schreiben!',
    ],
  },
  {
    version: '2.0.2',
    title: 'Kerzen im Eulenturm: Version 2.0.2',
    paragraphs: [
      'Im Eulenturm wird es festlich – und die Eulen haben dafür ein paar Dinge neu geordnet:',
      '• Zu Weihnachten (21. bis 24. Dezember) und zu Ostern (Karfreitag bis Ostersonntag) darfst du so oft Gold und Eulen verschenken und im Eulenbasar tauschen, wie du magst. Die übrigen Bedingungen bleiben, und nach den Feiertagen gilt wieder die Pause von 14 Tagen ab deinem letzten Geschenk. Zu Beginn jeder dieser Zeiten schreiben dir die Eulen.',
      '• Der Kilometerzähler deiner Eule läuft jetzt bei jeder Landung weiter – auch beim Empfänger, nicht erst daheim.',
      '• Muss der Eulenturm einmal ausgebessert werden, kündigen die Eulen das vorher mit einem Hinweis oben an. Während der Arbeiten ruht die Eulenwelt: Keine Eule fliegt, nichts geht verloren, danach geht es genau dort weiter. Diese Tage zählen für dich als aktive Tage.',
      '• Bilder in Briefen kommen ohne versteckte Angaben an: Kameramodell, Ort und Ähnliches werden beim Hochladen entfernt.',
      'Frohe Feiertage und frohes Schreiben!',
    ],
  },
  {
    version: '2.0.1',
    title: 'Laternen über dem Basar: Version 2.0.1',
    paragraphs: [
      'Die Eulen im Eulenturm haben nach dem ersten Markttag noch einmal aufgeräumt und nachgebessert:',
      '• Der Eulenbasar hat jetzt sein eigenes Bild – mit den Jahreszeiten, bei Tag und bei Nacht.',
      '• Küken, die bei dir geschlüpft sind, darfst du jederzeit verschenken – jedes genau einmal. Das zählt nicht als Geschenk: Gold, Eulen und der Eulenbasar bleiben dir trotzdem offen. Ein Küken, das du selbst geschenkt bekommen hast, bleibt bei dir, bis es erwachsen ist.',
      '• Verschenkst du eine Eule oder ein Küken, siehst du jetzt vorher und danach, wann es ungefähr bei deinem Kontakt ankommt.',
      '• Nach einem Kauf fragt dich der Namensdialog nach genau der Eule, die du gerade gekauft hast.',
      '• Auch beim Ändern deines Passworts in den Einstellungen bekommst du jetzt einen Vorschlag für ein starkes Passwort aus vier Wörtern.',
      '• Auf manchen iPads rutschte die untere Leiste beim Scrollen manchmal ein Stück nach oben. Sie bleibt jetzt unten.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '2.0.0',
    title: 'Markttag im Eulenturm: Version 2.0.0',
    paragraphs: [
      'Unten im Eulenturm haben die Eulen bunte Laternen aufgehängt und ihre Stände aufgebaut – der Eulenbasar hat eröffnet:',
      '• Ganz unten unter „Meine Eulen“ führt ein großer Knopf hinein. Dort tauschen Eulenhalter ihre Eulen – eine gegen eine, ganz ohne Gold. Du siehst bei jedem Besuch bis zu vier andere Angebote, zuerst die, zu denen eine deiner Eulen passt. Wer ein Angebot gemacht hat und wo die Eule wohnt, bleibt ein Geheimnis.',
      '• Du kannst selbst bis zu drei Angebote machen: eine deiner Eulen gegen eine gewünschte Art, ein Geschlecht oder beides. Ein Angebot gilt zwei Wochen, ein kleiner Balken zeigt, wie lange noch.',
      '• Ein Tausch zählt für beide wie ein Eulengeschenk. Die neue Eule bekommt bei dir einen neuen Namen und behält ihre Kilometer.',
      '• Im Systemchat wird es ruhiger: Nachrichten über heimgekehrte Leiheulen, den Lohn aus dem Eulenpostamt, wieder gesunde Eulen und Mitbringsel von Bots fallen weg – das zeigen dir die Bilder, die Briefe und deine Eulenübersicht ohnehin. Bringt dir jemand Gold mit einem Brief, steht es im Brief.',
      '• Bilder bleiben jetzt fünf Sekunden zu sehen, nachdem sie geladen sind. Landen mehrere Eulen auf einmal, zeigen sie sich nacheinander. Und wer eine Eule freilässt, sieht sie in die Freiheit davonfliegen.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.5.3',
    title: 'Frischer Wind unter den Flügeln: Version 1.5.3',
    paragraphs: [
      'Die Kartenzeichner im Eulenturm haben ihre Federn gespitzt und ihre Atlanten neu gebunden:',
      '• Die Karte gleitet jetzt viel ruhiger, wenn du hinein- oder herauszoomst oder sie verschiebst – auch auf älteren Handys. Weit herausgezoomt zeichnet sie Küsten und Flüsse etwas gröber, so wie es ein Kartograf mit dem breiten Pinsel tun würde.',
      '• Wer ein neues Konto anlegt, bekommt jetzt gleich einen Vorschlag für ein gut merkbares, starkes Passwort aus vier Wörtern. Er wird nur auf deinem Gerät ausgewürfelt und bei jedem Besuch der Seite neu.',
      '• Fliegt eine gesund gepflegte Eule aus der Rettungsstation zurück in die Freiheit, siehst du sie jetzt so, wie es sich gehört: frei und ohne Brief im Schnabel.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.5.2',
    title: 'Gut sichtbar beigelegt: Version 1.5.2',
    paragraphs: [
      'Die Posteulen haben ihre Satteltaschen neu beschriftet:',
      '• Was eine Eule zusammen mit einem Brief bringt, steht jetzt gut sichtbar auf einem Schildchen oben auf dem Pergament – Gold, eine Eule, ein Küken oder Eulenkekse, Leckerlis und Mehlwürmer von einem Bot. So übersiehst du kein Mitbringsel mehr.',
      '• Hast du in den letzten zwei Wochen schon Gold oder eine Eule verschenkt, sagt dir die Eulenübersicht jetzt genau das – und ab wann du wieder etwas verschenken kannst. Mit zu wenig Fleiß hat das nichts zu tun.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.5.1',
    title: 'Pünktlich wie ein Eulenwecker: Version 1.5.1',
    paragraphs: [
      'Im Eulenturm wurden die Kalender abgestaubt und die Futterbeutel neu sortiert:',
      '• Geplante Zustellung: Schaltest du sie in den Einstellungen bei den Briefen ein, kannst du bei Briefen, Gold und Geschenken an Menschen wählen, wann die Eule ungefähr ankommen soll – bis zu drei Tage später als möglich. Sie fliegt sofort los und hält kurz vor dem Ziel ein langes Nickerchen, damit sie pünktlich ist. Ideal für Geburtstagsgrüße.',
      '• Wer nicht aus Versehen Gold für Futter ausgeben möchte, kann in den Einstellungen kostenpflichtige Fütterungen ausblenden. Was im Beutel liegt, bleibt natürlich anbietbar.',
      '• Manchmal legen Bots jetzt auch Mehlwürmer in ihre Briefe. Sie landen in deinem Beutel, und solange welche darin sind, bekommen deine Küken ihren Mehlwurm umsonst.',
      '• Und auch die Eulen mit dem zweiten Aussehen schmücken sich jetzt zur Weihnachtszeit – am Tag, in der Nacht und beim Nickerchen.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.5.0',
    title: 'Mehlwürmer und Mondschein im Nest: Version 1.5.0',
    paragraphs: [
      'Im Eulenturm ist Kükenzeit – und dafür wurde einiges umgeräumt:',
      '• Küken bekommen jetzt eigene Zuwendung: einmal am Tag einen Mehlwurm (0,1 Gold) und so viele Streicheleinheiten, wie du magst. Wasser, Eulenkekse und Leckerlis sind etwas für die Großen.',
      '• Schlüpfen mehrere Küken derselben Art, sieht jetzt jedes ein bisschen anders aus. Und nachts sitzen die Küken im Dunkeln wie alle anderen Eulen.',
      '• Musst du ein Küken verschenken, sagt dir das ein Hinweis oben in der App, eine große Einblendung einmal am Tag und eine tägliche Erinnerung – damit nicht aus Versehen das Los entscheidet.',
      '• Wenn in dieser Eulenpost ganz besonders viele Briefe geflogen sind, feiern wir das künftig mit dir.',
      '• Die Startseite ist ein kleines bisschen kürzer geworden.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.4.3',
    title: 'Ein zweites Schloss am Eulenturm: Version 1.4.3',
    paragraphs: [
      'Der Hausmeister hat neue Schlösser eingebaut und die Rettungsstation hat wieder mehr Platz:',
      '• Zwei-Faktor-Anmeldung: In den Einstellungen kannst du jetzt ein zweites Schloss einschalten. Dann brauchst du beim Anmelden außer deinem Passwort einen sechsstelligen Code aus einer App wie KeePassXC, Aegis oder FreeOTP. Du bekommst dazu zehn Notfallcodes – bewahre sie gut auf! Wer weder die App noch einen Notfallcode hat, kommt nicht mehr ins Konto, auch du nicht.',
      '• In der Rettungsstation warten jetzt wieder zwei wilde Eulen auf deine Pflege.',
      '• Lässt sich ein Brief nicht abschicken, springt die Seite direkt zur Meldung, die dir sagt, warum.',
      '• Die Bots lesen deine Briefe jetzt mit einer Lupe: Absätze über Drogen, Sexualität oder Gewalt überspringen sie und gehen nicht darauf ein.',
      '• Und der Eulenturm hält sich nachts selbst auf dem neuesten Stand.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.4.2',
    title: 'Zwillingsfedern: Version 1.4.2',
    paragraphs: [
      'In der Menagerie ist eine neue Lieferung Federkleider eingetroffen – und auch sonst hat sich im Eulenturm einiges getan:',
      '• Hast du mehrere Eulen derselben Art, sieht jetzt jede zweite von ihnen ein bisschen anders aus – bei Tag, bei Nacht und auch in der Weihnachtszeit. So erkennst du deine Eulen schon am Gefieder.',
      '• Eulen langweilen sich erst, wenn ihr Mensch schon einmal einen anderen Menschen in seinem Adressbuch hatte. Wer gerade erst angekommen ist und noch niemanden kennt, muss sich also keine Sorgen machen.',
      '• Die Karte lässt sich auf älteren Handys deutlich flüssiger verschieben und zoomen.',
      '• Die Beschreibungen der Bilder sind jetzt kurz und knapp – praktisch, wenn die Bilder bei langsamer Verbindung noch unterwegs sind.',
      '• In der Rettungsstation steht der Knopf „Eintreten“ jetzt direkt unter dem Bild, wie im Postamt und in der Menagerie.',
      '• Und sollte im Eulenturm einmal der Platz knapp werden, sagt dir ein Hinweis oben in der App Bescheid.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.4.1',
    title: 'Aufgeräumte Volieren: Version 1.4.1',
    paragraphs: [
      'Im Eulenturm wurde der Dachboden entrümpelt – alte Kisten mit Federn und Skizzen hat der Hausmeister endlich zum Altpapier gebracht. Für dich ändert sich dabei nur wenig:',
      '• Bei „Meine Eulen“ stehen ganz oben die Eulen, die bereit für Post sind. Darunter folgen die Eulen, die gerade bei dir zu Gast sind, und erst danach alle, die unterwegs oder beschäftigt sind.',
      '• In den Einstellungen hat der Urlaubsmodus wieder etwas Abstand zur Statistik darunter.',
      'Frohes Schreiben!',
    ],
  },
  {
    version: '1.4.0',
    title: 'Ferien für die Eulen: Version 1.4.0',
    paragraphs: [
      'Im Eulenpostamt wurden die Dienstpläne neu geschrieben, und auf einer kleinen Insel in Schottland hat eine Eulenpflegestation eröffnet:',
      '• Urlaubsmodus: Fährst du weg, hast du Ferien oder Prüfungen? Dann schalte in den Einstellungen den Urlaubsmodus ein – bis zu dreimal im Jahr für bis zu sechs Wochen. Deine Eulen erholen sich so lange auf der Insel Inchlonaig im Loch Lomond und sind pünktlich zum Ende wieder zu Hause. Du musst dich in der Zeit nicht anmelden und hast keine Nachteile.',
      '• Eulen wollen Briefe tragen: Bringt eine Eule drei Wochen lang keinen Brief zu einem Menschen, langweilt sie sich und schaut sehnsüchtig aus dem Fenster. Schickst du sie dann nicht bald los, sucht sie sich ein eigenes Abenteuer und fliegt davon. Deine letzte Eule bleibt aber immer bei dir.',
      '• Eine Voliere hat Platz für so viele Eulen, wie es Arten gibt – derzeit 21. Wer schon mehr hat, behält alle. Ab sechs Eulen kannst du einzelne in die Freiheit entlassen.',
      '• Eigene Eulen helfen jetzt im Eulenpostamt aus statt in der Menagerie – jede einmal im Quartal. Leiheulen kommen ausgeruhter: mit mindestens drei Vierteln ihrer Energie.',
      '• Unter den Eulen stehen nur noch Knöpfe, die gerade gehen – die Karten sind kleiner und übersichtlicher. Im Postamt und in der Menagerie steht die Tür gleich unter dem Bild.',
      '• Rasten mehrere Eulen eines Kontakts bei dir, siehst du im Briefwechsel für jede ein Eulensymbol. Und lässt du eine Gast-Eule ohne Brief weiterfliegen, siehst du, wie sie frei davonfliegt.',
      'Erholsame Ferien wünscht das Eulenpostamt!',
    ],
  },
  {
    version: '1.3.2',
    title: 'Ein Blick in den Keller und bis zum Mond: Version 1.3.2',
    paragraphs: [
      'Im Postamt wurde gefegt, sortiert und ein bisschen nach den Sternen gegriffen:',
      '• Ganz rechts in der Leiste oben sitzt jetzt ein Ein-/Aus-Knopf. Damit meldest du dich ab – vorher fragt PostEulen noch einmal nach, damit nichts aus Versehen passiert. Dein Gold steht daneben nur noch als Zahl hinter der Münze.',
      '• Lange Briefwechsel öffnen sich schneller: Bei vielen Briefen siehst du zuerst die letzten 25. Ganz oben liegt dann der Knopf „Ältere Briefe im Keller suchen“, und die Eulen holen den Rest herauf. Das gilt auch für die Systemnachrichten und die Briefe der Bots.',
      '• Wer von der Erde bis zum Mond geflogen ist – 384.400 Kilometer –, trägt statt der Weltkugel einen Mond hinter dem Namen: 🌙 Und wer eine Million Kilometer schafft, bekommt eine Krone: 👑',
      '• Die Eulen im Postamt behalten ihren Namen, auch wenn du die Sprache umstellst. Erst die Eulen des nächsten Tages bekommen Namen in der neuen Sprache.',
      '• Auf der Startseite steht ganz unten, wie viel in dieser Eulenpost los ist: Konten, aktive Spieler, Briefe und Eulen. Am Computer steht der Cursor gleich im Feld für den Nutzernamen.',
      '• Und eine Kleinigkeit: In den Einstellungen hat „Gold und Buchungen“ wieder Abstand zur Statistik darüber.',
      'Grüße vom Mond!',
    ],
  },
  {
    version: '1.3.1',
    title: 'Nachtwache im Nest und ein Beutel voller Kekse: Version 1.3.1',
    paragraphs: [
      'Die Eulen haben die Nacht durchgemacht – und dabei einiges verbessert:',
      '• Brütet eine Eule, während es bei dir dunkel ist, siehst du sie jetzt im nächtlichen Nest. Und wird eine Eule in der Rettungsstation nachts gesund, zeigt das Bild auch den Nachthimmel.',
      '• Manchmal legen Bots dir Eulenkekse oder Leckerlis in den Brief. Sie landen in deinem Beutel, und solange darin etwas liegt, kosten Füttern und Leckerlis nichts – Leckerlis schmecken jeder Eule. Im Postamt, bei „Meine Eulen“ und in der Rettungsstation steht oben, was noch im Beutel ist.',
      '• Wohnen bei dir ein Eulenmann und eine Eulenfrau derselben Art, die oft gemeinsam zu Hause sind, legt die Eulenfrau nach ihrer Rückkehr eher Eier. Auch ein Besuch kann helfen: Rastet sie bei jemandem, bei dem ein passender Eulenmann zu Hause ist, steigen die Chancen ebenfalls.',
      '• In der Rettungsstation wartet jetzt immer eine wilde Eule auf dich – wer gerade noch drei pflegt, bekommt erst wieder eine neue, wenn alle drei versorgt sind. Die kostenlosen Hilfen stehen oben, Futter und Leckerli darunter.',
      '• Die Knöpfe unter den Eulen sitzen jetzt ordentlich in einem Block über die ganze Breite. Was heute schon erledigt ist, wird einfach durchgestrichen.',
      '• Neue Passwörter dürfen deinen Nutzernamen nicht mehr enthalten und keine bekannten Allerwelts-Passwörter wie „123456789012345“ sein. Dein bisheriges Passwort bleibt gültig.',
      '• Und ein paar kleine Dinge: Auf der Hilfeseite fehlt der überflüssige Hilfe-Knopf oben rechts, und in der Rettungsstation hat die Überschrift „Kranke Eulen“ wieder Luft zum Atmen.',
      'Gute Nacht und gute Flüge!',
    ],
  },
  {
    version: '1.3.0',
    title: 'Die Eulenrettungsstation öffnet ihr Tor: Version 1.3.0',
    paragraphs: [
      'Hinter einem knarrenden Holztor am Bach hat eine neue Station eröffnet:',
      '• Die Eulenrettungsstation ersetzt Krankenpflege und Eulenarzt. Wird eine deiner Eulen krank, zieht sie sofort dort ein – bei „Meine Eulen“ siehst du an ihrer Stelle eine leere Stange. In der Station gibst du ihr Medizin, Futter, Leckerli, Wasser und Streicheleinheiten; ein Balken zeigt, wie es ihr schon geht. Ist sie wieder gesund, fliegt sie mit dir nach Hause. Eulen, die gerade gepflegt wurden oder beim Eulenarzt waren, sind schon wieder fit.',
      '• Dort warten auch immer drei wilde Eulen auf Pflege. Manche flattern danach dankbar in die Freiheit – und manche wollen gar nicht mehr weg und bleiben als Posteule bei dir.',
      '• Wer weiter geflogen ist als einmal um die Erde, trägt ab sofort eine kleine Weltkugel hinter dem Namen: 🌍',
      '• Leiheulen und Küken bekommen jetzt Namen, die zu ihnen passen – und im Postamt siehst du schon vor dem Leihen, ob es eine Sie oder ein Er ist.',
      '• In den Einstellungen gibt es eine kleine Statistik über deine Briefe, deine aktiven Tage, die Flugkilometer und die Zuwendung für deine Eulen. Wer gern Bilder aus Buchstaben malt, schaltet dort den ASCII-Modus ein und kann einzelne Briefe in Schreibmaschinenschrift schicken.',
      '• Die Übersicht hat aufgeräumt: „Eulen“ heißt jetzt „Meine Eulen“ und ist neu sortiert, die Hilfe findest du über das Fragezeichen oben rechts, in den Einstellungen und im Briefwechsel mit dem Erklärbären. Große Zahlen haben jetzt Tausenderpunkte.',
      '• Gold und Eulen verschenken können jetzt nur aktive Spieler, und zwar alle zwei Wochen einmal.',
      '• Und hinter den Kulissen: Wer sich auf einem gemeinsamen Gerät abmeldet und ein anderes Konto anmeldet, bekommt nichts mehr vom vorigen Konto untergemischt – keine nassen Briefe und keine falschen Schlüsselwarnungen.',
      'Gute Besserung allen kranken Eulen!',
    ],
  },
  {
    version: '1.2.4',
    title: 'Kilometerzähler und ein Gruß vom Schalter: Version 1.2.4',
    paragraphs: [
      'Im Eulenturm wurde gemessen, gewogen und neu sortiert:',
      '• Lange Pergamente kosten nichts mehr. Ob ein langer Brief mitfliegt, entscheidet nur noch deine Eule – und einige kleinere Arten tragen ab sofort nur noch kurze Pergamente: Elfenkauz, Zypern-Zwergohreule, Kanincheneule, Ostkreischeule, Südliche Weißgesichtseule, Mähnenkauz, Waldohreule und Schleiereule.',
      '• Neue Werte im Eulenbuch: Die Sumpfohreule kostet jetzt 10 Gold. Die Schleiereule fliegt 32,5 km/h und erholt sich etwas langsamer, die Sperbereule erholt sich ebenfalls etwas langsamer, und der Waldkauz ist mit 25 km/h und 430 Energie ein noch bedächtigerer Flieger geworden.',
      '• Jede eigene Eule hat jetzt einen Kilometerzähler: Unter ihrem Namen steht, wie weit sie schon geflogen ist – die Strecken von früher sind mitgezählt.',
      '• Im Eulenpostamt begrüßt dich der Schalter jetzt persönlich und stellt dir jede Leiheule mit ein paar Worten vor.',
      '• Bringt dir eine Eule Post und rastet bei dir, meldet sie sich nur noch einmal. Neu gibt es eine Benachrichtigung, wenn ein neuer Kontakt mit dir verbunden ist, wenn eine deiner Eulen krank wird und bei der kleinen Spendenbitte alle fünf Wochen. Tippst du auf eine Benachrichtigung, landest du gleich an der passenden Stelle, und klappt das Zustellen einmal nicht, versucht PostEulen es später noch einmal.',
      '• „Neue Post!“ ruft die Leiste oben nur noch bei Briefen, nicht mehr bei Systemnachrichten. In den Einstellungen stehen die Benachrichtigungen jetzt ganz oben.',
      '• Vor dem Anmelden richten sich die Bilder nach der Uhr deines Geräts, und die Startseite erzählt jetzt auch, was PostEulen kostet und wie eine Spende hilft.',
      'Gute Flüge!',
    ],
  },
  {
    version: '1.2.3',
    title: 'Ein frisch gefegter Eingang: Version 1.2.3',
    paragraphs: [
      'Diesmal haben die Eulen vor der Tür aufgeräumt – auf der Startseite, die du vor dem Anmelden siehst:',
      '• Unter den Links steht jetzt ein bebilderter Text über PostEulen: wie die Eulen fliegen, was sie mögen, warum PostEulen ein guter erster Messenger für Kinder ist, wie sicher deine Briefe sind und wie PostEulen ohne App-Store aufs Handy kommt. Ideal, um PostEulen Freunden zu zeigen.',
      '• Das Anmeldefeld sitzt jetzt ordentlich in der Mitte seines Kastens, und die Linkleiste ist so breit wie der Rest der Seite.',
      'Gute Flüge!',
    ],
  },
  {
    version: '1.2.2',
    title: 'Trockene Füße im Atlas: Version 1.2.2',
    paragraphs: [
      'Ein kleines Update – die Eulen haben ihre Brillen geputzt und genauer hingeschaut:',
      '• Auf der Karte wachsen keine Bäume mehr im Wasser, und kein Gebirge steht mehr im Meer. Wälder, Berge und Hügel enden jetzt an Küsten, Seen und Stauseen – vom Bottnischen Meerbusen bis zur Hudson Bay. Auch die Namen von Landschaften stehen auf festem Boden.',
      '• Schickt dir ein Bot Gold mit einem Begleitbrief, steht über dem Brief jetzt der richtige Betrag statt „0,0 Gold“.',
      '• In der Eulenübersicht steht zwischen dem Namen einer Leiheule und „(Leiheule)“ wieder ein Leerzeichen.',
      'Gute Flüge!',
    ],
  },
  {
    version: '1.2.1',
    title: 'Neue Türen, neue Fenster: Version 1.2.1',
    paragraphs: [
      'Die Eulen haben aufgeräumt, umgebaut und frisch geputzt:',
      '• Die Menagerie hat jetzt eine Tür wie das Postamt: Erst stehst du davor, dann trittst du ein – zwischen Mauernischen, Ästen und einer Wendeltreppe voller Eulen fegt die Pflegerin gerade den Boden.',
      '• Über deinem Briefwechsel steht jetzt ein Schreibtisch am Fenster. Draußen ziehen die Jahreszeiten vorbei – Schnee, Blüten, Sommergrün, buntes Laub und Novembernebel –, und nachts brennen die Kerzen.',
      '• Unter „Eulen“ stehen oben alle Eulen, die gleich losfliegen können, die munterste zuerst; darunter die, die gerade unterwegs oder beschäftigt sind, die nächste Heimkehrerin zuerst. Leiheulen verraten hinter ihrem Namen, dass sie nur geliehen sind.',
      '• Der Virginiauhu lässt es ruhiger angehen und fliegt jetzt mit 65 km/h. Er und die Waldohreule haben sich außerdem für neue Flugbilder in Pose geworfen.',
      'Gute Flüge!',
    ],
  },
  {
    version: '1.2.0',
    title: 'Ein Atlas für die Eulen: Version 1.2.0',
    paragraphs: [
      'Die Eulen haben in einer alten Truhe einen handgezeichneten Atlas gefunden – und ihn gleich für deine Karte abgepaust:',
      '• Die Karte sieht jetzt aus wie aus einem historischen Atlas: warmes Pergament, feine Küstenlinien, schraffierte Gebirge, kleine Wälder, Flüsse und Seen. Je näher du heranzoomst, desto mehr Landschaften, Flüsse und Meere tragen ihren Namen – von den Ozeanen der Welt bis zur Lüneburger Heide.',
      '• Das Eulenpostamt hat jetzt eine richtige Tür: Erst stehst du davor, dann trittst du ein und siehst das Eulenteam des Tages bei der Arbeit – bei Tag, bei Nacht und im Advent festlich geschmückt.',
      '• Wann ein Brief kam, auf welchem Pergament und mit welcher Eule, steht jetzt unter dem Brief. Auf dem Pergament bleibt nur, was geschrieben wurde.',
      '• Schlecht gelaunte Eulen grummeln nachts jetzt im Dunkeln – und die Zypern-Zwergohreule hat ihr Weihnachtsnickerchen bekommen.',
      'Gute Flüge und viel Freude beim Entdecken!',
    ],
  },
  {
    version: '1.1.0',
    title: 'Der Eulenturm wird weihnachtlich: Version 1.1.0',
    paragraphs: [
      'Draußen wird es früher dunkel, drinnen duftet es nach Bratäpfeln – und im Eulenturm wird geschmückt:',
      '• Briefe, die zwischen dem ersten Advent und dem zweiten Weihnachtsfeiertag geschrieben werden, liegen auf Weihnachtspergament – und behalten es für immer. Welches der vier Briefpapiere eure Briefe bekommen, haben die Eulen für jeden Briefwechsel fest ausgelost.',
      '• Im Advent tragen Postamt, Menagerie, Gruppenbild und deine Eulen Weihnachtsschmuck. Und wenn es bei dir dunkel ist, siehst du die Eulen hellwach bei Nacht – Eulen schlafen nachts ja nicht.',
      '• Landet eine Eule mit Post, siehst du sie sofort beim Öffnen der App – nicht erst im Briefwechsel.',
      '• Im Postamt hat jeden Tag eines von vier Eulenteams Dienst, und du kannst alle seine Eulen leihen. Neu im Turm: die Ostkreischeule und die Zypern-Zwergohreule.',
      '• Deine Eulen zeigen sich jetzt in voller Größe, und unterwegs verraten sie dir ihren nächsten Halt mit Uhrzeit.',
      '• Eulen können jetzt auch 6 oder 12 Stunden rasten. Dein Schreibfeld sieht aus wie dein Brief, und Briefe an dich stehen in einer neuen Handschrift.',
      '• Der Virginiauhu kostet jetzt 68 Gold – und hat Speckmäuse als neue Leibspeise entdeckt.',
      'Eine gemütliche Adventszeit und gute Flüge!',
    ],
  },
  {
    version: '1.0.0',
    title: 'Die große Turmprüfung: Version 1.0.0',
    paragraphs: [
      'Eins-Punkt-Null! Zur Feier hat der Turmwächter jedes Schloss, jedes Siegel und jede Fensterluke im Eulenturm geprüft. Neue Kunststücke gibt es diesmal keine – dafür sitzt alles fester:',
      '• Ob und wann du dir die Ankunft eines Briefs angesehen hast, bleibt jetzt in jedem Fall dein Geheimnis.',
      '• Wer sein Passwort ändert, verriegelt den Turm sofort: Eine Anmeldung, die gerade noch mit dem alten Passwort unterwegs war, kommt nicht mehr hinein.',
      '• Im Tor-Netz kann niemand mehr allen anderen die Tür zuhalten. Dafür löst dein Gerät dort bei jeder Anmeldung von selbst ein kleines Rechenrätsel.',
      '• Auch die Werkzeuge des Turmwächters haben neue Riegel bekommen.',
      'Außerdem haben wir Hilfe und Texte gründlich entstaubt. Für dich ändert sich sonst nichts – deine Eulen fliegen wie gewohnt.',
      'Gute Flüge!',
    ],
  },
  {
    version: '0.10.1',
    title: 'Frisch gefegt im Postamt: Version 0.10.1',
    paragraphs: [
      'Nach dem großen Umbau haben wir noch einmal durchgefegt:',
      '• In der Eulenübersicht stehen deine eigenen Eulen jetzt wieder oben, die Leiheulen darunter.',
      '• Im Postamt siehst du deine geliehenen Eulen gleich oben, das Tagesangebot darunter.',
      '• Beim Briefeschreiben drängeln sich die Leiheulen des Tages nicht mehr dazwischen – sie erscheinen nur, wenn gerade keine deiner Eulen den Brief tragen kann.',
      '• Oben auf jedem Brief steht jetzt, wann er bei dir angekommen ist – bei deinen eigenen, wann du ihn abgeschickt hast.',
      '• Der Virginiauhu hat seine Küken- und Brütenbilder bekommen, und Überschriften und Bilder sind ordentlich in Reih und Glied.',
      'Gute Flüge!',
    ],
  },
  {
    version: '0.10.0',
    title: 'Ein Postamt für den Eulenturm: Version 0.10.0',
    paragraphs: [
      'Im Eulenturm ist umgebaut worden – und zwar gründlich.',
      'Das ist neu:',
      '• Das Eulenpostamt hat eröffnet! Dort leihst du ab sofort deine Leiheulen und kannst die geliehenen gleich vor Ort versorgen und losschicken. Die Menagerie ist jetzt ganz fürs Kaufen da. Beide zeigen oben ein Bild – bei Tag oder bei Nacht, je nachdem, wie es gerade bei dir zu Hause ist.',
      '• Nicht jede Eule trägt alles: Kleine Eulen schaffen nur ein kurzes Pergament, mittlere auch ein langes, und nur die kräftigen tragen außerdem Gold. Bei jeder Eule steht, was sie kann. Leiheulen, die Gold tragen, kosten 0,2 Gold, alle anderen weiter 0,1.',
      '• Gold verschickst du jetzt direkt mit der Eule: Wer Gold tragen kann, hat in der Eulenübersicht den Knopf „Gold verschicken“. Deine Buchungen und das tägliche Gold findest du in den Einstellungen – ganz oben steht dort jetzt „Abmelden“.',
      '• Hungrige Eulen dürfen öfter naschen: Eulenkeks und Lieblingsleckerli gehen jetzt mehrmals am Tag, solange die Eule nicht satt ist. Jeder Happen kostet wie gewohnt.',
      '• Der Virginiauhu zieht für 60 Gold in die Menagerie ein und kommt auch als Leiheule vorbei. Der Phönix ist seltener geworden und kostet jetzt 150 Gold.',
      '• Ist eine Eule ganz unten mit ihrer Motivation, sieht man es ihr an: Sie schaut grummelig drein. Ein bisschen Zuwendung hilft.',
      'Viel Freude im neuen Postamt!',
    ],
  },
  {
    version: '0.9.0',
    title: 'Eulen auf verborgenen Pfaden: Version 0.9.0',
    paragraphs: [
      'Manche Eulen fliegen am liebsten dort, wo niemand ihnen folgen kann. Deshalb ist PostEulen ab sofort auch im Tor-Netz zu Hause – als sogenannter Onion-Dienst, eine Art verborgener Eulenturm mit eigenem Zugang.',
      'Das ist neu:',
      '• Auf der Startseite steht ganz unten der Link „Tor-Netz“. Im Tor Browser öffnet er PostEulen über das Tor-Netz. Öffnest du PostEulen ohnehin im Tor Browser, schlägt er dir die Onion-Adresse von selbst vor.',
      '• Dort ist alles wie gewohnt: dasselbe Konto, dieselben Briefe, dieselben Eulen. Du kannst zwischen beiden Wegen wechseln, wie du magst – angemeldet bist du aber immer nur an einer Stelle zugleich. Meldest du dich auf dem einen Weg an, endet die Sitzung auf dem anderen.',
      '• Damit es im verborgenen Turm nicht zu voll wird, achtet PostEulen dort besonders streng auf Andrang. Wird es einmal eng, hilft kurzes Warten.',
      '• Das kostenlose Pergament heißt jetzt „kurzes Pergament“, das große „langes Pergament“. An Länge und Preis ändert sich nichts.',
      '• Ein paar Eulen haben neue Porträts bekommen: Sie fliegen jetzt noch schöner los und kommen noch schöner heim.',
      'Gute Flüge auf allen Wegen!',
    ],
  },
  {
    version: '0.8.5',
    title: 'Post aus der Leserschaft: Version 0.8.5',
    paragraphs: [
      'Zuerst ein großes Dankeschön! Die meisten Neuerungen dieser Version stammen von euch: aus Nachrichten an den Admin, aus Gesprächen am Küchentisch und aus Beobachtungen, die ihr beim Schreiben, Pflegen und Ausleihen gemacht habt. Ihr habt gemerkt, wo eine Eule umständlich zu finden war, wo ein Hinweis fehlte und wo die Karte zu voll wurde. Jede dieser Anregungen hat den Eulenturm ein Stück wohnlicher gemacht – vielen, vielen Dank dafür.',
      'Das ist neu:',
      '• Jede einsatzbereite Eule hat in der Eulenübersicht den Knopf „Brief schreiben“: Empfänger wählen, und schon sitzt sie im Briefwechsel bereit. Beim Schreiben steht die Eulenwahl jetzt von Anfang an da und bleibt auch beim Tippen stehen. Die Leiheulen des Tages stehen immer mit zur Wahl.',
      '• Rast: Eigene Eulen bleiben zunächst 2 Stunden, Leiheulen 24 Stunden bei jedem Empfänger – wählst du selbst etwas anderes, bleibt es dabei.',
      '• In der Menagerie würfelt jetzt jede und jeder ein eigenes Tagesangebot. Ist eine Leihe vorbei, verschwindet ihr Angebot bis morgen.',
      '• Rastet eine Eule bei dir, zeigt dir eine kleine Eule im Briefwechsel, von wem sie kommt – statt einer Systemnachricht. Bringt sie noch Briefe zu anderen, verrät sie dir das, wenn du ihr eine Antwort mitgibst (aber nicht, zu wem).',
      '• Eine eigene Eule, die gerade woanders rastet, zeigt in der Übersicht ihre leere Stange. Bilder in Briefen von Bots lassen sich mit einem Tipp groß ansehen.',
      '• Küken: Für Namen und Geschenk habt ihr jetzt fünf Tage Zeit, bevor das Los entscheidet.',
      '• In die Freiheit entlassen kann man eine Eule nur noch, solange man mehr als 20 eigene hat.',
      '• Die Flugspuren und das „Zzz“ auf der Karte sind fort – sie machten sie schnell unübersichtlich.',
      '• Alte Briefe räumt PostEulen jetzt einmal in der Woche auf, montags früh. Verbrennen wirkt weiterhin sofort.',
      'Und bitte schreibt weiter! Ganz unten in den Einstellungen findet ihr „Nachricht an den Admin“ – jede Idee, jede Frage und jedes kleine Ärgernis ist dort willkommen. Die nächste Eulenpost wartet schon.',
    ],
  },
  {
    version: '0.8.4',
    title: 'Ein Gast aus Übersee: Version 0.8.4',
    paragraphs: [
      'In den Eulenturm ist eine neue Art eingezogen: der Virginiauhu, ein schneller und ausdauernder Uhu aus Amerika mit kecken Federohren. Kaufen kann man ihn in der Menagerie nicht – vielleicht bringt ihn dir aber eine Brieffigur oder ein Gutschein.',
      'Außerdem zeigt sich jede ankommende Eule beim Öffnen eines Briefwechsels jetzt nur noch einmal. Doppelt hält besser – aber nicht bei Eulen.',
      'Viel Freude!',
    ],
  },
  {
    version: '0.8.3',
    title: 'Glatt gestrichenes Pergament: Version 0.8.3',
    paragraphs: [
      'Ein paar Kleinigkeiten aus der Eulenschreibstube:',
      '• Sehr lange Briefe liegen jetzt gerade auf dem Tisch und rutschen nicht mehr aus dem Bild. Kurze Briefe dürfen weiter ein wenig schief liegen – so sieht ein Schreibtisch eben aus.',
      '• Rastet die Eule einer Brieffigur bei dir, darfst du sie jetzt auch tränken, streicheln und füttern – ganz umsonst, die Brieffiguren laden dich ein.',
      '• Die Brieffiguren erinnern sich besser an euren Briefwechsel und knüpfen in ihren Briefen an das an, was ihr euch zuletzt geschrieben habt.',
      'Viel Freude beim Lesen!',
    ],
  },
  {
    version: '0.8.2',
    title: 'Frisch geputztes Gefieder: Version 0.8.2',
    paragraphs: [
      'Die Eulen haben sich ordentlich geputzt und ein paar Gewohnheiten geändert:',
      '• Dein Briefwechsel ist jetzt so sortiert, wie du ihn erlebt hast: Deine Briefe stehen dort, wo du sie abgeschickt hast, empfangene dort, wo sie bei dir angekommen sind. Und kommen mehrere Briefe auf einmal, zeigt sich beim Öffnen jede Eule nacheinander.',
      '• Ob und wann jemand deinen Brief gelesen hat, verraten die Eulen nicht mehr – zu sehen ist nur noch, dass er zugestellt wurde. Ein bisschen Briefgeheimnis muss sein.',
      '• Rastet eine fremde Eule bei dir, sagt sie dir Bescheid und verrät, wie lange sie bleibt. Willst du sie früher ziehen lassen, schickst du sie unter „Eulen“ einfach weiter – auch ohne Brief.',
      '• In den Einstellungen gibt es einen Regler, mit dem du Links in Briefen anklickbar machen oder abschalten kannst. Und ab und zu hängt der Betreiber einen kleinen Aushang für alle auf – den kannst du mit einem Klick wegfalten.',
      'Viel Freude beim Schreiben!',
    ],
  },
  {
    version: '0.8.1',
    title: 'Ein Federstrich nachgebessert: Version 0.8.1',
    paragraphs: [
      'Beim Umzug in den neuen Eulenturm hatte sich eine Feder verhakt: Wer gerade eine Eule zu einem der verabschiedeten Brieffreunde geschickt hatte, brachte den Turm zum Stolpern. Das ist behoben – solche Eulen drehen einfach um und fliegen nach Hause.',
      'Die neuen Brieffreunde aus Version 0.8 sind damit auch auf deinem Eulenturm angekommen – wenn dein Betreiber schon welche eingeladen hat, flattern ihre Briefe bald herein.',
      'Viel Freude!',
    ],
  },
  {
    version: '0.8.0',
    title: 'Neue Federn im Eulenturm: Version 0.8',
    paragraphs: [
      'Im Eulenturm ist es lebhafter geworden:',
      '• Ab jetzt können neue Brieffiguren auftauchen. Sie schreiben allen Eulenfreunden zu besonderen Zeitpunkten, manchmal mit Bildern, manchmal mit einem kleinen Geschenk. Wer ihnen antwortet, bekommt im nächsten Brief eine ganz persönliche Antwort.',
      '• Diese Figuren wohnen überall auf der Welt – ihre Eulen fliegen also auch mal über Ozeane und warten dann eine Weile bei dir. Solange sie rastet, kannst du ihr eine Antwort mitgeben.',
      '• Zwei langjährige Brieffreunde haben sich in den wohlverdienten Ruhestand verabschiedet; ihre Briefe sind mit ihnen gegangen. Geschenktes Gold bleibt natürlich deins.',
      '• Jedem Bot, auch dem Erklärbär, kannst du einen Brief pro Kalendertag schreiben. Und wer in den Einstellungen alle Bots entfernt, bekommt auch von künftigen keine Post.',
      'Viel Freude mit den neuen Brieffreunden!',
    ],
  },
  {
    version: '0.7.2',
    title: 'Ordnung im Eulenturm: Version 0.7.2',
    paragraphs: [
      'Die Eulenmeister haben ein paar Ecken des Turms aufgeräumt:',
      '• Kehrt eine deiner Eulen heim, landet sie jetzt jedes Mal mit ihrem Bild auf dem Fensterbrett – sofort oder beim nächsten Öffnen der App. Eine Systemnachricht dazu gibt es nicht mehr.',
      '• Die Bots wohnen nicht mehr im Adressbuch. Du findest sie im Briefwechsel; dort lassen sie sich auch einzeln entfernen. In den Einstellungen kannst du alle Bots auf einmal verabschieden.',
      '• Wer alle Briefe eines Bots verbrannt hatte, bekam danach manchmal unsichtbare Post. Das ist behoben.',
      '• Kurze Zeiten unter einer Stunde stehen jetzt in Minuten.',
      'Fröhliches Weiterschreiben!',
    ],
  },
  {
    version: '0.7.1',
    title: 'Feinschliff im Eulenturm: Version 0.7.1',
    paragraphs: [
      'Nach dem großen Anbau haben die Eulenmeister die Späne zusammengefegt und ein paar Dinge geradegerückt:',
      '• Uhrzeiten stehen jetzt überall in der Ortszeit deines Wohnorts – auch die Rast einer Eule bei deinen Freunden.',
      '• Tippst du bei einer rastenden Gast-Eule auf „Antwort mitgeben“, ist sie gleich ausgewählt, und nichts anderes lenkt ab.',
      '• Bevor eine Eule gekauft wird, fragt die Menagerie noch einmal nach – damit kein Goldstück aus Versehen davonflattert.',
      '• Der Knopf unter Plus und Minus auf der Karte bringt dich zurück zur Ansicht vom Öffnen.',
      '• Neu ganz unten in den Einstellungen: eine kurze Nachricht an den Admin, wenn etwas klemmt oder du eine Idee hast. Sie ist nicht verschlüsselt und kommt ohne deinen Namen an.',
      'Weiterhin viel Freude mit deinen Eulen!',
    ],
  },
  {
    version: '0.7.0',
    title: 'Eulen, die zum Plausch bleiben: Version 0.7',
    paragraphs: [
      'Im Eulenturm wurde ordentlich angebaut. Das Wichtigste zuerst: Deine Eulen dürfen jetzt bei deinen Freunden Rast machen.',
      '• Beim Briefeschreiben wählst du, wie lange die Eule bei jedem Empfänger bleibt: gar nicht, 1, 2, 24 oder 48 Stunden. Dort ruht sie sich aus wie zu Hause, lässt sich gern verwöhnen – und nimmt eine Antwort an dich mit. Bekommt sie einen Brief, fliegt sie sofort los. Kommt sie mit Post zurück, sagt sie es dir.',
      '• Die Motivation einer Eule gilt jetzt nur noch für die nächste Strecke. Wer einer rastenden Eule Wasser oder ein Leckerli gibt, schickt sie also flinker weiter.',
      '• Die Karte zeigt jetzt die ganze Welt. Wohnen kann man weiterhin nur im vertrauten Westeuropa – aber wer weiß, wohin es die Eulen eines Tages verschlägt.',
      '• Auf der Übersicht begrüßt dich PostEulen nach der Tageszeit an deinem Wohnort, und der tägliche Goldsegen kommt jetzt schon um 3 Uhr morgens (UTC) – der Goldstand oben rechts zeigt ihn sofort an.',
      '• Gesendete Briefe verraten, welche Eule sie getragen hat. „Chat löschen“ heißt jetzt „Alle Briefe verbrennen“ – mit Kaminfeuer. Und werden alte Briefe wegen der Löschfrist entfernt, erfährst du, wie viele und aus welchen Briefwechseln.',
      '• Brütende Eulen sitzen jetzt sichtbar auf ihren Eiern, heimkehrende Eulen landen zuverlässig mit Bild auf dem Fensterbrett, und beim Kauf siehst du das Geschlecht, bevor du den Namen vergibst.',
      '• Dazu viele Kleinigkeiten: Die Motivation steht in Prozent, Leiheulen wiederholen sich nicht mehr an zwei Tagen hintereinander, Briefwechsel öffnen sich beim ältesten ungelesenen Brief, und in den Einstellungen steht dein aktueller Name.',
      'Viel Freude beim Schreiben – und beim Bewirten fremder Eulen!',
    ],
  },
  {
    version: '0.6.1',
    title: 'Neue Schlösser für den Eulenturm: Version 0.6.1',
    paragraphs: [
      'Diesmal waren die Schlossmeister zu Gast. Sie haben an jeder Tür und jedem Fenster des Turms gerüttelt und überall dort nachgebessert, wo ein Schloss nicht so fest saß, wie es sollte:',
      '• Wer an der Tür Passwörter rät, muss jetzt in jedem Fall die vorgeschriebene Wartezeit einhalten – auch wer es mit vielen Versuchen gleichzeitig probiert.',
      '• Viele Nachbarn, die sich über dieselbe Internetleitung anmelden, werden nicht mehr irrtümlich für Passwort-Rater gehalten.',
      '• Nach dem Abmelden vergisst die App jetzt auch die Schlüsselbindungen deiner Kontakte sofort. Meldet sich danach jemand anderes im selben Fenster an, sieht er nichts davon.',
      '• Beim Öffnen eines Briefwechsels prüft die App erneut, ob die Schlüssel deines Gegenübers noch dieselben sind.',
      '• Links in Briefen, deren Adresse ungewöhnliche Zeichen enthält – etwa ein Buchstabe aus einem fremden Alphabet, der wie ein bekannter aussieht –, zeigt die App jetzt in ihrer technischen Form und mit einem Warnhinweis. So fällt eine verkleidete Adresse sofort auf.',
      'Für deine Briefe ändert sich sonst nichts: Alles bleibt lesbar, und deine Eulen fliegen wie gewohnt.',
    ],
  },
  {
    version: '0.6.0',
    title: 'Großer Hausputz im Eulenturm: Version 0.6',
    paragraphs: [
      'Diesmal gibt es keine neuen Kunststücke. Dafür sind die Eulenmeister mit Staubwedel und Lupe durch jeden Winkel des Turms gezogen und haben einiges geradegerückt:',
      '• Auf sehr schmalen Handys rutschten Goldstand und Fähnchen manchmal aus dem Bild. Jetzt bekommt „Neue Post!“ dort eine eigene Zeile, und alles bleibt, wo es hingehört.',
      '• Lange Überschriften wie „Benachrichtigungen“ brechen sauber um, und die Leiste am unteren Rand passt auch aufs kleinste Display.',
      '• Die Hilfe ist wieder auf dem neuesten Stand. Dort stand zum Beispiel noch, dass müde Eulen stur zehn Stunden schlafen – das tun sie schon seit Version 0.5 nicht mehr.',
      '• Viele kleine Texte sind poliert, auf Deutsch wie auf Englisch. Wohnorte westlich von Greenwich heißen jetzt richtig „° W“.',
      '• Niemand kann sich mehr so nennen wie die Bots in der englischen Ansicht („Explainer Bear“). Verwechslungen ausgeschlossen.',
      'Viel Freude beim Schreiben – in einem frisch geputzten Turm!',
    ],
  },
  {
    version: '0.5.1',
    title: 'Pssst, hier wird geschlafen: Version 0.5.1',
    paragraphs: [
      'Eulen sind Nachtvögel – und das sieht man jetzt auch:',
      '• Macht eine Eule unterwegs eine Schlafpause, zeigt die Eulenübersicht sie schlafend, bei Tag oder unter dem Nachthimmel.',
      '• Ist es bei dir zu Hause hell, döst eine gesunde Eule manchmal auf ihrer Stange. Keine Sorge: Pflegen und losschicken kannst du sie trotzdem, und nach einer Streicheleinheit ist sie erst einmal hellwach.',
      '• Die Sumpfohreule kostet jetzt nur noch 7 Gold, der Bartkauz 12 Gold.',
      'Schlaf gut – und viel Freude beim Schreiben!',
    ],
  },
  {
    version: '0.5.0',
    title: 'Ein Phönix auf der Fensterbank: Version 0.5',
    paragraphs: [
      'In der Eulerei ist einiges passiert – und eines Morgens saß da plötzlich ein Phönix. Das ist neu:',
      '• Motivation: Jede Eule hat jetzt einen zweiten Balken. Er sinkt jede Nacht ein wenig und steigt, wenn du dich kümmerst. Eine motivierte Eule fliegt auf der nächsten Reise schneller und weiter und erholt sich unterwegs flotter; eine lustlose eben etwas langsamer.',
      '• Mehr Pflege: Neben Streicheln und Eulenkeks kannst du deiner Eule einmal am Tag Wasser geben (kostenlos) und ihr Lieblingsleckerli (0,2 Gold) – der Waldkauz schwärmt für Haselnüsse, der Riesenfischuhu für Räucherfisch. Zwei verschiedene Arten von Pflege an einem Tag halten sie gesund.',
      '• Klügere Nickerchen: Unterwegs schläft eine müde Eule nicht mehr stur zehn Stunden, sondern nur so lange, bis die Kraft fürs nächste Ziel reicht. Dabei erholt sie sich wie zu Hause.',
      '• Der Phönix: unglaublich schnell, ausdauernd und mit 100 Gold kein Schnäppchen. Er hilft nicht in der Menagerie aus, legt keine Eier und lässt sich nicht leihen.',
      '• Vier statt drei Leiheulen am Tag – und alle vier darfst du leihen.',
      '• Die Menagerie nennt Tempo und Erholung jetzt in km/h und Prozent pro Stunde, die Beschreibungen der Eulen sind aufgefrischt.',
      '• Kann jemand deinen Brief nicht entschlüsseln, siehst du das jetzt, statt „gelesen“.',
      '• Der Hinweis „Bitte neu laden“ bleibt nach dem Neuladen nicht mehr hängen.',
      'Viel Freude mit deinen motivierten Eulen!',
    ],
  },
  {
    version: '0.4.0',
    title: 'Ein Turm voller Neuigkeiten: Version 0.4',
    paragraphs: [
      'Die Eulenmeister haben einen langen Abend im Turm verbracht, und die Eulen haben eifrig Vokabeln gelernt. Das ist neu:',
      '• PostEulen spricht jetzt auch Englisch. Oben rechts sitzt ein kleines britisches Fähnchen: ein Tipp darauf, und alles erscheint auf Englisch – die Hilfe, die Systemnachrichten und sogar neue Briefe der Bots. Das deutsche Fähnchen bringt dich wieder zurück. In den Einstellungen unter „Sprache“ legst du fest, welche Sprache dein Konto bevorzugt.',
      '• Mehr Gold aus der Schatzkammer: In den ersten 30 Tagen nach der Kontoerstellung gibt es jeden Tag 3 Gold, danach 2 Gold – doppelt so viel wie bisher.',
      '• Leiheulen sind fleißiger geworden: Auch sie fliegen jetzt bis zu fünf Freunde nacheinander an, bevor sie sich verabschieden.',
      '• Öffnest du einen Briefwechsel, landest du gleich beim neuesten Brief – kein langes Blättern mehr durch alte Pergamente.',
      '• Die Karte ist jetzt immer quadratisch und passt ganz ins Fenster. Über den Rand der Welt lugt niemand mehr.',
      '• Am großen Bildschirm ist das Gruppenbild der Eulen auf der Übersicht jetzt genauso hoch wie die Kacheln daneben.',
      '• Unten auf der Startseite gibt es einen Link „Spenden“, für alle, die etwas in die Eulenkasse werfen möchten. Freiwillig, wie immer.',
      'Viel Freude beim Schreiben – in welcher Sprache auch immer!',
    ],
  },
  {
    version: '0.3.2',
    title: 'Frisch gefegte Stangen: Version 0.3.2',
    paragraphs: [
      'Die Eulenmeister haben wieder ein paar Kleinigkeiten verzaubert:',
      '• Leihen ohne Warten: Jeden Tag kannst du alle drei Leiheulen des Tages leihen – auch wenn von gestern noch welche bei dir sitzen. Um Mitternacht kommen neue.',
      '• Viele neue Namen für Leiheulen, von Hermes über Wilhelmina bis Gunhilda.',
      '• Schreibst du mehreren Freunden auf einmal, sortiert PostEulen sie so, dass deine Eule den kürzesten Weg fliegt. Wer es anders möchte, ändert die Reihenfolge einfach selbst.',
      '• Briefe stehen jetzt auf echtem Pergament: Briefe an dich auf hellem, deine eigenen auf dunklerem. Das rote Siegel hat Feierabend.',
      '• Am großen Bildschirm leistet dir auf der Übersicht jetzt die ganze Eulenschar Gesellschaft.',
      'Viel Freude beim Schreiben!',
    ],
  },
  {
    version: '0.3.1',
    title: 'Kleine Umräumaktion im Eulenturm: Version 0.3.1',
    paragraphs: [
      'Die Eulen haben sich beschwert: Ihr Gruppenbild hing so weit unten auf der Startseite, dass es kaum jemand gesehen hat.',
      '• Jetzt hängt es gleich neben der Anmeldung, wo vorher der Waldkauz allein auf seiner Stange saß. Der Waldkauz ist natürlich weiter mit auf dem Bild – er wollte ohnehin nicht allein posieren.',
      'Sonst hat sich nichts geändert. Viel Freude beim Schreiben!',
    ],
  },
  {
    version: '0.3.0',
    title: 'Neues aus dem Eulenturm: Version 0.3',
    paragraphs: [
      'Hört, hört! Über Nacht haben die Eulenmeister den Turm entstaubt, die Stangen geölt und ein paar Zauber neu gesprochen. Das ist neu:',
      '• Längere Briefe: Ein kostenloser Brief fasst jetzt bis zu 800 Zeichen, ein großes Pergament sogar 15.000 – genug für ein ganzes Kapitel Zauberkunde.',
      '• Briefe sehen jetzt aus wie echte Briefbögen, mit ausgefranstem Rand und rotem Siegel. Und hinter allem schimmert eine alte Weltkarte, wie mit verblasster Tinte gemalt.',
      '• Ist eine Eule unterwegs, zeigt dir die Eulenübersicht sie im Flug – im Sonnenschein oder unter Sternen, je nachdem, wo sie gerade ist. Auf der Karte zieht sie eine feine braune Spur hinter sich her, und ein „Zzz“ verrät, wo sie übernachtet hat. Die Karte schaut jetzt alle fünf Minuten nach dem Rechten.',
      '• Kommt eine Eule heim, bekommst du eine Nachricht mit Bild: Sie wartet auf dem Fensterbrett, bei Tageslicht oder bei Kerzenschein. Hast du Benachrichtigungen eingeschaltet, klopft sie auch dort an.',
      '• In der Eulenübersicht stehen Leiheulen und eigene Eulen jetzt getrennt. Hilft eine deiner Eulen in der Menagerie aus, siehst du dort ihre leere Stange.',
      '• In der Menagerie stehen die Leiheulen ganz oben. Die Eulen zum Kaufen sind nach Preis sortiert, und jede erzählt jetzt ein bisschen über sich.',
      '• Eine Eule freilassen geht nur noch, wenn du ihren Namen eintippst und zweimal bestätigst. Kein Abschied mehr aus Versehen.',
      '• Gelesene Briefe gelten sofort als gelesen – ganz ohne Neuladen.',
      '• Den Hinweis auf nicht bestätigte Benachrichtigungen kannst du bis zur nächsten Anmeldung ausblenden.',
      '• Die Hilfe erklärt jetzt ausführlich und in Ruhe, wie du PostEulen auf dein Handy holst – ganz ohne App-Store.',
      'Viel Freude beim Schreiben – und vergiss die Haselnusstaler nicht!',
    ],
  },
];

/** English donation requests (v0.4), in the same order as DONATION_TEXTS. */
export const DONATION_TEXTS_EN: readonly LongMessage[] = [
  {
    title: 'A small request from the owlery',
    paragraphs: [
      'PostEulen does not cost you a single penny. For those of us who build PostEulen it is sadly not quite so free: servers, electricity and a great deal of coffee have to be paid for – and lately the owls insist on fresh hazelnut biscuits.',
      'Nobody has to give anything, and PostEulen stays free for everyone. Promise. But if you would like to and can afford it, we would be delighted about a small donation: {link}',
      'Thank you for writing letters here!',
    ],
  },
  {
    title: 'Psst … the owls have done the sums',
    paragraphs: [
      'PostEulen is only free on your side of the window sill. On our side the bills for servers and owl food are piling up – and the Snowy Owl has already started nibbling at them.',
      'Donating is entirely voluntary. There are no adverts and no paywall here, and it will stay that way. Anyone who can and would like to is welcome to drop a few coins into the owl fund: {link}',
      'Many thanks – also for simply being here.',
    ],
  },
  {
    title: 'A letter on our own behalf',
    paragraphs: [
      'Every five weeks we send you this little message, and then we leave you in peace again. Word of honour. PostEulen is free and is meant to stay that way. But behind it are people who code in the evenings instead of petting owls.',
      'Nobody is obliged to give anything. If you like PostEulen and have a few pounds or euros to spare, every donation helps to keep the owlery running: {link}',
      'Thank you! The owls send their regards.',
    ],
  },
];

/** English update notes (v0.4), same versions as UPDATE_NOTES. */
export const UPDATE_NOTES_EN: readonly UpdateNote[] = [
  {
    version: '3.3.5',
    title: 'A lock for the day after tomorrow: version 3.3.5',
    paragraphs: [
      'The locksmith came by and thought of the future:',
      '• Letters get a second, new lock. It is meant to hold even if quantum computers rattle at old locks one day. There is nothing for you to do: as soon as you and your contact have opened the app once after the update, every new letter between you is locked with it. Until then a small note tells you while writing who is still missing.',
      '• Your safety numbers stay the same, and all letters so far stay readable.',
      '• In the owl bazaar you may now simply wish for any chick. Species and sex do not matter then, as long as it is fluffy.',
      '• Behind the scenes, the office of the owl tower has moved into a room of its own with a door of its own. You will not notice, except that we sleep even better.',
      'Fair winds and a happy new year!',
    ],
  },
  {
    version: '3.3.4',
    title: 'Chicks at the market: version 3.3.4',
    paragraphs: [
      'There is chirping in the owl bazaar:',
      '• You may now swap chicks with a name, too. With your offers you choose whether you want a grown-up owl or a chick, or do not mind. As chicks cannot fly yet, an owl of the post office brings them to their new home free of charge.',
      '• If you exchange letters with someone regularly, it is now much easier to be allowed to give away gold and owls and to swap in the bazaar. Do have another look if it never worked for you so far.',
      '• Owls fall ill only half as often, well-kept ones far more rarely still.',
      '• Besides, someone from outside took a thorough look at our feathers. What they noticed has been preened – most of it you will not feel, and that is exactly how it should be.',
      'Fair winds and a happy new year!',
    ],
  },
  {
    version: '3.3.3',
    title: 'Two stragglers in the mailbag: version 3.3.3',
    paragraphs: [
      'Two little things were still lying at the very bottom of the mailbag:',
      '• In the very first weeks, some letters were said to have been lost by the owl although they had arrived safe and sound. Such old letters are now checked once more. That is why a letter from November may turn up as unread, just this once – it is not new, only cleared of all suspicion.',
      '• If PostEulen was open during an update, the browser could end up keeping a wrong file. That no longer happens.',
      'Fair winds and a merry Christmas!',
    ],
  },
  {
    version: '3.3.2',
    title: 'Letters hung out to dry: version 3.3.2',
    paragraphs: [
      'Just before the holidays, the owls took one more look behind the shelves – and found a few letters there that were not wet at all:',
      '• If you gave away a chick with a letter, you were sometimes told that the owl had lost it. The letter was only labelled wrongly. These letters can now be read again, on both sides. If your device could not show you one of them, it is waiting for you as unread again.',
      '• The tower keeper is no longer woken up just because somebody hit a dead spot while sending. In that case your letter stays in the writing field – simply send it off again.',
      'Fair winds and a merry Christmas!',
    ],
  },
  {
    version: '3.3.1',
    title: 'Order on the perch: version 3.3.1',
    paragraphs: [
      'Between the years, the owls have rearranged their perches – and given you a say in it:',
      '• In the settings you now decide in which order your owls sit: by seniority as usual, by owl lore from the humble tawny owl up to the phoenix, ladies first, all of it the other way round too – or the swiftest wings right at the front, as they feel today. The order applies wherever your owls stand side by side: in “My owls”, when writing letters, for gold and chicks, at the post office and in the bazaar.',
      '• A few cards stuck together like wet feathers. They have room to breathe again, and from now on a watchman makes sure it stays that way.',
      '• Behind the scenes, the owl tower has bolted its shutters a little tighter, and it now feels at home on small ARM computers too.',
      'Fair winds and a happy new year!',
    ],
  },
  {
    version: '3.3.0',
    title: 'A fresh breeze in the owl tower: version 3.3.0',
    paragraphs: [
      'Just in time for the winter days, the owls have fluffed up their feathers and rearranged a few things:',
      '• Chicks no longer fly around on their own. An owl that can carry gold takes them along gently – your own or a loan owl from the post office. You see beforehand when the chick will arrive.',
      '• Every leg of a flight now takes at least five minutes. If the way is shorter, the owl flies a leisurely loop instead of arriving in a flash.',
      '• When you move, your confirmed contacts learn about it by system message – including the distance to their own home.',
      '• Under “My owls” you now see how many owls of your own you have and the most you may keep. Vouchers can now bring a chick too, and on special occasions bots sometimes give away an owl.',
      '• The 3D live view no longer shows any edges, even in very wide windows. When the aerial pictures are missing, PostEulen paints the terrain in the style of the map, and the pictures fade in gently as soon as they arrive.',
      '• If your device cannot read a letter, you can voluntarily send the operator an error report. PostEulen first tries once more, and you see exactly what would be sent – never the letter, no names, no keys.',
      '• The bots can now answer via OpenAI or OpenRouter. Which provider reads along at the moment is, as always, in the privacy notice.',
      'Fair winds and happy holidays!',
    ],
  },
  {
    version: '3.2.1',
    title: 'Two loose feathers: version 3.2.1',
    paragraphs: [
      'While tidying up after the big inspection, the owls found two more loose feathers and tucked them back in:',
      '• If you open PostEulen for the very first time and create an account straight away, everything you have already typed now stays put. Before, the form could suddenly be empty again on some devices – above all iPhones and iPads.',
      '• After changing your password you stay signed in. Sometimes PostEulen signed you out by mistake at exactly that moment.',
      'Fair winds and happy writing!',
    ],
  },
  {
    version: '3.2.0',
    title: 'The owl tower has been inspected: version 3.2.0',
    paragraphs: [
      'This time an outside inspector went through every corner of the owl tower with a magnifying glass and a lantern – every staircase, every lock, every bolt. The verdict: carefully built. A few shutters rattled all the same, and we have tied them down:',
      '• Your device now remembers your contacts’ keys itself. If someone secretly swapped them or made them disappear – wherever that happened – it raises the alarm and keeps your owl on the ground until you have compared the safety number.',
      '• Your device now accepts unsealed letters only from the bots. Nothing unsealed gets through from people any more.',
      '• To be honest: letters to the bots are not encrypted, and so that the bots can reply, an AI at OpenAI reads them too – without your name. If you do not want that, remove the bots in the settings. If you delete your account, these letters now disappear completely along with it.',
      '• In the owl bazaar, a swapped owl no longer gives away on the way what it was called by its former keeper.',
      '• When the owl tower is being maintained, everything really rests – no bot and no notification sneaks past any more.',
      'By the way, the inspector’s full report is open for anyone to read – on the project’s page in the folder “audits”. Fair winds and happy writing!',
    ],
  },
  {
    version: '3.1.1',
    title: 'Owls who know their way: version 3.1.1',
    paragraphs: [
      'The owls have tucked a thick gazetteer under their wing:',
      '• If you move, you no longer need a magnifying glass to find your village on the map: in the settings, simply type the name of your place into “Search for a place”, pick it from the list, and the pin lands right in the middle of it. About 60,000 towns and villages are in the gazetteer – and the search happens only on your device.',
      '• In the live view in 3D the camera now flies a little lower and looks over your owl’s shoulder at a flatter angle. Mountains and valleys are also drawn a bit bolder – the Alps now look as impressive as they feel from up there.',
      '• On the start page five pictures show what PostEulen looks like – handy if you would like to invite someone to write letters.',
      'Fair winds and happy writing!',
    ],
  },
  {
    version: '3.1.0',
    title: 'Over hill and dale: version 3.1.0',
    paragraphs: [
      'The owls have added a few contour lines to their flight maps:',
      '• In the live view you can now fly along in 3D: tap “3D” and you look over your owl’s shoulder at an angle – over mountains, valleys and hills. Before the Alps it climbs in good time and glides down again behind them. The height data comes from another provider, so PostEulen asks you separately first. With “2D” you can go back to the flat view at any time.',
      '• Run out of words halfway through a letter? With “Save as draft” you put it aside. When you open the chat again, it is back on your desk with owl and recipients – encrypted, for your eyes only.',
      '• When one of your owls falls ill, it shows itself to you once with its picture the next time you drop by, so you can look after it in the rescue centre straight away.',
      '• On large screens the letters now stand straight, so that the other person’s handwriting stays crisp.',
      'Fair winds and happy writing!',
    ],
  },
  {
    version: '3.0.1',
    title: 'Feathers in the paint pot: version 3.0.1',
    paragraphs: [
      'After their big outing above the clouds, the owls have fine-tuned a few things:',
      '• In the live view your owl now wears roughly the colours of its species – a Snowy Owl shines white, a Great Grey Owl comes along in grey – and it flies without a shadow.',
      '• So that your eyes can rest now and then, one live view lasts at most 5 minutes; afterwards you can simply open it again. Altogether there are 60 minutes of live view a day. How much you have left today is shown at the top when you open it.',
      '• An owl now flies to at most three friends one after another. That leaves it some breath for the way home.',
      '• In the rescue centre there is now always a smaller wild owl that will soon be back on its feet and a larger one that needs more patience. When one of them flies off, a new one of the same sort takes its place.',
      'Fair winds and happy writing!',
    ],
  },
  {
    version: '3.0.0',
    title: 'Above the clouds with the owls: version 3.0.0',
    paragraphs: [
      'The owls have come up with something big – and tidied up a little along the way:',
      '• New is the live view: when one of your owls is flying over Europe in daylight, you will find the button “Live view” below it in “My owls”, in the post office and below the map. You then look over its shoulder from above while real satellite pictures pass beneath it – exactly as fast as it really flies. The pictures come straight from the German Federal Agency for Cartography and Geodesy; that is why the owls ask for your permission first, and you can take it back in the settings at any time. By the way, your owl sees perfectly at night – you, sadly, do not.',
      '• The owls now pick the parchment themselves: once your letter is longer than 800 characters, it goes on long parchment by itself.',
      '• Long correspondences open faster: you first see the latest 10 letters, and each tap on the cellar button brings up the next 30.',
      '• When you sign out, the owls now just ask briefly whether you really want to go.',
      'Fair winds and happy writing!',
    ],
  },
  {
    version: '2.0.2',
    title: 'Candles in the owl tower: version 2.0.2',
    paragraphs: [
      'The owl tower is getting festive – and the owls have rearranged a few things for it:',
      '• At Christmas (21 to 24 December) and at Easter (Good Friday to Easter Sunday) you may give away gold and owls and swap in the owl bazaar as often as you like. The other conditions stay, and after the holidays the 14-day pause from your last gift applies again. The owls write to you when each of these times begins.',
      '• Your owl’s mileage now goes up at every landing – at the recipient too, not only back home.',
      '• If the owl tower ever needs repairs, the owls announce it beforehand with a notice at the top. While the work goes on, the owl world rests: no owl flies, nothing gets lost, and afterwards everything continues right where it stopped. These days count as active days for you.',
      '• Pictures in letters arrive without hidden details: camera model, location and the like are removed when they are uploaded.',
      'Happy holidays and happy writing!',
    ],
  },
  {
    version: '2.0.1',
    title: 'Lanterns over the bazaar: version 2.0.1',
    paragraphs: [
      'After the first market day the owls in the owl tower have tidied up and made a few improvements:',
      '• The owl bazaar now has its own picture – through the seasons, by day and at night.',
      '• Chicks that hatched with you can be given away at any time – each exactly once. This does not count as a gift: gold, owls and the owl bazaar stay open to you. A chick you were given yourself stays with you until it is grown up.',
      '• When you give away an owl or a chick, you now see before and afterwards roughly when it will reach your contact.',
      '• After a purchase, the naming dialog asks you about exactly the owl you have just bought.',
      '• When you change your password in the settings, you now also get a suggestion for a strong password made of four words.',
      '• On some iPads the bottom bar sometimes slid up a little while scrolling. It now stays at the bottom.',
      'Happy writing!',
    ],
  },
  {
    version: '2.0.0',
    title: 'Market day in the owl tower: version 2.0.0',
    paragraphs: [
      'Down in the owl tower the owls have hung up colourful lanterns and set up their stalls – the owl bazaar is open:',
      '• A large button at the very bottom of “My owls” leads inside. There owl keepers swap their owls – one for one, without any gold. Every visit shows you up to four offers from others, first those one of your owls fits. Who made an offer and where the owl lives stays a secret.',
      '• You can make up to three offers yourself: one of your owls against a wished species, a sex or both. An offer is valid for two weeks; a little bar shows how long it still has.',
      '• A swap counts as an owl gift for both of you. The new owl gets a new name with you and keeps its kilometres.',
      '• The system chat gets quieter: messages about loan owls flying back, the wage from the owl post office, owls that are well again and little presents from bots are gone – the pictures, the letters and your owl overview show all that anyway. If someone sends you gold with a letter, the letter says so.',
      '• Pictures now stay for five seconds after they have loaded. If several owls land at once, they show themselves one after another. And whoever releases an owl now sees it fly off into freedom.',
      'Happy writing!',
    ],
  },
  {
    version: '1.5.3',
    title: 'A fresh breeze under the wings: version 1.5.3',
    paragraphs: [
      'The map makers in the owl tower have sharpened their quills and rebound their atlases:',
      '• The map now glides much more calmly when you zoom in or out or move it – on older phones, too. Zoomed far out, it draws coasts and rivers a little more coarsely, just as a cartographer would with a broad brush.',
      '• Anyone creating a new account now gets a suggestion for a strong, easy-to-remember password made of four words. It is rolled only on your device, and anew every time you visit the page.',
      '• When an owl nursed back to health flies from the rescue centre back into freedom, you now see it as it should be: free, and without a letter in its beak.',
      'Happy writing!',
    ],
  },
  {
    version: '1.5.2',
    title: 'Clearly labelled: version 1.5.2',
    paragraphs: [
      'The post owls have relabelled their saddlebags:',
      '• Whatever an owl brings along with a letter is now shown clearly on a little label at the top of the parchment – gold, an owl, a chick, or owl biscuits, treats and mealworms from a bot. So you will never miss a little present again.',
      '• If you have already given away gold or an owl in the last two weeks, your owl overview now says exactly that – and from when you can give something again. It has nothing to do with not being active enough.',
      'Happy writing!',
    ],
  },
  {
    version: '1.5.1',
    title: 'As punctual as an owl alarm clock: version 1.5.1',
    paragraphs: [
      'The calendars in the owl tower have been dusted and the food pouches sorted anew:',
      '• Planned delivery: switch it on in the settings under letters, and for letters, gold and gifts to people you can choose roughly when the owl should arrive – up to three days later than possible. It sets off at once and takes a long nap shortly before it gets there, so it is on time. Ideal for birthday wishes.',
      '• If you do not want to spend gold on food by accident, you can hide paid feeding in the settings. Whatever is in your pouch can of course still be given.',
      '• Bots now sometimes put mealworms into their letters as well. They go into your pouch, and while there are some in it, your chicks get their mealworm for free.',
      '• And the owls with the second look now dress up for the Christmas season, too – by day, at night and while napping.',
      'Happy writing!',
    ],
  },
  {
    version: '1.5.0',
    title: 'Mealworms and moonlight in the nest: version 1.5.0',
    paragraphs: [
      'It is chick season in the owl tower – and a few things have been rearranged for it:',
      '• Chicks now get attention of their own: a mealworm once a day (0.1 gold) and as many cuddles as you like. Water, owl biscuits and treats are for the grown-ups.',
      '• If several chicks of the same species hatch, each of them now looks a little different. And at night the chicks sit in the dark like all the other owls.',
      '• If you have to give a chick away, a notice at the top of the app, a big picture once a day and a daily reminder tell you – so the lot does not decide by accident.',
      '• Whenever especially many letters have flown in this owl post, we will celebrate it with you.',
      '• The start page has become a tiny bit shorter.',
      'Happy writing!',
    ],
  },
  {
    version: '1.4.3',
    title: 'A second lock on the owl tower: version 1.4.3',
    paragraphs: [
      'The caretaker has fitted new locks, and the rescue centre has more room again:',
      '• Two-factor sign-in: in the settings you can now switch on a second lock. Signing in then needs a six-digit code from an app such as KeePassXC, Aegis or FreeOTP besides your password. You get ten backup codes with it – keep them safe! Anyone who has neither the app nor a backup code can no longer get into the account, not even you.',
      '• Two wild owls are waiting for your care in the rescue centre again.',
      '• If a letter cannot be sent, the page now jumps straight to the message that tells you why.',
      '• The bots now read your letters with a magnifying glass: they skip paragraphs about drugs, sexuality or violence and do not go into them.',
      '• And the owl tower now keeps itself up to date at night.',
      'Happy writing!',
    ],
  },
  {
    version: '1.4.2',
    title: 'Twin feathers: version 1.4.2',
    paragraphs: [
      'A new delivery of plumage has arrived at the Menagerie – and quite a bit else has happened in the owl tower:',
      '• If you have several owls of the same species, every second one of them now looks a little different – by day, by night and at Christmas time too. So you can tell your owls apart by their feathers.',
      '• Owls only get bored once their person has had another person in their address book. If you have only just arrived and do not know anyone yet, there is nothing to worry about.',
      '• On older phones the map now moves and zooms much more smoothly.',
      '• The descriptions of the pictures are now short and to the point – handy while the pictures are still on their way over a slow connection.',
      '• In the rescue centre the “Step inside” button now sits right below the picture, as at the post office and the Menagerie.',
      '• And should space ever run short in the owl tower, a notice at the top of the app will let you know.',
      'Happy writing!',
    ],
  },
  {
    version: '1.4.1',
    title: 'Tidy aviaries: version 1.4.1',
    paragraphs: [
      'The attic of the owl tower has been cleared out – the caretaker has finally taken the old boxes of feathers and sketches to the paper bin. For you, only little changes:',
      '• Under “My owls” the owls that are ready for post now come first. Below them follow the owls visiting you right now, and only then all those that are out or busy.',
      '• In the settings, holiday mode has some space to the statistics below it again.',
      'Happy writing!',
    ],
  },
  {
    version: '1.4.0',
    title: 'Holidays for the owls: version 1.4.0',
    paragraphs: [
      'The owl post office has rewritten its rotas, and an owl care station has opened on a little island in Scotland:',
      '• Holiday mode: going away, off school or facing exams? Switch on holiday mode in the settings – up to three times a year for up to six weeks. Your owls relax on the island of Inchlonaig in Loch Lomond meanwhile and are home again exactly when it ends. You need not sign in during that time, and you lose nothing.',
      '• Owls want to carry letters: if an owl takes no letter to a person for three weeks, it grows bored and gazes longingly out of the window. If you do not send it off soon after, it goes looking for an adventure of its own and flies away. Your last owl, though, always stays with you.',
      '• An aviary has room for as many owls as there are species – currently 21. Anyone who already has more keeps them all. From six owls on you can set single ones free.',
      '• Your own owls now help out at the owl post office instead of the Menagerie – each once a quarter. Loan owls arrive better rested: with at least three quarters of their energy.',
      '• Under the owls there are only buttons that work right now – the cards are smaller and tidier. At the post office and the Menagerie the door is right below the picture.',
      '• If several owls of a contact rest with you, you see an owl symbol for each in your conversations. And if you let a visiting owl fly on without a letter, you see it fly off free.',
      'Restful holidays from the owl post office!',
    ],
  },
  {
    version: '1.3.2',
    title: 'A look in the cellar and up to the Moon: version 1.3.2',
    paragraphs: [
      'The post office has been swept, sorted and has reached a little for the stars:',
      '• At the very right of the bar at the top there is now an on/off button. It signs you out – PostEulen asks once more first, so nothing happens by accident. Your gold next to it now shows just as a number behind the coin.',
      '• Long correspondences open faster: with many letters you first see the latest 25. At the very top there is then the button “Search the cellar for older letters”, and the owls bring up the rest. This also applies to the system messages and the letters of the bots.',
      '• An owl that has flown from the Earth to the Moon – 384,400 kilometres – wears a moon after its name instead of the globe: 🌙 And one that manages a million kilometres gets a crown: 👑',
      '• The owls in the post office keep their names even when you switch the language. Only the owls of the next day get names in the new language.',
      '• At the very bottom of the start page you can see how busy this owl post is: accounts, active players, letters and owls. On a computer, the cursor is already in the user name field.',
      '• And one small thing: in the settings, “Gold and bookings” has some space to the statistics above it again.',
      'Greetings from the Moon!',
    ],
  },
  {
    version: '1.3.1',
    title: 'Night watch in the nest and a pouch full of biscuits: version 1.3.1',
    paragraphs: [
      'The owls stayed up all night – and improved a few things:',
      '• If an owl broods while it is dark where you live, you now see it in its nest at night. And if an owl in the rescue centre gets well at night, the picture shows the night sky too.',
      '• Sometimes bots put owl biscuits or treats into their letters for you. They go into your pouch, and while there is something in it, feeding and treats cost nothing – every owl likes the treats. The post office, “My owls” and the rescue centre show at the top what is still in your pouch.',
      '• If a male and a female owl of the same species live with you and are often at home together, the female is more likely to lay eggs after coming home. A visit can help too: if she rests with someone who has a matching male at home, her chances rise as well.',
      '• The rescue centre now always has one wild owl waiting for you – if you are still caring for three, a new one only comes once all three are looked after. The free kinds of help are at the top, food and treat below.',
      '• The buttons under the owls now sit neatly in a block across the whole width. What has already been done today is simply crossed out.',
      '• New passwords may no longer contain your user name or be well-known everyday passwords like “123456789012345”. Your current password stays valid.',
      '• And a few small things: the help page no longer has the needless help button at the top right, and in the rescue centre the heading “Sick owls” has room to breathe again.',
      'Good night and good flights!',
    ],
  },
  {
    version: '1.3.0',
    title: 'The owl rescue centre opens its gate: version 1.3.0',
    paragraphs: [
      'Behind a creaking wooden gate by the stream, a new place has opened:',
      '• The owl rescue centre takes the place of nursing at home and the owl vet. If one of your owls falls ill, it moves in there at once – under “My owls” you see an empty perch in its place. In the centre you give it medicine, food, a snack, water and a little stroking; a bar shows how well it is already. Once it is well, it flies home with you. Owls that were being nursed or at the vet are already fit again.',
      '• Three wild owls are always waiting there to be looked after, too. Some flutter gratefully back into freedom afterwards – and some do not want to leave and stay with you as a post owl.',
      '• An owl that has flown further than once around the Earth now wears a little globe after its name: 🌍',
      '• Loan owls and chicks now get names that suit them – and in the post office you can see before borrowing whether it is a she or a he.',
      '• The settings show a little statistics page about your letters, your active days, the kilometres flown and the attention your owls get. If you like drawing pictures with letters, switch on ASCII mode there and send single letters in a typewriter font.',
      '• The overview has been tidied: “Owls” is now “My owls” and sorted anew, and the help is behind the question mark at the top right, in the settings and in your letters with the Explainer Bear. Large numbers now have thousands separators.',
      '• Gold and owls can now only be given away by active players, once every two weeks.',
      '• And behind the scenes: if you sign out on a shared device and another account signs in, nothing of the previous account gets mixed in any more – no wet letters and no false key warnings.',
      'Get well soon, all poorly owls!',
    ],
  },
  {
    version: '1.2.4',
    title: 'Mileage counters and a greeting at the counter: version 1.2.4',
    paragraphs: [
      'In the owl tower there has been measuring, weighing and re-sorting:',
      '• Long parchments are free now. Whether a long letter can come along is up to your owl alone – and some of the smaller species now only carry short parchments: Elf Owl, Cyprus Scops Owl, Burrowing Owl, Eastern Screech Owl, Southern White-faced Owl, Maned Owl, Long-eared Owl and Barn Owl.',
      '• New values in the owl book: the Short-eared Owl now costs 10 gold. The Barn Owl flies at 32.5 km/h and recovers a little more slowly, the Northern Hawk Owl recovers a little more slowly too, and the Tawny Owl has become an even more unhurried flyer at 25 km/h with 430 energy.',
      '• Every owl of your own now has a mileage counter: below its name you can see how far it has flown – including the journeys from before.',
      '• At the owl post office the counter now greets you personally and introduces every loan owl with a few words.',
      '• If an owl brings you post and rests with you, it now announces itself only once. New: a notification when a new contact is connected with you, when one of your owls falls ill and with the little request for donations every five weeks. Tapping a notification takes you straight to the right place, and if delivering it fails once, PostEulen tries again later.',
      '• The bar at the top only calls “New post!” for letters now, no longer for system messages. In the settings the notifications are now at the very top.',
      '• Before you sign in, the pictures follow the clock of your device, and the start page now also tells you what PostEulen costs and how a donation helps.',
      'Happy flying!',
    ],
  },
  {
    version: '1.2.3',
    title: 'A freshly swept entrance: version 1.2.3',
    paragraphs: [
      'This time the owls have tidied up in front of the door – on the start page you see before signing in:',
      '• Below the links there is now an illustrated text about PostEulen: how the owls fly, what they like, why PostEulen is a good first messenger for children, how secure your letters are and how PostEulen gets onto your phone without an app store. Ideal for showing PostEulen to your friends.',
      '• The sign-in box now sits neatly in the middle of its frame, and the bar of links is as wide as the rest of the page.',
      'Happy flying!',
    ],
  },
  {
    version: '1.2.2',
    title: 'Dry feet in the atlas: version 1.2.2',
    paragraphs: [
      'A small update – the owls have polished their glasses and taken a closer look:',
      '• On the map, no more trees grow in the water and no mountains stand in the sea. Forests, mountains and hills now end at coasts, lakes and reservoirs – from the Gulf of Bothnia to Hudson Bay. The names of landscapes stand on solid ground, too.',
      '• When a bot sends you gold with a cover letter, the letter now shows the right amount instead of “0.0 gold”.',
      '• In the owl overview there is a space again between the name of a loan owl and “(loan owl)”.',
      'Happy flying!',
    ],
  },
  {
    version: '1.2.1',
    title: 'New doors, new windows: version 1.2.1',
    paragraphs: [
      'The owls have tidied up, rebuilt a little and given everything a good polish:',
      '• The Menagerie now has a door like the post office: first you stand outside, then you step in – among wall niches, branches and a spiral staircase full of owls, the keeper is just sweeping the floor.',
      '• Above your letters there is now a desk by the window. Outside, the seasons go by – snow, blossom, summer green, colourful leaves and November mist – and at night the candles are lit.',
      '• Under “Owls”, all owls that can set off right away are at the top, the liveliest first; below are the ones that are travelling or busy, the next to come home first. Loan owls say after their name that they are only borrowed.',
      '• The Great Horned Owl is taking things easier and now flies at 65 km/h. It and the Long-eared Owl have also struck a pose for new flight pictures.',
      'Happy flying!',
    ],
  },
  {
    version: '1.2.0',
    title: 'An atlas for the owls: version 1.2.0',
    paragraphs: [
      'In an old chest the owls found a hand-drawn atlas – and traced it straight onto your map:',
      '• The map now looks like a page from a historical atlas: warm parchment, fine coastlines, hatched mountains, little forests, rivers and lakes. The closer you zoom in, the more landscapes, rivers and seas carry their names – from the oceans of the world down to the Black Forest.',
      '• The owl post office now has a proper door: first you stand outside, then you step in and see the owl team of the day at work – by day, at night and festively decorated in Advent.',
      '• When a letter came, on which parchment and with which owl now stands below the letter. Only what was written stays on the parchment.',
      '• Grumpy owls now grumble in the dark at night – and the Cyprus Scops Owl has got its Christmas nap.',
      'Happy flying and have fun exploring!',
    ],
  },
  {
    version: '1.1.0',
    title: 'Christmas comes to the owl tower: version 1.1.0',
    paragraphs: [
      'Outside it gets dark earlier, inside it smells of baked apples – and the owl tower is being decorated:',
      '• Letters written between the first Sunday of Advent and Boxing Day lie on Christmas parchment – and keep it for good. Which of the four papers your letters get, the owls have drawn once for every correspondence.',
      '• In Advent the post office, the Menagerie, the group picture and your owls wear Christmas decorations. And when it is dark where you live, you see the owls wide awake at night – owls do not sleep at night, after all.',
      '• When an owl lands with post, you see it as soon as you open the app – not only in your letters.',
      '• At the post office one of four owl teams is on duty every day, and you can borrow all of its owls. New in the tower: the Eastern Screech Owl and the Cyprus Scops Owl.',
      '• Your owls now show themselves in full size, and on the way they tell you their next stop with the time.',
      '• Owls can now also rest for 6 or 12 hours. Your writing field looks like your letter, and letters to you come in a new handwriting.',
      '• The Great Horned Owl now costs 68 gold – and has discovered marshmallow mice as its new favourite treat.',
      'A cosy Advent and happy flying!',
    ],
  },
  {
    version: '1.0.0',
    title: 'The great tower inspection: version 1.0.0',
    paragraphs: [
      'One point zero! To celebrate, the keeper of the tower has checked every lock, every seal and every window hatch in the owl tower. There are no new tricks this time – but everything sits more firmly:',
      '• Whether and when you looked at the arrival of a letter now stays your secret in every case.',
      '• Changing your password bolts the tower at once: a sign-in that was still on its way with the old password no longer gets in.',
      '• In the Tor network nobody can hold the door shut for everybody else any more. In return, your device works out a small sum by itself every time you sign in there.',
      '• The tools of the keeper of the tower have been given new bolts, too.',
      'We have also given the help and the texts a thorough dusting. Nothing else changes for you – your owls fly as usual.',
      'Happy flying!',
    ],
  },
  {
    version: '0.10.1',
    title: 'A good sweep at the post office: version 0.10.1',
    paragraphs: [
      'After the big rebuild we gave everything another sweep:',
      '• In the owl overview your own owls are back at the top, the loan owls below.',
      '• At the post office you see your borrowed owls right at the top, the offer of the day below.',
      '• When writing a letter, the loan owls of the day no longer crowd in – they only appear when none of your owls can carry the letter right now.',
      '• At the top of every letter it now says when it arrived with you – on your own, when you sent it off.',
      '• The Great Horned Owl has got its chick and brooding pictures, and headings and pictures stand neatly in line.',
      'Happy flying!',
    ],
  },
  {
    version: '0.10.0',
    title: 'A post office for the owl tower: version 0.10.0',
    paragraphs: [
      'There has been some building work in the owl tower – and thorough work at that.',
      'What is new:',
      '• The owl post office has opened! From now on you borrow your loan owls there and can look after the borrowed ones and send them off right on the spot. The Menagerie is now all about buying. Both show a picture at the top – by day or at night, depending on what it is like at your home right now.',
      '• Not every owl carries everything: small owls only manage a short parchment, medium ones a long one as well, and only the strong ones also carry gold. Every owl tells you what it can do. Loan owls that carry gold cost 0.2 gold, all others still 0.1.',
      '• You now send gold straight with the owl: owls that can carry gold have the button “Send gold” in the owl overview. Your bookings and the daily gold are in the settings – where “Sign out” now sits at the very top.',
      '• Hungry owls may snack more often: owl biscuit and favourite snack now work several times a day as long as the owl is not full. Every bite costs as usual.',
      '• The Great Horned Owl moves into the Menagerie for 60 gold and also drops by as a loan owl. The phoenix has become rarer and now costs 150 gold.',
      '• If an owl’s motivation is at rock bottom, you can tell: it looks grumpy. A little attention helps.',
      'Enjoy the new post office!',
    ],
  },
  {
    version: '0.9.0',
    title: 'Owls on hidden paths: version 0.9.0',
    paragraphs: [
      'Some owls like to fly where nobody can follow them. That is why PostEulen now also lives in the Tor network – as a so-called onion service, a kind of hidden owl tower with an entrance of its own.',
      'What is new:',
      '• At the very bottom of the start page there is the link “Tor network”. In the Tor Browser it opens PostEulen through the Tor network. If you open PostEulen in the Tor Browser anyway, it suggests the onion address by itself.',
      '• Everything there is as usual: the same account, the same letters, the same owls. You can switch between both ways as you like – but you are only ever signed in in one place at a time. Signing in on one way ends the session on the other.',
      '• To keep the hidden tower from getting too crowded, PostEulen watches the rush there particularly strictly. If it ever gets busy, a short wait helps.',
      '• The free parchment is now called “short parchment”, the large one “long parchment”. Length and price stay the same.',
      '• A few owls have new portraits: they now take off and come home even more beautifully.',
      'Happy flying on every path!',
    ],
  },
  {
    version: '0.8.5',
    title: 'Letters from our readers: version 0.8.5',
    paragraphs: [
      'First of all, a big thank you! Most of what is new in this version comes from you: from messages to the admin, from chats around the kitchen table and from things you noticed while writing, caring and borrowing. You spotted where an owl was awkward to find, where a hint was missing and where the map got too crowded. Every one of these suggestions has made the owl tower a little cosier – thank you so very much.',
      'What is new:',
      '• Every owl that is ready has a “Write a letter” button in the owl overview: pick the recipients and it is already waiting in the conversation. When writing, the owl choice is there from the start and stays while you type. The loan owls of the day are always among the choices.',
      '• Rest: your own owls first stay 2 hours, loan owls 24 hours with each recipient – if you choose something else, it sticks.',
      '• In the Menagerie everyone now rolls an offer of their own each day. Once a loan is over, its offer disappears until tomorrow.',
      '• If an owl is resting with you, a little owl in your conversations shows whose it is – instead of a system message. If it still carries letters for others, it tells you when you hand it a reply (but not for whom).',
      '• One of your own owls resting elsewhere shows its empty perch in the overview. Pictures in letters from bots can be viewed large with a tap.',
      '• Chicks: you now have five days for names and the gift before the lot decides.',
      '• You can only release an owl into the wild while you have more than 20 of your own.',
      '• The flight paths and the “Zzz” on the map are gone – they quickly made it cluttered.',
      '• PostEulen now tidies away old letters once a week, early on Mondays. Burning letters still works at once.',
      'And please keep writing! At the very bottom of the settings you will find “Message to the admin” – every idea, every question and every little annoyance is welcome there. The next owl post is already waiting.',
    ],
  },
  {
    version: '0.8.4',
    title: 'A guest from overseas: version 0.8.4',
    paragraphs: [
      'A new species has moved into the owlery: the Great Horned Owl, a fast and tireless eagle-owl from the Americas with jaunty ear tufts. You cannot buy it in the Menagerie – but perhaps a pen friend or a voucher will bring you one.',
      'Also, every arriving owl now shows itself only once when you open a conversation. Twice is nice – but not with owls.',
      'Enjoy!',
    ],
  },
  {
    version: '0.8.3',
    title: 'Smoothed-out parchment: version 0.8.3',
    paragraphs: [
      'A few little things from the owls’ writing room:',
      '• Very long letters now lie straight on the table and no longer slide out of view. Short letters may still lie a little askew – that is just what a desk looks like.',
      '• When the owl of a pen friend rests with you, you may now give it water, pet it and feed it too – entirely free, the pen friends treat you.',
      '• The pen friends remember your correspondence better and pick up in their letters on what you last wrote to each other.',
      'Enjoy reading!',
    ],
  },
  {
    version: '0.8.2',
    title: 'Freshly preened feathers: version 0.8.2',
    paragraphs: [
      'The owls have had a good preen and changed a few habits:',
      '• Your conversation is now sorted the way you experienced it: your letters stand where you sent them, received ones where they reached you. And when several letters arrive at once, each owl shows itself in turn as you open the chat.',
      '• The owls no longer tell whether or when someone read your letter – all you see is that it was delivered. A little secrecy of correspondence is a must.',
      '• When someone else\'s owl rests with you, it lets you know and tells you how long it will stay. If you would like it to leave sooner, just send it on its way under "Owls" – even without a letter.',
      '• The settings have a switch that makes links in letters clickable or turns that off. And now and then the operator pins a small notice up for everyone – you can fold it away with a click.',
      'Enjoy writing!',
    ],
  },
  {
    version: '0.8.1',
    title: 'A quill stroke touched up: version 0.8.1',
    paragraphs: [
      'While moving into the new owlery, a feather got caught: anyone who had just sent an owl to one of the retired pen friends made the tower stumble. That is fixed – such owls simply turn round and fly home.',
      'With this, the new pen friends of version 0.8 have arrived in your owlery too – if your operator has already invited some, their letters will flutter in soon.',
      'Enjoy!',
    ],
  },
  {
    version: '0.8.0',
    title: 'New feathers in the owlery: version 0.8',
    paragraphs: [
      'The owlery has become livelier:',
      '• From now on new pen friends may turn up. They write to all owl friends at special moments, sometimes with pictures, sometimes with a small gift. If you reply, their next letter has a very personal answer for you.',
      '• These characters live anywhere in the world – so their owls sometimes fly across oceans and then wait with you for a while. While one is resting, you can hand it a reply.',
      '• Two long-standing pen friends have gone into well-earned retirement; their letters have gone with them. Gold they gave you is of course still yours.',
      '• You can write one letter a calendar day to every bot, the Explainer Bear too. And if you remove all bots in the settings, future ones will not write to you either.',
      'Enjoy your new pen friends!',
    ],
  },
  {
    version: '0.7.2',
    title: 'Tidying the owlery: version 0.7.2',
    paragraphs: [
      'The owl masters have tidied up a few corners of the owlery:',
      '• When one of your owls comes home, it now lands on the window sill with its picture every time – at once or the next time you open the app. There is no system message about it any more.',
      '• The bots no longer live in the address book. You find them under Letters, where you can also remove them one by one. In the settings you can say goodbye to all bots at once.',
      '• Anyone who had burnt all letters of a bot sometimes got invisible post afterwards. That is fixed.',
      '• Short times under an hour are now shown in minutes.',
      'Happy writing!',
    ],
  },
  {
    version: '0.7.1',
    title: 'Polishing the owlery: version 0.7.1',
    paragraphs: [
      'After the big extension, the owl masters swept up the shavings and set a few things straight:',
      '• Times are now shown everywhere in the local time where you live – including an owl’s rest with your friends.',
      '• If you tap “Give it a reply” on a visiting owl, it is chosen straight away, and nothing else distracts you.',
      '• Before an owl is bought, the Menagerie asks once more – so that no gold flutters away by mistake.',
      '• The button below plus and minus on the map takes you back to the view it opened with.',
      '• New at the very bottom of the settings: a short message to the admin if something is not working or you have an idea. It is not encrypted and arrives without your name.',
      'Enjoy your owls!',
    ],
  },
  {
    version: '0.7.0',
    title: 'Owls that stay for a chat: version 0.7',
    paragraphs: [
      'There has been some building work at the owlery. The most important news first: your owls may now take a rest with your friends.',
      '• When writing a letter, you choose how long the owl stays with each recipient: not at all, 1, 2, 24 or 48 hours. There it rests as if at home, happily lets itself be pampered – and takes a reply back to you. Once it has a letter, it takes off at once. If it comes home with post, it tells you.',
      '• An owl’s motivation now only counts for the next leg. Whoever gives a resting owl water or a treat sends it on its way more briskly.',
      '• The map now shows the whole world. You can still only live in familiar Western Europe – but who knows where the owls will roam one day.',
      '• On the overview PostEulen greets you according to the time of day where you live, and the daily gold now arrives as early as 3 in the morning (UTC) – the gold in the top right shows it at once.',
      '• Sent letters tell you which owl carried them. “Delete chat” is now called “Burn all letters” – with a crackling fire. And when old letters are removed because of the deletion period, you learn how many and from which conversations.',
      '• Brooding owls can now be seen sitting on their eggs, owls coming home reliably land on the window sill with a picture, and when you buy an owl you see its sex before you name it.',
      '• Plus many small things: motivation is shown in per cent, loan owls no longer repeat on two days in a row, conversations open at the oldest unread letter, and the settings show your current name.',
      'Happy writing – and happy hosting of other people’s owls!',
    ],
  },
  {
    version: '0.6.1',
    title: 'New locks for the owl tower: version 0.6.1',
    paragraphs: [
      'This time the locksmiths came to visit. They rattled every door and window of the tower and tightened every lock that did not sit as firmly as it should:',
      '• Anyone guessing passwords at the door now always has to sit out the prescribed waiting time – even when trying many guesses at once.',
      '• Many neighbours signing in over the same internet connection are no longer mistaken for password guessers.',
      '• After you sign out, the app now forgets the key bindings of your contacts at once. If someone else then signs in in the same window, they see nothing of it.',
      '• When you open a conversation, the app checks again that the keys of the other person are still the same.',
      '• Links in letters whose address contains unusual characters – such as a letter from another alphabet that looks like a familiar one – are now shown in their technical form, with a warning. A disguised address stands out at once.',
      'Nothing else changes for your letters: everything stays readable, and your owls fly as usual.',
    ],
  },
  {
    version: '0.6.0',
    title: 'A big spring clean in the owl tower: version 0.6',
    paragraphs: [
      'No new tricks this time. Instead, the owl masters went through every corner of the tower with a feather duster and a magnifying glass and put quite a few things straight:',
      '• On very narrow phones, your gold and the little flag sometimes slipped off the screen. Now “New post!” gets a line of its own there, and everything stays where it belongs.',
      '• Long headings wrap neatly, and the bar at the bottom fits even the smallest display.',
      '• The help is up to date again. It still said, for example, that tired owls stubbornly sleep for ten hours – they have not done that since version 0.5.',
      '• Lots of small texts have been polished, in English and in German. Homes west of Greenwich are now shown properly with “° W”.',
      '• Nobody can call themselves like the bots any more (“Explainer Bear”). No more mix-ups.',
      'Enjoy writing – in a freshly cleaned tower!',
    ],
  },
  {
    version: '0.5.1',
    title: 'Shh, owls asleep: version 0.5.1',
    paragraphs: [
      'Owls are night birds – and now you can see it:',
      '• When an owl takes a rest on the way, the owl overview shows it asleep, by day or under the night sky.',
      '• When it is light at your home, a healthy owl sometimes dozes on its perch. Do not worry: you can still care for it and send it off, and after a cuddle it is wide awake for a while.',
      '• The Short-eared Owl now costs only 7 gold, the Great Grey Owl 12 gold.',
      'Sleep well – and enjoy writing!',
    ],
  },
  {
    version: '0.5.0',
    title: 'A phoenix on the window sill: version 0.5',
    paragraphs: [
      'Quite a lot has happened in the owlery – and one morning a phoenix was suddenly sitting there. Here is what is new:',
      '• Motivation: every owl now has a second bar. It drops a little every night and rises when you look after your owl. A motivated owl flies faster and further on its next trip and recovers more quickly on the way; a listless one is a bit slower.',
      '• More care: besides petting and the owl biscuit, you can give your owl water once a day (free) and its favourite snack (0.2 gold) – the Tawny Owl adores hazelnuts, Blakiston’s Fish Owl smoked fish. Two different kinds of care on one day keep it healthy.',
      '• Smarter naps: a tired owl on its way no longer sleeps a stubborn ten hours, but only until it has the strength for its next destination. It recovers just as at home.',
      '• The phoenix: incredibly fast, with great stamina – and at 100 gold no bargain. It does not help out in the Menagerie, lays no eggs and cannot be borrowed.',
      '• Four loan owls a day instead of three – and you may borrow all four.',
      '• The Menagerie now gives speed and recovery in km/h and percent per hour, and the owls’ descriptions have been refreshed.',
      '• If somebody cannot decrypt your letter, you now see that instead of “read”.',
      '• The “please reload” note no longer sticks around after reloading.',
      'Enjoy your motivated owls!',
    ],
  },
  {
    version: '0.4.0',
    title: 'A tower full of news: version 0.4',
    paragraphs: [
      'The owl masters have spent a long evening in the tower, and the owls have been busy learning vocabulary. Here is what is new:',
      '• PostEulen now speaks English too. A little British flag sits in the top right corner: one tap and everything appears in English – the help, the system messages and even new letters of the bots. The German flag takes you back. In the settings under “Language” you choose which language your account prefers.',
      '• More gold from the treasury: during the first 30 days after creating your account you get 3 gold every day, and 2 gold after that – twice as much as before.',
      '• Loan owls have become more hard-working: they too now fly to up to five friends one after another before they say goodbye.',
      '• When you open a conversation, you land right at the latest letter – no more leafing through old parchments.',
      '• The map is now always square and fits completely into the window. Nobody peeks over the edge of the world any more.',
      '• On large screens, the group picture of the owls on the overview is now exactly as tall as the tiles next to it.',
      '• At the bottom of the start page there is a “Donate” link for everyone who would like to drop something into the owl fund. Voluntary, as always.',
      'Enjoy writing – in whichever language you like!',
    ],
  },
  {
    version: '0.3.2',
    title: 'Freshly swept perches: version 0.3.2',
    paragraphs: [
      'The owl masters have enchanted a few little things again:',
      '• Borrowing without waiting: every day you can borrow all three loan owls of the day – even if some from yesterday are still sitting with you. New ones arrive at midnight.',
      '• Lots of new names for loan owls, from Hermes to Wilhelmina and Gunhilda.',
      '• If you write to several friends at once, PostEulen sorts them so that your owl flies the shortest way. If you want it differently, simply change the order yourself.',
      '• Letters now sit on real parchment: letters to you on light parchment, your own on darker parchment. The red seal has clocked off.',
      '• On large screens, the whole flock of owls now keeps you company on the overview.',
      'Enjoy writing!',
    ],
  },
  {
    version: '0.3.1',
    title: 'A little tidy-up in the owl tower: version 0.3.1',
    paragraphs: [
      'The owls complained: their group picture hung so far down the start page that hardly anyone saw it.',
      '• Now it hangs right next to the sign-in, where the Tawny Owl used to sit alone on its perch. The Tawny Owl is of course still in the picture – it did not want to pose alone anyway.',
      'Nothing else has changed. Enjoy writing!',
    ],
  },
  {
    version: '0.3.0',
    title: 'News from the owl tower: version 0.3',
    paragraphs: [
      'Hear, hear! Overnight the owl masters have dusted the tower, oiled the perches and spoken a few spells anew. Here is what is new:',
      '• Longer letters: a free letter now holds up to 800 characters, a large parchment even 15,000 – enough for a whole chapter of magical studies.',
      '• Letters now look like real sheets of writing paper, with frayed edges and a red seal. And behind everything shimmers an old world map, as if painted in faded ink.',
      '• When an owl is on its way, the owl overview shows it in flight – in sunshine or under the stars, depending on where it is. On the map it draws a fine brown trail behind it, and a “Zzz” reveals where it spent the night. The map now checks in every five minutes.',
      '• When an owl comes home, you get a message with a picture: it waits on the window sill, in daylight or by candlelight. If you have notifications switched on, it knocks there too.',
      '• In the owl overview, loan owls and your own owls are now shown separately. If one of your owls is helping out in the Menagerie, you see its empty perch there.',
      '• In the Menagerie the loan owls are at the very top. The owls for sale are sorted by price, and each now tells you a little about itself.',
      '• Setting an owl free now only works if you type its name and confirm twice. No more goodbyes by accident.',
      '• Letters you have read count as read straight away – without reloading.',
      '• You can hide the note about unconfirmed notifications until the next sign-in.',
      '• The help now explains in detail and at leisure how to get PostEulen onto your phone – without an app store.',
      'Enjoy writing – and do not forget the hazelnut biscuits!',
    ],
  },
];

function release(version: string): [number, number, number] {
  const [major = 0, minor = 0, patch = 0] = (version.split('-')[0] ?? '')
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0);
  return [major, minor, patch];
}

function compare(a: string, b: string): number {
  const x = release(a);
  const y = release(b);
  for (let i = 0; i < 3; i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Notes of all versions after `previous` up to and including `current`, oldest first. */
export function notesSince(previous: string, current: string): UpdateNote[] {
  return UPDATE_NOTES.filter(
    (note) => compare(note.version, previous) > 0 && compare(note.version, current) <= 0,
  ).sort((a, b) => compare(a.version, b.version));
}

export function updateNote(version: string, language: 'de' | 'en' = 'de'): UpdateNote | undefined {
  const notes = language === 'en' ? UPDATE_NOTES_EN : UPDATE_NOTES;
  return notes.find((note) => compare(note.version, version) === 0);
}

/** One of the three donation requests in a language (v0.4). */
export function donationText(index: number, language: 'de' | 'en' = 'de'): LongMessage | undefined {
  return (language === 'en' ? DONATION_TEXTS_EN : DONATION_TEXTS)[index];
}

/**
 * v1.5.0: the festive message at 1,000, 5,000 … letters between people on the instance (SPEC
 * 11.1). "{count}" is the milestone, "{link}" the donation link and "{feedback}" the link to the
 * message to the admin in the settings.
 */
const MILESTONE_TEXT: LongMessage = {
  title: '🎉 {count} Briefe! Die Eulerei feiert',
  paragraphs: [
    'Tusch und Flügelschlag! In dieser Eulenpost sind jetzt {count} Briefe von Mensch zu Mensch geflogen. Im Eulenturm hängen Girlanden aus Federn, die Schneeeule trägt einen Partyhut, und der Waldkauz übt schon seit Stunden an einer feierlichen Rede.',
    'Wir, die diese Eulenpost betreiben, sagen von Herzen Danke: für jeden einzelnen Brief, für deine Geduld mit langsamen Eulen – und für das Vertrauen, das du uns mit deinen Worten schenkst.',
    'Damit die Eulen noch viele Jahre fliegen können, brauchen wir ein wenig Rückenwind. Wenn du magst und es dir leisten kannst, hilft jede kleine Spende, Server, Strom und Mehlwürmer zu bezahlen: {link}',
    'Und hast du eine Idee, was PostEulen noch schöner machen würde, oder hakt irgendwo etwas? Schreib uns in den Einstellungen eine {feedback}. Wir lesen jede einzelne.',
    'Auf die nächsten Briefe – die Eulen sind startklar!',
  ],
};

const MILESTONE_TEXT_EN: LongMessage = {
  title: '🎉 {count} letters! The owlery is celebrating',
  paragraphs: [
    'Fanfare and flapping wings! {count} letters have now flown from person to person in this owl post. Garlands of feathers hang in the owl tower, the Snowy Owl is wearing a party hat, and the Tawny Owl has been rehearsing a solemn speech for hours.',
    'We who run this owl post thank you with all our hearts: for every single letter, for your patience with slow owls – and for the trust you give us with your words.',
    'So that the owls can keep flying for many years, we need a little tailwind. If you like and can afford it, every small donation helps to pay for servers, electricity and mealworms: {link}',
    'And do you have an idea what would make PostEulen even nicer, or is something not working? Send us a {feedback} in the settings. We read every single one.',
    'Here’s to the next letters – the owls are ready for take-off!',
  ],
};

/** v1.5.0: the milestone message with the number written for the language (1.000 / 1,000). */
export function milestoneText(count: number, language: 'de' | 'en' = 'de'): LongMessage {
  const text = language === 'en' ? MILESTONE_TEXT_EN : MILESTONE_TEXT;
  const number = new Intl.NumberFormat(language === 'en' ? 'en-GB' : 'de-DE').format(count);
  const fill = (value: string): string => value.replaceAll('{count}', number);
  return { title: fill(text.title), paragraphs: text.paragraphs.map(fill) };
}

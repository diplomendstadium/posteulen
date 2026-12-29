# PostEulen.de 🦉

<!-- statistik:start (npm run readme:stats) -->
<p align="center">
  <img src="https://img.shields.io/badge/lines%20of%20code-127%2C922-2e7d32?style=for-the-badge" alt="lines of code: 127,922">
  <img src="https://img.shields.io/badge/repo%20size-2.9%20GB-1565c0?style=for-the-badge" alt="repo size: 2.9 GB">
  <img src="https://img.shields.io/badge/first%20release-6%20Nov%202026-6a1b9a?style=for-the-badge" alt="first release: 6 Nov 2026">
  <img src="https://img.shields.io/badge/releases-55-c62828?style=for-the-badge" alt="releases: 55">
  <img src="https://img.shields.io/badge/avg%20between%20releases-24%20hours-ef6c00?style=for-the-badge" alt="avg between releases: 24 hours">
  <img src="https://img.shields.io/date/1798583792?style=for-the-badge&amp;label=newest%20release%20v3.3.5&amp;color=00838f" alt="newest release v3.3.5: 29 Dec 2026">
</p>
<!-- statistik:end -->

**Letters brought by an owl.** A running instance lives at **[posteulen.de](https://posteulen.de)** – do drop by.

🇩🇪 *Diese README auf Deutsch: [README.md](README.md)*

> The name *PostEulen* is German for “post owls”. The app speaks German and English: tap the little British flag in the top right corner and everything – menus, help, system messages and even the bots’ letters – switches to English.

---

## Part 1: For everyone who likes getting post

<p align="center">
  <img src="docs/readme/gruppenbild.jpg" alt="Seventeen post owls of different species sit side by side on three wooden perches in front of a stone wall" width="520">
</p>

Remember how lovely it was to find a real letter in the letterbox? PostEulen brings that feeling back. Your messages do not dash through the net in milliseconds; they are brought by an owl – and the owl, being an owl, has a mind of its own: depending on distance, time of day and fitness, it is on its way for a few hours. It prefers flying at night (less tiring), it bravely keeps going over the sea, and when it really cannot go on, it takes a nap – just long enough to have the strength for its next destination. You can watch it on the map – which now shows the whole world, even though all owl keepers live in Western Europe.

You buy owls in the Menagerie or borrow them at the owl post office, name them, give them water, pet them and spoil them with owl biscuits or their favourite snack – hungry owls even several times a day until they are full. Twenty owl species live in the Menagerie, from the tiny Elf Owl via the rust-red Eastern Screech Owl and the Cyprus Scops Owl to the mighty Great Horned Owl – and a phoenix that one morning was simply sitting on the window sill. Each of them tells you a little about its character there. Not every owl carries everything: small owls only manage a short parchment, medium ones a long one as well, and only the strong ones also carry gold. Cared-for owls are motivated and then fly their next leg faster and further – neglected ones look grumpy; well looked-after owls also fall ill less often, and with a bit of luck one of them lays eggs one day – all the more if a male of her species lives at home with her or she rests next to one at a pen friend’s. If she broods while it is dark where you live, she keeps watch in the nest at night. You feed the chicks up with cuddles and mealworms and, if you like, give them to friends. While an owl is on its way, the overview shows it flying – in sunshine or under the stars – and the map shows it as a little dot over land and sea. While it rests with a recipient, the overview shows its empty perch. When it takes a nap on the way, you see it asleep, and when it comes home, it sits on the window sill waiting for you – in daylight or by candlelight, the next time you open the app. By day it likes to doze there too – and when it is dark where you live, you see it wide awake at night; owls are night birds, after all. The pictures of your owls take centre stage, and on the way each one tells you its next stop with the time.

**Christmas in the owl tower:** from the first Sunday of Advent to Boxing Day the post office, the Menagerie and the owls wear Christmas decorations, and letters from that time lie on Christmas parchment for good – one of four papers, drawn once for each correspondence and the same on both sides.

You get gold every day (3 gold pieces during your first 30 days, 2 after that), and pen friends join in, too: a patient **Explainer Bear** who explains everything, and more characters brought to life by the operator of your instance. They live somewhere in the world, write to everyone at special moments, sometimes add pictures or a small gift – a few owl biscuits or treats for your pouch, say – and take up your reply personally in their next letter. Their owls sometimes fly across the sea for this and then wait with you for a while, so you can look after them (free of charge) and hand them a reply.

### Game? Messenger? Both – and seriously secure.

PostEulen deliberately sits on the border between game and messenger. The owls are the game. **The encryption is not.** Beneath the parchment surface, hard, serious, up-to-date cryptography is at work:

- Letters between people are encrypted **on your device** (XChaCha20-Poly1305) and signed (Ed25519). Only sender and recipient get the key, wrapped according to the HPKE standard (RFC 9180).
- Your **password never leaves your device.** Signing in uses OPAQUE (RFC 9807) – the server can neither see your password nor guess it from a stolen database. When you choose it, the app already makes sure it does not contain your user name and is not a well-known everyday password.
- **New letters are locked quantum-safely** as soon as both of you have opened the app once since the update to 3.3.5. The key of every letter then sits behind two locks at once (X-Wing: X25519 and ML-KEM-768); both would have to fall. Until then the app tells you while writing who is still missing. **To be honest about it:** this covers the contents of new letters. Older letters, the signatures (Ed25519), signing in (OPAQUE) and the backups of the server (age) use classical procedures that sufficiently large quantum computers might endanger one day. And X-Wing is not a finished internet standard yet but a draft. Which building block withstands what is listed in [SPEC 5.12](SPEC.md) (German).
- A **safety number** shows you that nobody is sitting in between. Your device also compares your contacts’ keys before every letter and when you open a conversation, and raises the alarm if something is wrong – even against its own server: it remembers the keys itself and accepts unencrypted letters only from bots.
- **Disguised links stand out:** if an address only looks like a familiar one – say, with a Cyrillic “а” instead of an “a” – PostEulen shows it in its technical form, with a warning.
- **Only one valid session:** your account is only ever signed in on one device. If someone signs in with your password, you are thrown out – if you keep getting signed out although you do not sign in anywhere else, someone is probably using your password. Change it at once.
- **A second lock, if you like:** with **two-factor sign-in** (TOTP, RFC 6238), signing in needs a six-digit code from an app such as KeePassXC, Aegis or FreeOTP besides the password. You get ten backup codes with it, shown once. Anyone who has neither the app nor a backup code can no longer get into the account – nobody can reset that.
- **No read receipts:** the other person only sees that their letter was delivered – whether and when you read it stays your secret.
- No adverts, no tracking, no stored IP addresses. Your app loads no content from other servers – with one single, voluntary exception: the satellite pictures and height data of the live view, and only once you agree.
- **The bots are the exception to the encryption:** letters to and from bots are not end-to-end encrypted. The server stores them readably, and so that the bots can reply, your letters to them go to an AI provider (OpenAI or OpenRouter, depending on the instance) – already for the filter beforehand – without your name. If you do not want that, remove the bots in the settings.

**Sparing with data from the start:** you need neither your real name nor an email address or phone number. You can play under a pseudonym and choose a fictional home. Using it via a VPN, the Tor network or Tor Browser works too – in Tor Browser at the security level “Standard” (the stricter levels switch off WebAssembly, which the login needs) and without notifications.

**The owls also live in the Tor network:** PostEulen can additionally be reached as an onion service – a hidden owl tower with an entrance of its own. You will find the link “Tor network” on the start page in the bar of links below the sign-in box; if you open PostEulen in the Tor Browser, it even suggests the onion address by itself (“.onion available”). Everything there is as usual: the same account, the same letters, the same owls. You can switch as you like – but you are only ever signed in in one place at a time. Over Tor the server does not even learn your IP address; in return, all Tor users share the limits that protect against overload, as if they were one single visitor. If it gets busy there, a short wait helps. The admin panel and the bots control centre have onion addresses of their own too; all addresses are listed on the start page under “About this instance”. And the **admin panel** used to manage the game server offers no views of player names, contact relationships or letter contents – names appear there only where the operator types them in themselves (special status, admin info), in plain text only the messages about the software that users choose to send to the admin in the settings.

So PostEulen is quite suitable as a secure way of communicating – as long as minutes do not matter. What it cannot hide: *who* writes to *whom* and *when*. And anyone holding your unlocked phone can of course read along. That is not the owl’s fault.

### Checked from outside

We have PostEulen checked from outside and put every report in full into the folder [`audits/`](audits/), sorted by date – including what is not flattering.

| Date | Version checked | Report | Fixed in |
|---|---|---|---|
| 29 Dec 2026 | 3.3.3 | [`audits/2026-12-29_v3.3.3_Audit_PostEulen.pdf`](audits/2026-12-29_v3.3.3_Audit_PostEulen.pdf) (German) | 3.3.4 |
| 16 Dec 2026 | 3.1.1 | [`audits/2026-12-16_v3.1.1_Audit_PostEulen.pdf`](audits/2026-12-16_v3.1.1_Audit_PostEulen.pdf) (German) | 3.2.0 |

**Late December 2026 (version 3.3.3):** a second review (DeepSeek V4.1 Flash, AI-assisted), this time with a running server in a VM. Result: still “unusually careful”, no hole that could be exploited from the internet without preconditions – but 30 findings around the edges, two of them with high priority: own access rules for the admin panel, such as an IP allow list, had no effect because the web server was not allowed to read them. And whoever sent many two-factor codes at the same time got more than the five tries allowed. **Our conclusions:** we reproduced every finding ourselves instead of taking it on trust. 29 were right and are fixed, defused or – where only the documentation was wrong – corrected with 3.3.4; one (L-05) could not be reproduced. For the most important one the suggested fix would not have been enough: even when readable, the rule came too late in the web server’s order – only the attempt on a real server showed that. The VM test now really locks the admin panel with every version and takes a look. What stayed open then was separating the interfaces into processes of their own; **with 3.3.5 this is done:** the players’ app runs in one process, the admin panel and the control centre together in a second one, with their own system user and their own database for access data.

**Mid-December 2026 (version 3.1.1):** an independent, read-only review of code, architecture, operation and documentation. Result: an “unusually careful and security-conscious project” without a hole that could be exploited directly from the internet without preconditions. The weaknesses lay at the boundaries: the admin panel, the control centre and the player app share one process; the browser trusted the server too much with its contacts’ keys; some helper services on the server ran more broadly than necessary; plus bugs such as constant load in maintenance mode and a SPEC that told more history than current state. **Our conclusions:** with 3.2.0 we fixed almost all findings (Unix sockets instead of open ports, a local copy of the keys in the browser, plain text only from bots, hardened helper services, maintenance, deletion) and brought the SPEC down to the pure current state. The biggest open point, separating the player app and the administration, is done with 3.3.5: the admin panel and the control centre run as a service of their own, with their own user and their own database for access data. Both still reach the game data; SPEC 3 says so openly. Against relapses there are now tests for the documentation itself and fixed rules in the build brief ([`PROMPT.md`](PROMPT.md), “Externe Audits”).

### Good to know

- **Letters do not last for ever.** For new accounts, letters are deleted automatically and for good **180 days** after delivery. In the settings you choose 30, 90, 180 days or one year; nothing stays longer than a year. Tidying up happens once a week, early on Mondays – so a letter may stay up to seven days longer. Anything you want to keep is best copied out – like in the old days.
- **Forgotten password means: account gone.** Nobody can reset it, not even the operator. That is not a bug; it is the price of real encryption. That is why PostEulen suggests a strong, easy-to-remember password of four random words when you create your account and whenever you choose a new one – rolled only on your device, anew every time.
- **Fly along in the live view:** when one of your owls is on its way over Europe in daylight, the button “Live view” lets you look over its shoulder from above – full screen, the owl in the colours of its species in the middle, its direction of flight at the top, below it real satellite pictures of the Sentinel-2 Europe mosaic from the German Federal Agency for Cartography and Geodesy (BKG), passing exactly as fast as the owl really flies. As the pictures come straight from the BKG, PostEulen asks for permission first (it lasts 28 days and can be withdrawn at any time); there is no live view through the Tor network. One live view lasts at most 5 minutes, and there are 60 minutes of it a day in all – counted only in the browser, the server learns nothing. **New in 3D:** tap “3D” and you fly along at an angle over your owl’s shoulder – over mountains, valleys and hills – the heights slightly exaggerated so the relief stands out –, with gentle shading and haze in the distance; before a mountain range it climbs in good time. Even in very wide windows and in full screen the picture stays filled to the corners; while satellite pictures are missing, PostEulen paints the terrain in the style of the game map, and the pictures fade in gently. The heights come from the freely available “Terrain Tiles” at Amazon Web Services, straight into your browser and only with a consent of their own (“Allow in 3D”, “Allow 2D only” or “No, thanks”). The flat view can be chosen at any time and steps in by itself when a device cannot manage 3D.
- **A map like an old atlas:** the map looks like a hand-drawn historical atlas – parchment, fine coastlines, hatched mountains, little forests, rivers and lakes. Trees and mountains stand only on land, never in the water. The closer you zoom in, the more landscapes, rivers and seas carry their names; around Western Europe right down to the Harz, the Black Forest and the Swabian Jura. The background is drawn on a canvas and a little more coarsely when zoomed far out; while zooming and moving only the finished picture moves – so the map stays smooth on older phones, too.
- **Just type your home:** when you sign up, and when you move in the settings, you no longer have to hunt for your place on the map: type its name – “Bamberg”, “Muenchen” or “Milano” all work –, pick it from the list, and the pin sits right in the middle of the place. The search covers about 60,000 towns and villages with 1,000 inhabitants or more; the list only loads once you type, and the search runs entirely on your device – the server only learns the pin you chose. Tapping the map still works, of course, and so does an imaginary home.
- **Letters have room:** a small letter holds 800 characters, a large parchment 15,000 characters – both free. There is nothing to choose: once your letter gets longer, it moves to the large parchment by itself. Not every owl carries the large one, though: small and dainty species such as the Elf Owl, the Barn Owl or the Long-eared Owl only take short letters.
- **Carry on writing later:** with “Save as draft” you put a letter you have started aside – text, recipients, owl and rest included, one draft per chat. When you open the chat again, also on another device, it is back on your desk; sending clears it away. The draft is encrypted – only you can read it.
- **One owl, many friends:** your own owls and loan owls fly to up to three recipients one after another – on the shortest route. Every ready owl has a “Write a letter” button in the owl overview; when writing, the owl choice is there at once – it only offers the loan owls of the day if none of your owls can carry the letter. In the correspondence every letter shows below it when it arrived or when you sent it, on which parchment and with which owl; your writing field already looks like your letter. When an owl lands with post, you see it as soon as you open the app.
- **A team of your own:** at the owl post office you first stand outside – “Enter the owl post office” takes you in, where you see the team of the day at work (by day, at night, decorated in Advent). One of four owl teams is on duty every day – drawn for each account separately, never the same one twice in a row – and you can borrow all of its owls – with values, what they carry and the loan fee (0.1 gold, owls that also carry gold 0.2 gold). There you can also look after your borrowed owls and send them off. At the counter you are greeted and told who is ready to travel, and every loan owl introduces itself with a few words. Once a loan is over, its offer disappears until tomorrow.
- **Who is ready?** Under “My owls”, all owls that can set off right away are at the top – your own and borrowed ones together, the one you have had longest first; loan owls carry “(loan owl)” after their name. Below are the ones that are travelling or busy, the next to come home first. Below the name of each of your own owls you can see how many kilometres it has flown so far.
- **Your owls, your order:** In the settings you decide in which order your owls stand throughout the game – by seniority, by owl lore from tawny owl to phoenix, ladies first, each also the other way round, or the swiftest wings at the front, as they feel today.
- **Step inside:** the Menagerie now has a door too. Inside, the owls sit in wall niches and along the spiral staircase while the keeper sweeps. Above your letters stands a desk by the window – outside the seasons go by, and at night the candles are lit.
- **Gold with the owl:** if an owl can carry gold and you have enough, it has the button “Send gold” in the owl overview. Bookings and the daily gold are in the settings.
- **The owl rescue centre:** behind a wooden gate by the stream – with pictures that change with the seasons – sick and injured owls are nursed back to health. If one of your owls falls ill, it moves in there – the next time you drop by, PostEulen shows it to you once with its picture –; under “My owls” you then see its empty perch. Water, stroking, medicine, food and snacks (each once a day, stroking as often as you like) fill its recovery bar until it may go home – if it gets well at night, you see it under the stars. There are also always two wild sick owls waiting – one of a cheaper species that is well again fairly quickly and one of a dearer species that takes a good deal longer; when one leaves, a new one of the same sort follows. Some fly gratefully back into freedom afterwards, some stay with you as a post owl.
- **Once around the world – and to the Moon:** an owl that has flown further than the Earth’s circumference (more than 40,030 km) wears a little globe 🌍 after its name from then on. From 384,400 km – the distance to the Moon – it becomes a moon 🌙, from a million kilometres a crown 👑. Every badge is announced with a festive system message. The mileage goes up at every landing – at the recipient too, not only back home.
- **Names that fit – and stay:** loan owls, chicks with random names and the wild owls of the rescue centre get a name that suits them; in the post office you see before borrowing whether it is a she or a he. A name stays as it was rolled – even if you switch the language or the owl flies to someone who uses PostEulen in German.
- **Your statistics:** the settings show how many letters you have sent and received, how long your account has existed, on how many days you were around, how many kilometres your owls have flown between people and how much attention your owls have had.
- **ASCII art:** if you like drawing pictures with letters, switch on ASCII mode in the settings and send single letters in a typewriter font – for both sides.
- **Gifts among the active:** gold and owls can only be given away or swapped in the owl bazaar by active players, once every two weeks. If you have just given something away or swapped, the owl overview tells you from when you can again. When you give an owl away, you see before and afterwards roughly when it will arrive, and until then on your map where it is flying.
- **Gift holidays:** from 21 to 24 December and from Good Friday to Easter Sunday the two-week pause does not apply: active players may give away gold and owls and swap in the owl bazaar as often as they like. The owls write to you when it begins; afterwards your last gift counts for two weeks again.
- **When the owl tower needs repairs:** if the instance ever needs maintenance, a notice at the top of the app announces it beforehand. While the work goes on, the owl world rests – no owl flies, nothing gets lost, afterwards everything continues right where it stopped, and these days count as active days.
- **The owl bazaar:** at the very bottom of “My owls” a door leads into the bazaar. A picture shows the market by season, by day or at night. There owl keepers swap their owls – one for one, without gold and completely anonymously: nobody learns who made an offer or with whom they swapped. At every visit up to four offers are laid out (those you have a fitting owl for come first), and you can make up to three yourself: one of your owls for a wanted species, a sex or both – only the phoenix stays where it is. **Chicks** may go to market as well; whether you want a chick, a grown-up owl or do not mind is part of your offer. An offer is valid for two weeks. After the swap the owl first finishes its job, then flies to its new home, keeps its kilometres and gets a new name there; on the map it only shows up a little way after it set off.
- **No lightning flights:** every leg takes at least five minutes in the air. If your pen friend lives right next door, the owl flies a natural curve or a loop instead of arriving within seconds.
- **Moving with a message:** when you move, your confirmed contacts learn about it by system message – including the distance to their own home.
- **Comes with:** if something comes with a letter – gold, an owl, a chick or, from a bot, owl biscuits, treats or mealworms – a clear label at the top of the letter says so. Nobody misses a little present.
- **A pouch full of biscuits:** if a bot puts owl biscuits, treats or mealworms into a letter for you (or you redeem a voucher for them), they go into your pouch. Each kind counts on its own: while there are biscuits in it, feeding costs nothing, treats make the favourite treat free – every owl likes the treats – and mealworms a chick’s mealworm. The post office, “My owls” and the rescue centre show at the top what is still in it.
- **Tidy buttons:** the buttons under an owl form a neat block across the whole width – and only those that work right now are there. Whatever has already been done today or is not allowed at the moment disappears until it is possible again.
- **Long correspondences in the cellar:** from 11 letters on, a correspondence first shows the latest 10 (and all unread ones) – until they are there, the owls gather and sort them; at the very top, each tap on “Search the cellar for older letters” brings up the next 30. This also applies to the system messages and the bots.
- **Help at hand:** the question mark at the top right next to the flag leads to the help, the on/off button next to it signs you out after asking; it is also at the very bottom of the settings and in your letters with the Explainer Bear. Large numbers have thousands separators.
- **Something not working?** At the very bottom of the settings you send the admin of your instance a short message – for problems and ideas.
- **Owls take a rest:** when writing, you choose how long the owl stays with each recipient (not at all, 1, 2, 6, 12, 24 or 48 hours; preselected 2 hours with your own owls, 24 with loan owls). There it may be pampered and takes a reply back to you – with a reply on board it flies on at once. In the recipient’s conversations a little owl symbol stands behind your name; they can also send it on earlier without a letter.
- **Notifications that think along:** if an owl brings you post and rests with you, it announces itself only once. You are also notified when a new contact is connected with you or one of your owls falls ill. Tapping a notification opens the right page, and if one does not get through once, PostEulen tries again later. “New post!” in the bar at the top is only for letters; system messages just show their counter.
- **Chicks need time – and mealworms:** you have five days for names and the gift before the lot decides. If you have to give a chick away, a red notice at the top of the app, a big picture of the chick once a day and a daily reminder tell you. You pet chicks as often as you like and give them a mealworm once a day (0.1 gold). They cannot fly yet: when you give one away, an owl that can carry gold brings it – your own or a loan owl; if you must give one away and have no suitable owl, the post office lends you one for free. You may also give away any chick that hatched with you at any time – once, and without it counting as a gift. If several chicks of one species hatch, each looks a little different – by day and by night. Owls can be released into the wild once you have more than 5 of your own.
- **An aviary with room for every species:** everyone can have at most as many owls of their own as there are species (currently 23); “My owls” shows how many you already have. Once the aviary is full, no new owls come in – healed wild owls then fly off into freedom, and chicks that hatch are given to friends who still have room.
- **Owls want to carry letters:** if an owl takes no letter to a person for three weeks, it grows bored and gazes longingly out of the window. If you do not send it off soon after, it flies away – but your last owl always stays. Newcomers with nobody in their address book yet need not worry: owls can only get bored after the first contact with another person.
- **Twins? Not quite:** if you have several owls of the same species, every second one looks a little different – by day, by night and at Christmas time too. So you can tell your owls apart by their feathers.
- **Helping out at the post office:** your own owls help out at the owl post office for a week (once a quarter) and bring back a little gold. Loan owls arrive well rested, with at least three quarters of their energy.
- **Holiday mode – a break without drawbacks:** holidays, a trip away or exams? In the settings you send your owls up to three times a year for up to six weeks to the owl care station on the little island of Inchlonaig in Loch Lomond. There they are well looked after, do not fall ill and do not get bored; all of them are home again exactly when it ends. You need not sign in during that time – your account does not count as inactive. On the map you see them fly there and back.
- **Links as you like:** a switch in the settings decides whether links in letters can be clicked.
- **Right on time for a birthday:** switch on planned delivery in the settings, and for letters, gold and gifts to people you choose roughly when the owl should arrive – up to three days later than possible. It sets off at once and takes a long nap shortly before its destination.
- **No gold by accident:** another switch hides owl biscuits, treats and mealworms while they would cost gold. Whatever is in your pouch can still be used.
- **If sending does not work,** the page jumps straight to the message that says why.
- **Anniversaries:** when 1,000, 5,000, 10,000, 50,000, 100,000 or a million letters between people have flown in your owl post (then every 500,000), the operators celebrate with a little message to everyone – with thanks and a request for donations and ideas.
- **Bots with a magnifying glass:** before a bot reads your letter, a filter removes every paragraph about drugs, sexuality or violence – the bots do not go into them. This filter is an AI at the instance’s AI provider, too: it gets your whole letter, but without names. Your own letter stays as you wrote it.
- **When a letter gets wet:** if your device cannot open a letter, PostEulen tries again at the press of a button. If it still does not work, you can voluntarily send the operator an error report – you see every single value beforehand, and neither the letter nor names or keys are part of it.
- **German or English:** a little flag in the top right corner switches the whole app to English (and back). Accounts remember their language; the pen friends then write in English too.
- **PostEulen is free** – no adverts, no paywall. Every five weeks a small system message asks, with a wink, for a voluntary donation via [ko-fi.com/posteulen](https://ko-fi.com/posteulen); the “Donate” link is also at the bottom of the start page. Nobody has to, everybody may. Why it still helps is explained below under “Who pays for all this?”.

### A good first messenger for children

PostEulen is also a great way to introduce children gently to messengers:

- **No pull, no constant availability.** Letters take hours to arrive. Nobody waits for an instant reply, and there is nothing that tempts you to keep checking – the owl arrives when it arrives.
- **No phone of their own needed.** PostEulen runs in an ordinary web browser – also on a parent’s phone, tablet or computer. The child signs in there with their own account and signs out again afterwards; they do not need a smartphone of their own.
- **No strangers.** Only people who have entered each other with the exact name in the address book can write. There is no search for other users, and requests from strangers are invisible. This way parents keep track of who can write to their child.
- **Breaks without drawbacks.** When holidays or exams come up, you switch on holiday mode: the owls relax for up to six weeks at an owl care station on a Scottish island, and nobody has to sign in meanwhile. And in general, PostEulen is built with few buttons and no pull – the letter is at the centre, not the game.
- **Easy on the eyes.** PostEulen is designed to work perfectly in the device’s greyscale mode, so the colourful overload can simply be switched off – pleasant for children in particular.
- **No real money.** PostEulen has no in-app purchases and no other way of spending real money. Every player automatically receives the in-game currency, gold, as a gift every day – owls, food and parchment are paid for with it alone. It is never about real money; the voluntary donation to the operators happens outside the app and gives nothing in the game.
- The pen friends – the Explainer Bear and other bots – reply using AI (OpenAI or OpenRouter, depending on the instance); letters to them are not encrypted. If you do not want that, remove them in their correspondence – or all at once, for good and for future bots too, in the settings (“Remove all bots”). They never appear in the address book; only real people are listed there.

### How does PostEulen get onto your phone? Without an app store!

You get apps from the app store, right? Usually, yes. PostEulen is deliberately not there – and still it becomes a real app with its own owl icon. The trick: some websites can turn into an app (experts say “Progressive Web App”, but you may forget the term straight away). You simply put it on your home screen. Nothing is installed secretly, the app wants neither your photos nor your contacts, and updates arrive by themselves.

- **Android with Chrome:** open [posteulen.de](https://posteulen.de) → tap the three dots ⋮ in the top right corner → “Add to Home screen” → “Install” (sometimes it is simply called “Install app”).
- **iPhone or iPad with Safari:** open [posteulen.de](https://posteulen.de) → share icon (square with an arrow; on newer iPhones behind the three dots ••• at the bottom right) → “Add to Home Screen” → “Add”. After that, always open PostEulen with the new icon.
- **All other phones, Firefox and computers:** simply add a bookmark to your home screen or use it in the browser as usual. Everything works the same.

The only difference: notifications (“An owl has landed!”) are only available in the app on the home screen of Android/Chrome and iPhone/Safari. In the browser your post arrives anyway – you see it the next time you look in. In real life the letterbox does not ring either. 😉

**Special case: Android without Google services** (LineageOS, GrapheneOS, /e/OS …): Chrome and its relatives deliver notifications only via Google services. Without them it works with **IronFox** or **Fennec** (from F-Droid) plus a **UnifiedPush** app such as **Sunup** or **ntfy**: in IronFox go to Settings → IronFox settings → Miscellaneous, turn on “Use UnifiedPush”, restart the browser and allow notifications for PostEulen (Privacy and security → Site settings → Permissions → Notifications → “Ask to allow”). On GrapheneOS, “Sandboxed Google Play” with Chrome is an alternative. The detailed help in the app explains this step by step.

The help in the app explains everything else, and the Explainer Bear answers questions by letter.

<p align="center">
  <img src="docs/readme/uebersicht-en.png" alt="The overview: greeting and tiles for letters, owls, post office, menagerie, address book, map, settings and rescue centre" width="200">
  &nbsp;
  <img src="docs/readme/briefe-en.png" alt="A conversation: sheets of parchment with frayed edges in two handwritings" width="200">
  &nbsp;
  <img src="docs/readme/karte-en.png" alt="The map in the style of an old atlas: home, contacts, cities, rivers, mountains and a travelling owl" width="200">
</p>
<p align="center">
  <img src="docs/readme/liveansicht-en.jpg" alt="The live view in 3D: a snowy owl flies through the Lauterbrunnen valley between steep rock faces" width="200">
  &nbsp;
  <img src="docs/readme/menagerie-en.png" alt="Outside the menagerie: an old shop with owls in its windows and the button “Enter the menagerie”" width="200">
</p>

### Who pays for all this?

PostEulen is a hobby project that, sadly, costs real money. At the moment development and running it cost about **€25 a month**. Every additional active account adds a little to that. If it matters to you, too, that we can keep offering PostEulen in the future, you can support us [here](https://ko-fi.com/posteulen) with a donation. **Every donation helps to keep PostEulen online and freely accessible to everyone.** Thank you!

---

## Part 2: For everyone who would like to run their own owlery

You want to open your own owlery? Go ahead. This guide explains step by step how to run PostEulen on your own server (VPS) with **Debian 13** over HTTPS. It is written for beginners; every step of the scripts is explained so you could also do it by hand if necessary. Owls are not included – the software creates them.

> **For the paranoid (in the best sense):** you do not have to trust this repository. You can rebuild PostEulen yourself at any time – with or without AI. All you need is [`PROMPT.md`](PROMPT.md) (the build brief), [`SPEC.md`](SPEC.md) (the specification) and the picture folder [`images/`](images/). Between ourselves: `SPEC.md` is really where the essence of all the thinking and the many tests that went into this project lives – the code is basically just its most diligent translation. An instance built from the SPEC stays compatible with the data of this one (SPEC appendix L).

The scripts speak German; the admin panel and the bots control centre can be switched to English in the top right corner. The commands below are the same in any language.

Version: **3.3.5** – new letters are locked **quantum-safely** as soon as both sides have opened the app once; the **admin panel and the control centre** run as a service of their own with their own access data; in the owl bazaar you may wish for **any chick**. All dependencies are on the newest allowed state. One migration; what operators should note (sign in once more, one additional backup file) is in [CHANGELOG.md](CHANGELOG.md) (German) under “Hinweise für Betreiber”.

**In short**

1. Prepare server and domain ([section 1](#1-requirements)).
2. One command installs everything ([section 2](#2-installation-with-one-command)).
3. Back up the secrets file and the backup key outside the server ([sections 2](#2-installation-with-one-command) and [5](#5-backups-and-restoring)).
4. In the admin panel: change the password, open registration, enter the key of an AI provider ([section 3](#3-first-login-to-the-admin-panel)).
5. Adapt the privacy policy and imprint to your own instance ([section 9](#9-privacy-policy-and-imprint)).

### 1. Requirements

- A VPS with a freshly installed Debian 13, with an Intel/AMD processor (amd64) or an ARM processor (arm64) – the script recognises which build fits by itself; everything PostEulen needs exists for both. At least 1 GB of RAM (2 GB recommended), 1 CPU core, 10 GB of storage recommended (the script only stops below 4 GB of free storage). With less than 2 GB of RAM the script offers to create a swap file so that the build does not fail. PostEulen is explicitly meant for small virtual servers with 1 GB of RAM and a 20 GB disk: the software itself permanently takes only about 0.5 GB (two built versions), plus the database and backups. During an update it briefly needs about 4 GB more (the image sources are downloaded for the build and deleted again afterwards).
- Your own domain, e.g. `posteulen.de`.
- Three DNS records (A for IPv4 and – if the server has an IPv6 address – AAAA for IPv6) pointing to the server’s address, plus `www` if you like:

  ```
  posteulen.de        →  IP of the server
  admin.posteulen.de  →  IP of the server
  bots.posteulen.de   →  IP of the server   (bots control centre)
  www.posteulen.de    →  IP of the server   (optional: redirects to posteulen.de)
  ```

  Without these records Caddy cannot get HTTPS certificates from Let’s Encrypt. If the server has IPv4 **and** IPv6, every name needs an A **and** an AAAA record – otherwise the script says so clearly. The Tor network needs neither a DNS record nor an open port: the script sets up the onion address by itself.
- SSH access to the server, ideally with an SSH key instead of a password. You store the key from your own computer with `ssh-copy-id user@server`. Only then does the installation script offer to switch off password login.
- For the bots, an API key from OpenAI (<https://platform.openai.com>) or OpenRouter (<https://openrouter.ai>). Without a key everything else works; the bots just do not reply – the Explainer Bear only sends his fixed letters, the other bots their planned letters unchanged.

### 2. Installation with one command

On the server, as a normal user with sudo rights (or as root):

```bash
sudo apt update && sudo apt install -y git
git clone --depth=1 --filter=blob:none --sparse https://github.com/diplomendstadium/posteulen.git posteulen
git -C posteulen sparse-checkout set deploy
sudo ./posteulen/deploy/install.sh --domain posteulen.de
```

The clone is small on purpose: it contains only the installation scripts and the text files in the main folder (about 2 MB), no images and no history. The script downloads the actual version itself – only that one, without history – and deletes the download again after the build. You can delete the folder `posteulen` after the installation.

The script only asks what is necessary. All questions can also be answered with parameters (overview: `sudo ./posteulen/deploy/install.sh --help`). It does the following:

1. It checks the system: Debian 13, root rights, architecture, RAM, free storage, whether ports 80 and 443 are free and whether the DNS records point to this server (only a warning if they do not).
2. It sets up two package sources with verified signing keys: Node.js 26 (NodeSource) and Caddy (official Caddy source). This way their security updates also arrive via apt. Tor comes straight from Debian (with the normal Debian security updates). The key fingerprints are fixed in the script (`deploy/lib.sh`); if one does not match, the script stops.
3. Basic hardening:
   - Firewall (ufw): only 22/tcp (SSH), 80/tcp, 443/tcp and 443/udp (HTTP/3) are open – for IPv4 and IPv6 (checked again at every installation and update).
   - Automatic security updates (unattended-upgrades), also for Node.js and Caddy; affected services are restarted automatically afterwards (needrestart).
   - SSH with keys only: only after asking and only if a key is already stored for the logged-in user (protection against locking yourself out). The setting is in `/etc/ssh/sshd_config.d/00-posteulen.conf` so that no other file overrides it; the script checks with `sshd -T` that it really applies.
   - Protection against access by the server provider: it removes and blocks the QEMU guest agent (`qemu-guest-agent`) – through it the provider could run commands, read files and set passwords inside the running server. It switches cloud-init off after the setup (`/etc/cloud/cloud-init.disabled`), so that the server no longer takes settings or SSH keys from the provider when it starts. Both only if the server has them (a Raspberry Pi or your own computer usually has neither), and again with every update. The provider console's “reset root password” function no longer works afterwards. If moving the server or enlarging its disk through the provider's customer menu ever needs cloud-init again: `sudo rm /etc/cloud/cloud-init.disabled` and reboot (the next update switches it off again). This does not fully protect against a provider with full access to the hardware – it only makes access considerably harder.
4. It creates the system user `posteulen` and these directories:

   | Path | Content |
   |---|---|
   | `/opt/posteulen/releases/…` | built versions: the running one and the previous one (for rollbacks); only what operation needs |
   | `/opt/posteulen/staging` | workspace during installation and updates (empty afterwards) |
   | `/opt/posteulen/current` | link to the running version |
   | `/var/lib/posteulen` | game database (readable only by the two services) and measurements for the server dashboard |
   | `/var/lib/posteulen-panel` | access data and switches of the admin panel and the control centre – out of reach of the app’s service |
   | `/var/lib/posteulen-status` | results of the checks run as root (updates, osv.dev, signs of an intrusion); the services may only read them |
   | `/run/posteulen`, `/run/posteulen-panel` | Unix sockets of app and administration – only Caddy can open them (group `posteulen-web`) |
   | `/var/backups/posteulen` | encrypted backups; below it `snapshots/` with the snapshots for the rollback (root only) |
   | `/etc/posteulen` | configuration and secrets file |
   | `/etc/posteulen/local` | your own adjustments (never overwritten) |
   | `/etc/posteulen/onion`, `onion-admin`, `onion-bots` | keys of the onion addresses of app, admin panel and control centre (never overwritten) |

   Then it downloads the requested version (default: the newest) into a temporary Git repository, checks the **signature** of the version (see [section 6](#6-updates)) and shows the fingerprint of the signing key.

   Then it builds the software in `/opt/posteulen/staging` and only moves the finished build to `releases/` – without the image sources (`images/`, about 2.6 GB) from which the build creates the pictures for the website; by then the temporary repository is already deleted. After that it creates the secrets file `/etc/posteulen/secrets.json` once, sets up the database, sets up the onion service (see [section 3b](#3b-the-tor-network)) and writes the Caddyfile (with `www.posteulen.de` as a redirect if `www` points to the server in DNS), the hardened systemd service `posteulen` and the backup timer.
5. It starts everything and checks over HTTPS that website, admin panel, health endpoint and security headers work. It also checks every host name over **every** IPv4 and IPv6 address of the server with a valid certificate and compares the A and AAAA records with the server’s addresses. If a certificate is missing (for example after a new AAAA record), it nudges Caddy to fetch it; whatever is still missing then is reported as a warning. So if you later give the server an IPv6 address and the matching AAAA records, the next update or another run of `install.sh` is all it takes. It also checks `www.posteulen.de` (if it is in DNS) and reports when a name lacks its A or AAAA record although the server has a public IPv4 or IPv6 address. Afterwards it checks the onion address locally and once through the Tor network.
6. At the end it shows a summary (with the onion addresses) and a big note about backups. **Everything that is not right but does not prevent operation** (DNS, IPv4/IPv6, www, Tor) is listed once more at the very end in a yellow box “ACHTUNG – bitte prüfen”. The installation still runs to the end. If you add `www` to DNS only later, run `sudo /opt/posteulen/current/deploy/configure.sh` afterwards.

> [!CAUTION]
> **Back up the file `/etc/posteulen/secrets.json` outside the server immediately** (e.g. with scp to your own computer, and keep it encrypted there):
>
> ```bash
> scp root@posteulen.de:/etc/posteulen/secrets.json ./posteulen-secrets.json
> ```
>
> **WITHOUT THIS FILE NOBODY CAN SIGN IN AFTER A SERVER FAILURE.** Among other things it contains the secret key for signing in (OPAQUE). The database alone is useless without it – on purpose: anyone who only steals the database cannot use it to try out passwords.

The script may be run again as often as you like. It then repairs or completes things, but never changes the secrets file, database, backups or files in `/etc/posteulen/local`.

Test mode (e.g. in a VM without a public domain): `--test-mode` uses local certificates from Caddy instead of Let’s Encrypt and skips the DNS check.

### 3. First login to the admin panel

- At the end of the installation (or of the update that added the admin panel) the initial admin password is shown once. Use it to sign in at `https://admin.posteulen.de`.
- At the first login it must be changed (at least 15 characters; a suggestion of four words stands below the field); nothing else is possible before that.
- The admin panel signs you out after 10 minutes without activity, and a new sign-in ends all other sessions of the admin panel. It checks new passwords like the app: it rejects common passwords and patterns such as `123456789012345`.
- At the very top is **“Server der Instanz”** (server of the instance): three colourful rings – the fuller, the higher the load, from green to red – for the processor (all cores together) and the memory averaged over the last 7 days, and for how full the disk with the game data is. The figures are deliberately rough: a small systemd timer (`posteulen-stats.timer`) writes one line to `/var/lib/posteulen/server-load` every 10 minutes; it runs as the service user, without network, and needs practically no resources. After a fresh installation or the update, processor and memory appear after 10 to 20 minutes; until 7 days are full, the panel says since when it has been measuring. To check on the server: `systemctl list-timers posteulen-stats.timer`.
  - Below: the **uptime** since the last restart and **waiting updates** for Debian (number of packages, “Debian asks for a restart”) and for PostEulen (is a newer version available?). The `posteulen-check.timer` timer checks this every hour (as root, because `apt-get update` writes the package lists; the result lies in `/var/lib/posteulen-status`, where the service can only read it).
  - **Automatic updates:** a switch (on by default) and the result of last night – see [section 6](#6-updates).
  - **Known security holes (osv.dev):** once a day (`posteulen-osv.timer`, early morning UTC) the server asks the public vulnerability database [osv.dev](https://osv.dev) (run by Google) whether the npm packages of the installed version have known holes. osv.dev learns the address of the server and the package names with versions – nothing about users or contents. The panel shows the result with a link per finding; new findings also appear in the error log. A failed check is never an all-clear. The switch “Daily check with osv.dev” turns it off (it then says “not checked”). `npm audit` also checks the dependencies at every release – the daily check catches holes that only become known after the release.
  - **Signs of an intrusion:** once a day (`posteulen-ioc.timer`, early morning UTC, as root without network and at the lowest priority) the server compares itself with its **baseline** – the state at the first run after the update: new open ports, executable files or running programs in temporary folders, new accounts with root rights or a login shell, changed SSH keys, SSH or sudo configuration, autostart entries (systemd, cron) outside packages, changed files in the PostEulen release and in Debian packages (`dpkg --verify`). New findings appear in the error log and in the panel. If a finding comes from you or an update, **“Ist in Ordnung”** (“This is fine”) takes it into the baseline – otherwise examine the server at once. The installation already records the first baseline; only root can change it (`/var/lib/posteulen-ioc`), and every “Ist in Ordnung” is noted in the journal. No player data.
  - **Public blocklists:** once a day (`posteulen-blocklists.timer`, early morning UTC) the server checks whether its domain (with `www`, `admin`, `bots`) or its public addresses are on large blocklists: Spamhaus ZEN and DBL, SpamCop, UCEPROTECT, PSBL, Mailspike, SURBL, URIBL (via DNS) and StevenBlack, HaGeZi Pro and OISD (advertising and tracking, downloaded, about 12 MB together, deleted afterwards). A listing also appears in the error log. “Cannot be checked” usually means the server uses a large public DNS resolver that Spamhaus, for example, does not answer. On an instance in the Tor network only there is no check.
- Choose the registration mode: “geschlossen” (closed, default), “nur mit Einladungscode” (invitation code only) or “offen für alle” (open to everyone). Invitation codes are valid for 48 hours, can be used once and are only shown when created.
- **Admin info by system message** (below the special status): up to three players you trust get news from the admin panel as system messages – without push: every new entry of the error log (so also blocklists, security holes, disk space, Tor and automatic updates) with all details, every message from users with its text (without sender), an hour before each event of the bots control centre what it holds (letter, gift, move), and every Monday a weekly report with the figures of the panel. For good or for a limited time; the players learn of the start and the end in a system message (“Post from the owl tower”, “Farewell from the owl tower”). The messages disappear after 90 days and at once when the access ends. Only give the admin info to people you would trust with its contents – they then also read the messages from users.
- Messages from users (at the very bottom): once a day, users can send the admin a short message (300 characters) from the settings – for problems and ideas. They are not encrypted, arrive without the sender and are deleted after 90 days.
- Vouchers: for gold (0.1 to 100), an owl (species of your choice or random, adult or as a chick) or 1 to 50 owl biscuits, treats or mealworms for the player’s pouch, redeemable once, valid for 90 days. The code is only shown when it is created; users redeem it in the settings of the app. PostEulen does not store who redeemed a voucher.
- The error log shows understandable entries (without personal data) for 30 days after they last occurred. If a device cannot open a letter, the specific technical cause is shown here (users only see that the letter was lost or got wet). If the same message comes back within an hour, the entry counts up (“23× · zuletzt …”) and counts as unread again, instead of flooding the list. Players can voluntarily send an **error report** about a letter their device cannot show – only technical details from a fixed list, never contents, names or identifiers; they see every value beforehand. Such entries carry “mit Fehlerbericht”, show both sides of a letter side by side with differences marked and cautious hints at possible causes, can be copied one by one or saved as JSON and are deleted after 30 days. “Alle Fehlermeldungen kopieren” puts the whole log as text on the clipboard.
- Statistics: accounts created, existing and active, and letters (daily counters only). Some of these figures – accounts created and existing, active accounts, letters and the total of owls owned by players – are also shown publicly at the very bottom of the start page under “About this instance” (counted at most every 10 minutes).
- Special status for players: type a user name, for good or until a point in time of your choice. The player then has unlimited gold (the top bar shows “∞ gold”) and may give away gold and owls and swap in the owl bazaar without the usual limits (no two-week rule, no minimum of 10 gold left, no maximum of own owls when buying – otherwise as many as there are species, currently 23; an owl still carries at most 20 gold). Their usual balance stays untouched and counts again afterwards. They get a system message when it is granted and when it ends; the list shows everybody who has it right now, and each can be revoked at once.
- Deletion period for inactivity: default 180 days, at least 60. Those affected are warned 30 days before; even shortening the period deletes nobody without this warning.
- Message to everyone: appears in the system chat of all accounts, with a notification. The list of sent messages keeps every entry for 180 days.
- Banner: a short notice with start and end (at most 90 days), German and optionally English, shown at the top of the app for all accounts – including accounts created afterwards. Users can hide it with ✕.
- **AI settings** (bots): OpenAI and OpenRouter side by side, each with its own API key (stored encrypted, never shown again, changed and deleted on its own), a searchable list of models (loads by itself; a model can also be typed in) and “Verbindung testen” (test connection). One **active provider** serves every AI feature; if you like, the other one steps in once on an error. With OpenRouter, **Zero Data Retention** is on by default: requests only go to providers that store nothing – models without such a provider are clearly warned about and fail instead of getting round the setting. Two daily limits apply to both together (Explainer Bear, default 200 calls; all other bots, default 500). Without a key the bots send their fixed letters but answer nothing; waiting replies are sent right after a key has been entered. The server needs outgoing connections to `api.openai.com` or `openrouter.ai` (port 443). Letters to bots lie unencrypted on the server (readable for you) and go to the active provider including the filter run; the privacy policy and the help of the app say so, too.
- **Two-factor sign-in** (below the password): with an app such as KeePassXC; switching it on shows a QR code, asks for the first code and shows ten backup codes once. After that every sign-in and every password change needs a code.
- Forgotten the admin password, or lost the app and the backup codes? On the server, `sudo posteulen-cli admin-reset` creates a new initial password, switches off two-factor sign-in of the admin panel and signs out all admin sessions. User data stays untouched.
- **Disk space for the database** (right below “Server der Instanz”): the database must never fill the disk completely. If no more than **3 GB** are free on its partition (the barrier), players cannot send letters or a message to the admin, open registration needs an invitation code, and everyone sees at the top of the app: “Space is running out in the owl tower …”. From **4 GB** free (the warning threshold) a note appears in the error log. Only once more than 4 GB are free again is everything as before by itself. Both values can be changed here (in half gigabytes). The server measures at most once a minute, whenever it needs to know.
- A button in the top right switches the admin panel to English.

### 3a. The bots control centre

At `https://bots.posteulen.de` you create pen friends for all players. It is completely separate from the admin panel: own address, own password, own sessions.

- **Initial password:** shown once at the end of the installation or of the first update to 0.8 (“Erstpasswort des Bots-Kontrollzentrums”). It must be changed at the first login. Later updates leave it alone. Forgotten? `sudo posteulen-cli bots-reset` (also resets two-factor sign-in of the control centre).
- **Two-factor sign-in:** at the very bottom of the overview, as in the admin panel.
- **Signed out** after 12 hours without activity; a new sign-in ends all other sessions. The control centre can be switched to English as well. The bots reply to every player in the language of their account.
- **A bot starts as an empty draft:** name (3 to 30 characters, unique, also against players), character and background (up to 16,000 characters, given to the AI), home anywhere on land in the world, owl (an own one with species, name and sex – every player gets an instance of it – or random loan owls), motivation of the owls (0.5 to 20; with 20 they manage other continents), rest with the player and whether players may also write with their own owls. Only after explicit activation does it take part; pausing stops new letters.
- **Planned events:** a time, plus a move and/or a letter to everyone (four versions: first contact and follow-up, each in German and English; up to two pictures of up to 5 MB each – they automatically lose all metadata such as camera model and location when uploaded or imported) and/or a gift (gold, an owl – one or several species, adult or as a chick, named by the player, from the standard list or from a list of names of your own, with letter texts of their own per species for two or three species; always with a letter – or – with a letter only – 1 to 10 owl biscuits, treats or mealworms for the players’ pouches). Before saving there is a preview and a test of the AI adaptation with an imagined letter of a player (sends nothing; as in real use it takes the follow-up letter and the letter of the previous event as the conversation so far). Every event shows when the first and when the last player get the owl – estimated beforehand (“approx.”), then the real times. If a player writes back, the AI adapts the next planned letter (the follow-up one) for them and knows the last 15 letters of your correspondence (older ones as a summary); only if nothing is planned for four weeks does the bot reply directly after two hours. If the AI fails, the planned letter still goes, unchanged. **Only one version filled in?** Then the control centre asks when saving whether it should be used for all four fields; with working AI access, it translates it into the other language (counts towards the bots’ daily limit). **Safety filter:** every letter of a player first goes to the AI on its own, which only removes the sentences and paragraphs about drugs, sexuality and violence; only that version is what the bot sees afterwards (also in the history). If nothing is left, it does not answer. Every filtering counts towards the daily limit of the bots; the test in the control centre filters as well.
- **Past events** are in the archive with numbers (sent, delivered, read, replies). The overview shows these numbers per bot (all time and 30 days) and a world map with all bot owls on their way – without names; a resting owl is only shown to a whole degree (about 100 km), so that no player’s home can be read from it. The map works like the one in the game (drag, mouse wheel, two fingers, buttons), fits into the window (fully zoomed out, the mouse wheel scrolls the page on), has a legend (blue circle: flying out, green square: resting, orange triangle: flying back, diamond: home) and is updated every 5 minutes. Sent events are deleted for good 36 months after sending, with their deliveries and pictures nothing else uses (the statistics per bot stay). All times in the control centre and the admin panel are in the time zone of your device.
- **Changing or deleting events that ran:** under “Past events”, the **texts, pictures and context** of an event that has already run can still be changed. This reaches only letters nobody has read yet; letters the AI had personalised are personalised again with the new text. Because that may cause many AI calls, the control centre asks for its password (and the code, if needed) once more before saving. **“Delete for good”** removes the event completely after a clear warning and entering the password once more (with the code if two-factor login is on): all its letters, bot owls still on their way or resting, the players’ replies to it and the bot’s spontaneous answers. Players’ owls carrying such a reply turn back. Gifts that have already arrived stay with the players.
- **Export and import** as a ZIP file (whole bots or single events, with pictures, without letters of players). An import only adds – it shows conflicts first and never sends anything from the past again. The format is in `SPEC.md`, Anhang S.
- **Deleting** is final and asks for the bot’s name to be typed. Players who had contact with it get a system message.
- Whoever has the password can write to everyone in the name of the bots and give away gold – so guard it well. As with the admin panel, access can additionally be limited to IP ranges with `/etc/posteulen/local/bots-*.caddy`.

### 3b. The Tor network

PostEulen can be reached as an **onion service** in parallel to the domain – the same app with the same accounts, letters and game states. The admin panel and the bots control centre each have an **onion address of their own** in the same Tor service. This is set up automatically with every installation and every update, also afterwards on older installations:

- **Tor** comes as a Debian package and runs as an instance of its own, `tor@posteulen` (configuration `/etc/tor/instances/posteulen/torrc`, written anew with every update). If PostEulen installed Tor itself, it switches off the Tor client that would otherwise run as well (`tor@default`).
- **The onion addresses never change.** Their keys live authoritatively in `/etc/posteulen/onion` (app), `/etc/posteulen/onion-admin` and `/etc/posteulen/onion-bots` and are part of every backup (`posteulen-onion-…tar.age`). Reinstalling, updates and rollbacks leave them alone; a new server gets the same address with the keys put back ([section 5](#5-backups-and-restoring)).
- **No HTTPS over Tor – on purpose:** Tor encrypts and authenticates the connection itself. The onion site therefore speaks `http://…onion` to a Caddy listener that only listens on `127.0.0.1:3005`; its API requests go to a separate, likewise local-only entrance of the backend (`127.0.0.1:3004`). The admin panel and the control centre likewise on `127.0.0.1:3006` and `3007` (API `3008` and `3009`). Your own rules in `/etc/posteulen/local/admin-*.caddy` or `bots-*.caddy` (say, an IP allow-list) apply to their onion sites too – over Tor Caddy only sees `127.0.0.1`, so an allow-list shuts Tor out. No port needs to be opened.
- **Limits without lock-outs:** over Tor the server cannot tell visitors apart. So that nobody can lock everybody else out, every sign-in over Tor needs the small proof-of-work puzzle (the device solves it by itself) instead of a shared waiting time; expensive actions of signed-in accounts count per account. Only for registration do all Tor users together count as one single IP address (at most 5 new accounts per hour for all of them together). The protection against password guessing (waiting time per name) is the same as on the clearnet; for the admin panel and the control centre failed attempts over Tor count separately, so nobody in the Tor network can block signing in on the web. On top come Tor’s own protections (a proof-of-work puzzle when busy, limits per connection).
- **One session per account** applies to the whole instance: signing in over Tor signs you out on the clearnet and vice versa.
- **No live view over Tor:** satellite pictures and height data would come from other servers. The onion site therefore keeps the strict content security policy without any exception, and the app only offers the live view when the server confirms that the request did not come through Tor (`/api/edition` → `viaTor`).
- The start page shows the link **“Tor network”** as soon as everything runs. The normal site sends the Tor Browser the `Onion-Location` hint so that it offers the onion address by itself.
- **Switching off:** in the admin panel under “Tor network (onion service)”. The switch stops Tor on the server within a few seconds (it stays off after a reboot too) and removes the link and the hint; the normal site keeps running. Switching on restores everything with the same address. The onion sites of the admin panel and the control centre each have a switch of their own there; switched off they no longer answer, and their link under “About this instance” disappears.
- **Errors** of Tor appear in the error log of the admin panel (component “Tor”); the normal site always keeps running. On the server:

  ```bash
  systemctl status tor@posteulen
  journalctl -u tor@posteulen -n 50
  sudo cat /etc/posteulen/onion/hostname      # the onion address of the app
  sudo cat /etc/posteulen/onion-admin/hostname /etc/posteulen/onion-bots/hostname
  ```

### 3c. Tor network only (without a domain)

For a server **without a domain, DNS records or a fixed IP address** – such as a VM at home or a Raspberry Pi with Debian 13 (arm64) – you install PostEulen in the Tor network only:

```bash
sudo ./posteulen/deploy/install.sh --tor-only
```

- **What is different:** no domain, no certificates, no pages on the normal web. The app, the admin panel and the bots control centre exist only at their three onion addresses (shown at the end of the installation; open them in the Tor Browser). The firewall only opens SSH – Tor makes its connections outwards by itself, so there is nothing to open on your router.
- **In the app:** no notifications (and no notes or guides about them), scattered onions instead of the world map in the background. Everything else is the same.
- **Tor is a must:** if Tor cannot be set up during installation, it stops. The admin panel has no switch to turn it off.
- **Updates** as usual with `sudo posteulen-update` (the server still needs the internet for that).
- **No switching:** a Tor-only instance cannot be switched to a domain later (nor the other way round). To change, install afresh and restore a backup – with `posteulen-onion-….tar.age` even the onion addresses stay.
- A Raspberry Pi needs at least 1 GB of RAM; the script adds a swap file for the build if needed.

### 4. Functional test

Open `https://posteulen.de` in the browser, create an account (open registration in the admin panel first or create an invitation code), sign out and sign in again. Pair with a second account (both add each other in the address book) and send a letter – without an owl of your own, the owl choice offers a loan owl of the day straight away (0.1 gold). The owl flies in real time (25 km/h times the species factor): if both live close together, it arrives within minutes, otherwise within hours. Patience is a feature here.

On the server, `sudo posteulen-cli check` shows whether the database and the secrets file belong together.

Bots control centre: sign in, create a bot, set home and owl, activate it and plan an event a few minutes ahead – shortly afterwards its owl sets off to all players.

### 5. Backups and restoring

- Every day at 02:30 UTC a systemd timer backs up the database: consistently (even while running) and encrypted with `age`. Only the public key is stored on the server for this (`/etc/posteulen/backup.pub`). Backups are deleted after 7 days – so deleted data also disappears from the backups after 7 days at the latest. Back up right now: `sudo systemctl start posteulen-backup.service`
- Private backup key: if you passed `--backup-pubkey age1…` during installation, you already have it. Otherwise the script put it into `/root/posteulen-backup-schluessel.txt`: back this file up outside the server and then delete it on the server.
- A copy of the backups belongs outside the server, e.g. fetched every day from another computer:

  ```bash
  rsync -a --delete --exclude snapshots/ root@posteulen.de:/var/backups/posteulen/ ./posteulen-backups/
  ```

  Keep them there for at most 7 days as well (`rsync --delete` takes care of that). The unencrypted snapshots in `snapshots/` stay on the server – they are only for the automatic rollback.
- Keep the secrets file and the private backup key safe and separate, once.
- Every backup consists of two databases: `posteulen-…sqlite.age` (players, letters, owls, bots) and `posteulen-panel-…db.age` (passwords, two-factor sign-in and switches of the admin panel and the control centre). Losing the second one is no drama: `sudo posteulen-cli admin-reset` and `bots-reset` give you new initial passwords.
- In addition there is `posteulen-onion-…tar.age`: the keys of the three onion addresses, encrypted with the same backup key. With them a restored server keeps its onion addresses.

**Restore A – on the same server** (e.g. after an operating mistake): continue with step 2 below. The secrets file is still there.

**Restore B – after a total failure, on a new server:** you need the three things that should be backed up outside the server: `posteulen-secrets.json`, `posteulen-backup-schluessel.txt` and a backup (`posteulen-…-taeglich.sqlite.age`, plus the matching `posteulen-onion-…-taeglich.tar.age` and `posteulen-panel-…-taeglich.db.age`). Copy everything to `/root` on the new server with scp (nobody else can read it there) and run the commands below from there. An instance in the Tor network only is restored the same way – with `--tor-only` instead of `--domain`.

1. **Before** installing, put the secrets file back. The script then takes it over (it never overwrites it) and sets the right permissions:

   ```bash
   sudo install -d -m 0700 /etc/posteulen
   sudo install -m 0600 posteulen-secrets.json /etc/posteulen/secrets.json
   ```

   Do the same with the onion keys so that the new server gets the same onion addresses (on a fresh server, install `age` first):

   ```bash
   sudo apt update && sudo apt install -y age
   sudo age --decrypt --identity posteulen-backup-schluessel.txt posteulen-onion-YYYYMMDDTHHMMSSZ-taeglich.tar.age \
        | sudo tar -x -C /etc/posteulen
   ```

   Then install as in section 2, but with the previous public backup key. It is in the key file in the line `# public key: age1…`:

   ```bash
   grep 'public key' posteulen-backup-schluessel.txt
   sudo ./posteulen/deploy/install.sh --domain posteulen.de --backup-pubkey age1…
   ```

   For a Tor-only instance: `sudo ./posteulen/deploy/install.sh --tor-only --backup-pubkey age1…`. The **first passwords** the script shows at the end only count until you restore the backup of the administration in the next step – after that your old passwords for the admin panel and the control centre apply again (forgotten? `sudo posteulen-cli admin-reset` or `bots-reset`).

   This way all future backups also stay readable with the previous key.
2. Decrypt and restore the backup. The decrypted file only ever goes to `/root`, never to `/tmp`:

   ```bash
   sudo systemctl stop posteulen
   sudo sh -c 'umask 077; age --decrypt --identity /root/posteulen-backup-schluessel.txt \
        --output /root/restore.sqlite /root/posteulen-YYYYMMDDTHHMMSSZ-taeglich.sqlite.age'
   sudo rm -f /var/lib/posteulen/posteulen.sqlite-wal /var/lib/posteulen/posteulen.sqlite-shm
   sudo install -m 0660 -o posteulen -g posteulen /root/restore.sqlite /var/lib/posteulen/posteulen.sqlite
   sudo rm /root/restore.sqlite
   ```

   With B the old access data of the administration belong to it, too (with A only if you want to turn them back as well; backups from before 3.3.5 do not have this file):

   ```bash
   sudo sh -c 'umask 077; age --decrypt --identity /root/posteulen-backup-schluessel.txt \
        --output /root/panel.sqlite /root/posteulen-panel-YYYYMMDDTHHMMSSZ-taeglich.db.age'
   sudo sh -c 'rm -f /var/lib/posteulen-panel/panel.sqlite-*'
   sudo install -m 0600 -o posteulen-panel -g posteulen-panel /root/panel.sqlite /var/lib/posteulen-panel/panel.sqlite
   sudo rm /root/panel.sqlite
   ```

   With A the backup is in `/var/backups/posteulen/`; adjust the path and delete the key from the server again afterwards.

3. Check and start (`migrate` brings both databases up to the version; if there is nothing to do, it does no harm):

   ```bash
   sudo posteulen-cli migrate
   sudo posteulen-cli check
   sudo systemctl start posteulen
   ```

   `check` reports an error if the secrets file and the database do not belong together.
4. For B: delete the key file, the secrets file and the backups in `/root` again (`sudo sh -c 'rm /root/posteulen-backup-schluessel.txt /root/posteulen-secrets.json /root/posteulen-*.age'`). Then sign in with an account and open an old letter.

Everything that happened after the backup used is lost. Users have to sign in again if their session was created after the backup. Owls that were on their way according to the backup land immediately after the start if their arrival time has already passed.

Both ways (A and B) are played through automatically in a Debian 13 VM for every version (`npm run test:vm`).

**Moving between amd64 and arm64:** the database, backups and secrets file do not depend on the processor. Moving from an Intel/AMD server to an ARM server (or the other way round) is therefore simply way B: install on the new server, then put back the secrets file, onion keys and backup as above. On request the VM test plays this through in both directions with an emulated arm64 server (`POSTEULEN_VM_ARM64=1 npm run test:vm`; because of the emulation it takes many hours).

**The bots:** The daily backup additionally puts all bots as a ZIP file into `/var/backups/posteulen/` (`posteulen-bots-…-taeglich.zip`, unencrypted, readable by root only, 7 days). It only contains settings, events and pictures of the bots, no letters of players. After restoring the database backup the bots are back anyway. To move them to another server: upload the file in the control centre under “Export and import”, or put it on the server where the service user can read it, and import it:

```bash
sudo install -m 0600 -o posteulen posteulen-bots-….zip /var/tmp/posteulen-bots.zip
sudo posteulen-cli bots-import --file /var/tmp/posteulen-bots.zip
sudo posteulen-cli bots-import --file /var/tmp/posteulen-bots.zip --apply
sudo rm /var/tmp/posteulen-bots.zip
```

(the first import command only shows what would happen). New bots arrive as drafts and must be activated once.

### 6. Updates

```bash
sudo posteulen-update --check     # shows installed and available version
sudo posteulen-update             # installs the newest version
sudo posteulen-update vX.Y.Z      # installs a particular, newer version
```

Sequence: clean up (leftovers of aborted runs, old versions) → check the new version (signature, version number – this downloads only a few kilobytes) → download just this one version → run its update steps → build (the old version keeps running meanwhile) → encrypted backup → stop the service → database migrations → switch over → set up or keep the onion service → start → functional check (including all IPv4 and IPv6 addresses and `www`, see installation) → check of the onion address. Downtime is a few minutes at most. Versions may be skipped. In the terminal a **progress bar** (“Schritt 5 von 12: Baue die neue Version …”) shows what is happening; long steps show a spinner with the elapsed time – so even on weak servers you can see that work is still going on. The same applies to the installation. Problems with Tor or DNS never trigger a rollback; they are listed at the end in the yellow box.

**Automatic updates every night:** after the daily backup (around 02:30 UTC) the server installs the updates for Debian and all packages itself (`apt-get full-upgrade`, without questions, changed configuration files stay) and for PostEulen (`posteulen-update`, with signature check and automatic rollback as by hand). The server only restarts when Debian asks for it (e.g. after a new kernel). If something fails – or the backup failed, in which case there are no updates at all – an understandable message appears in the error log of the admin panel; the result of last night is shown under “Server der Instanz”, where the automatic updates can also be switched off. A backup by hand (`sudo systemctl start posteulen-backup`) does not start any updates. To check on the server: `journalctl -u posteulen-nightly -u posteulen-autoupdate -n 100`.

**Disk space:** after an update, only what operation needs stays on the server: the running and the previous version (about 250 MB each, without image sources), no Git copy, no download cache. An aborted or failed run leaves nothing behind; otherwise the next update clears away any leftovers before building. On installations that started with a version up to 1.4.0, the first successful update to 1.4.1 also deletes the old Git copy `/opt/posteulen/repo` (often several GB) and slims down the kept versions. To have a look:

```bash
sudo du -xhd1 /opt/posteulen /var/backups/posteulen
```

Earlier versions kept their npm cache in `/root/.npm`. It is no longer used; if you keep nothing of your own there, you can delete it with `sudo rm -rf /root/.npm`.

After the first start of a new version, every existing account gets one system message that explains what is new in simple words (without a push notification). Anyone skipping versions gets the messages of all skipped versions. A fresh installation sends nothing. The texts are in `shared/src/texts/messages.ts` (German and English); every new version gets a new entry there. The message appears in the language the user currently has set.

In addition, every account gets a friendly request for a voluntary donation to the project ([ko-fi.com/posteulen](https://ko-fi.com/posteulen)) every five weeks after registration, three texts in turn. This is part of the project and the same on every instance.

**Signature check:** every version is a Git tag signed by the project maintainer. Only the newest tag with a valid signature counts as the “newest version”; `--check`, too, only shows what a version brings after checking it. `install.sh` and `posteulen-update` **always** check this signature against the keys in `deploy/allowed_signers` (for an update, the file of the installed version), and also that the name recorded in the tag is right. If the signature is invalid or missing, the script stops before anything is built. The fingerprint of the key for the official versions is:

```text
SHA256:DK6nxysu5WxUkUOh95H7zuizbvoKmk6ZGF+idXa1Mmo
```

Only for your own, deliberately unsigned builds (e.g. a fork with its own tags) can the check be switched off with `--no-verify-tags`; if you sign yourself, put your own public key into `deploy/allowed_signers` instead.

**No step back:** `posteulen-update` does not install a version older than the installed one – not even a genuinely signed one. An old tag contains gaps that have since been closed; whoever tampers with the repository could otherwise pass it off as the “newest version”. The way back is `--rollback` (see below); only if you really mean it can you force an older version with `--allow-downgrade`.

If an update goes wrong: the script automatically goes back to the previous version and restores the database snapshot taken just before. It explains what happened. Please report the error with the output of `journalctl -u posteulen -u posteulen-panel -n 100`.

Going back to the previous version afterwards (everything created since the update is lost!):

```bash
sudo posteulen-update --rollback
```

You can only ever go back to the immediately previous version – only that one is kept. Anyone going back from 1.4.1 or newer with `--rollback` to 1.4.0 or older needs the Git copy these old versions expect for the next update: run `sudo git clone <address of the repository> /opt/posteulen/repo` once beforehand.

Rollbacks leave the onion address alone. If you go back to a version without the onion service, Tor merely rests until the next update starts it again with the same address.

For the automatic rollback, an additional unencrypted snapshot is kept in `/var/backups/posteulen/snapshots` before every update (readable by root only, outside the data of the service); it is also deleted after 7 days.

### 6a. Maintenance mode

For work during which nobody should interfere (such as moving to another server), the admin panel has the card **Maintenance mode**:

- **Planning:** start (or “Start now”), end and the time of the announcement (48 hours before by default). At most 72 hours, at most 90 days ahead; a planned maintenance can be changed and cancelled, a running one extended, shortened or ended at once.
- **Announcement:** from then on everyone sees a banner in the app and in the bots control centre that cannot be closed.
- **During the maintenance:** the app and the control centre only show a notice page (help, privacy policy and legal notice stay readable), open connections are cut, only the admin panel works. The owl world rests: whatever would fall due meanwhile (landings, deliveries, events, daily gold) runs afterwards in the right order and with the original times. The days count as active days for all active players.
- **Backup:** right after cutting everyone off, `posteulen-maintenance-backup.service` makes a backup (`/var/backups/posteulen/posteulen-…-wartung.sqlite.age`); the card shows whether it worked. Check: `systemctl status posteulen-maintenance-backup.service`.
- A normal update does not need maintenance.

### 7. Logs and common errors

```bash
journalctl -u posteulen -n 100    # the players’ app
journalctl -u posteulen-panel -n 100 # admin panel and control centre
journalctl -u caddy -n 100        # web server/HTTPS
journalctl -u tor@posteulen -n 50 # Tor (onion service)
journalctl -u posteulen-stats -n 20 # measurements of the server dashboard
systemctl status posteulen posteulen-panel
```

You only ever have to start, stop and restart `posteulen`; `posteulen-panel` follows.

The logs deliberately contain no IP addresses, no names and no content. The owls keep quiet as well.

- “Geheimnis-Datei fehlt” (secrets file missing): restore the backed-up `secrets.json` ([section 5](#5-backups-and-restoring)).
- “Die Geheimnis-Datei passt nicht zu dieser Datenbank” (secrets file does not match this database): wrong `secrets.json` – restore the file that belongs to the database.
- “Migrationen stehen aus” (migrations pending): `sudo posteulen-cli migrate`
- No HTTPS certificate: check the DNS records ([section 1](#1-requirements)), then `sudo systemctl restart caddy`.
- Bots do not reply: in the admin panel under “KI-Einstellungen” (AI settings) check the active provider, key, model and “Verbindung testen” (with OpenRouter and Zero Data Retention the model needs a provider that stores nothing); the error log shows the cause. Replies are retried every 24 hours, immediately after a key has been saved. If the daily limit has been reached, the replies arrive the next day.
- Notifications do not arrive: in the app, send a test notification from the settings. The app’s help explains iPhone and Android without Google services. The server must be able to reach push services on port 443.
- Users see “Please reload”: after an update the app reloads by itself; older tabs get this request instead of an error.
- The app shows “No connection”: is the service running (`systemctl status posteulen`) and is Caddy reachable (`systemctl status caddy`)?
- Old letters are gone: that is on purpose. Letters and system messages are deleted one year after delivery, or sooner if users choose so – once a week, on Mondays at 04:00 UTC (a missed run is only made up the next Monday). Those affected get a system message saying how many letters from which chats were deleted.
- The link “Tor network” is missing on the start page: is Tor switched on in the admin panel? Is there anything about “Tor” in the error log? `systemctl status tor@posteulen` shows whether the service runs; `sudo posteulen-update` (or another run of `install.sh`) sets it up again – with the same address. Right after the first setup it can take a few minutes until the address is reachable in the Tor network.
- Tor users get “Slow down, the owls cannot keep up”: for registration and for requests without a sign-in all Tor users share one budget – that is on purpose and passes after a short while.
- “Version … could not be downloaded” or the build stops: check the free disk space (`df -h /`; an update briefly needs about 4 GB). Then simply run `sudo posteulen-update` again – it clears away the leftovers of the aborted run itself.
- “Fontconfig error: Cannot load default config file” during the build: harmless (the image library looks for a font configuration while converting the logo, which a fresh Debian does not have). PostEulen brings its own minimal configuration for the build, and the message no longer appears.

### 8. Optional

- IP allow list for the admin panel: pass `--admin-allowlist 203.0.113.7/32,2001:db8::/64` during installation or create the file `/etc/posteulen/local/admin-allowlist.caddy`:

  ```
  @nicht_erlaubt not remote_ip 203.0.113.7/32
  respond @nicht_erlaubt 403
  ```

  then: `sudo /opt/posteulen/current/deploy/configure.sh` (makes the file readable for Caddy, checks it and reloads Caddy). To see whether the lock works, open the admin panel from another address, e.g. with your phone on mobile data: it must say “403”. The rule also applies at the onion address; there Caddy only ever sees `127.0.0.1`. If the admin panel is to stay reachable through Tor, add `127.0.0.1` to the list. The rules apply in the order they are written and before everything else; settings for the whole site such as `tls` or `log` are not possible there.
- Your own ntfy server as UnifiedPush server: if you use Android without Google services and do not want a third-party push server, you can run ntfy yourself (<https://docs.ntfy.sh/install/>) and enter it as the server in the ntfy app on the phone. PostEulen needs no setting for this: it sends to any push address the browser reports (HTTPS only, no private addresses).
- Outgoing connections: the server must be able to reach push services over HTTPS (port 443) (Mozilla, Google, Apple, UnifiedPush servers), plus `api.osv.dev` once a day (can be switched off in the admin panel). The Tor service also connects to the Tor network (Tor needs no open port for incoming connections).

### 9. Privacy policy and imprint

The privacy policy (`/datenschutz`) and imprint (`/impressum`) are part of the app as standard texts of the project, in German and English. Anyone running their own instance adapts them to their own operation and is responsible for them. The texts are in `shared/src/texts/legal.ts` (German) and `shared/src/texts/legal-en.ts` (English): change them in your own repository, commit, tag a new version and install it with `sudo posteulen-update`. (Files changed directly on the server are overwritten by the next update.)

If you use the bots, letters to bots are transferred to the active AI provider (OpenAI or OpenRouter). You may need to conclude its data processing terms (Data Processing Addendum) for this. The privacy policy of the app names both providers and the voluntary error reports.

### Appendix: Local development

Requirement: Node.js 26 (e.g. from <https://deb.nodesource.com> or <https://nodejs.org>). For `npm test` also `shellcheck` (`sudo apt install shellcheck`) and once `npx playwright install --with-deps chromium webkit`; for `npm run test:vm` QEMU with KVM and `xorriso` (`sudo apt install qemu-system-x86 qemu-utils xorriso`).

| Command | Effect |
|---|---|
| `npm start` | installs dependencies, builds and starts locally: app <http://localhost:8080>, admin <http://localhost:8081> (initial admin password: `data/admin-erstpasswort.txt`), bots control centre <http://localhost:8082> (initial password: `data/bots-erstpasswort.txt`; open registration with `POSTEULEN_PREVIEW_REGISTRATION=open npm start`) |
| `npm run dev` | development mode with automatic reloading (port 5173/5174) |
| `npm test` | all checks and tests |
| `npm run test:vm` | installation and update test in a Debian 13 VM (QEMU/KVM); removes its run folder in `~/.cache/posteulen-vm` afterwards |

Further reading (in German): [SPEC.md](SPEC.md) (full specification with core rules, reading map and technical appendix L), [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) (decision log, appendix N of the SPEC), [PROMPT.md](PROMPT.md) (build brief for coding agents), [CHANGELOG.md](CHANGELOG.md) (all versions with notes for operators), [audits/](audits/) (external audit reports), [DEPENDENCIES.md](DEPENDENCIES.md) (dependencies with licences).

## Standing on the shoulders of giants

PostEulen is a small project. Almost everything it can do rests on mature free software and open data that others build and maintain with great care – PostEulen merely puts them together. A big thank-you to everyone who works on them, especially:

- **[Debian](https://www.debian.org) and [Linux](https://kernel.org)** – the foundation of every PostEulen server, including the security updates.
- **[Node.js](https://nodejs.org)** with its built-in **[SQLite](https://sqlite.org)** – runs the server and keeps all data in a single file.
- **[Fastify](https://fastify.dev)** – the framework of the server interfaces.
- **[Svelte](https://svelte.dev) and [Vite](https://vite.dev)** – the interface of the app, admin panel and control centre, and the tool that builds it.
- **[Caddy](https://caddyserver.com) with [Let’s Encrypt](https://letsencrypt.org)** – the web server in front of everything, which fetches and renews the HTTPS certificates by itself.
- **[Tor](https://www.torproject.org)** – the onion service for everyone who wants to write anonymously.
- **[libsodium](https://libsodium.org), [OPAQUE](https://github.com/serenity-kit/opaque) (opaque-ke) and [HPKE](https://github.com/dajiaji/hpke-js)** – the end-to-end encryption and the sign-in in which the password never leaves the browser.
- **[web-push](https://github.com/web-push-libs/web-push)** – notifications without the app stores' push services.
- **[ALTCHA](https://altcha.org)** – protection against mass registrations without tracking.
- **[sharp](https://sharp.pixelplumbing.com) with libvips** – turns the painted owl pictures into handy images for every device.
- **[three.js](https://threejs.org)** – the 3D live view.
- **[Natural Earth](https://www.naturalearthdata.com) and [GeoNames](https://www.geonames.org)** – countries, coasts and places of the game map and the home search.
- **[BKG](https://www.bkg.bund.de) and [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)** – aerial pictures and elevations for the live view.
- **the [tz database](https://www.iana.org/time-zones)** – so that every owl knows when it is night where you live.
- **[SecLists](https://github.com/danielmiessler/SecLists)** – the list of everyday passwords that PostEulen refuses.
- **the fonts [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/), [Cinzel Decorative](https://github.com/NDISCOVER/Cinzel), [Dancing Script](https://github.com/googlefonts/DancingScript), [Playwrite DE VA](https://github.com/TypeTogether/Playwrite) and [EB Garamond](https://github.com/octaviopardo/EBGaramond12)** – easy to read, with a touch of parchment.
- **[age](https://age-encryption.org)** – the encrypted backups.
- **[OpenSSH](https://www.openssh.com), [ufw](https://launchpad.net/ufw) and [nftables](https://netfilter.org)** – access to and firewall of the server.
- **[Vitest](https://vitest.dev), [Playwright](https://playwright.dev), [axe-core](https://github.com/dequelabs/axe-core), [ESLint](https://eslint.org), [Prettier](https://prettier.io), [ShellCheck](https://www.shellcheck.net) and [QEMU](https://www.qemu.org)** – the tests that check everything before every version.

All packages with version and licence are listed in [DEPENDENCIES.md](DEPENDENCIES.md) (in German). Thank you!

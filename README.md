# Aftrap '94

Een voetbalmanager in de browser, in de geest van *On the Ball: League Edition* (Ascon, 1993/94, in Duitsland *Anstoss*). Alle code, beelden, teksten en geluiden zijn nieuw gemaakt. Clubs en spelers zijn verzonnen, en in het spel aan te passen.

## Wat zit erin

- Eredivisie en Eerste Divisie met promotie en degradatie, een bekertoernooi en een Europese beker over twee duels
- Wedstrijden met tekstcommentaar, scènes in 3D met een geschilderd uiterlijk, fluitsignalen en publiek
- Peptalk voor de wedstrijd en in de rust, met spelers die er elk anders op reageren
- Vaardigheid van 1 tot 10 en vorm van 1 tot 20, plus conditie, moraal en karakter
- Weektraining, ook voor hoekschoppen, vrije trappen, strafschoppen en de buitenspelval
- Onderhandelen over transfers, contracten en sponsors
- Stadion, toegangsprijzen, leningen, voorvallen, ontslag en overstappen naar een andere club
- 2 punten voor een overwinning, zoals in 1994, of 3
- Accounts met elk drie eigen spellen, of spelen als gast in de eigen browser

## Op Vercel zetten

1. Ga in Vercel naar **Add New > Project** en importeer deze repository. De standaardinstellingen kloppen.
2. Open in het project **Storage**, kies **Neon (Postgres)** en koppel de database aan het project. Vercel vult `DATABASE_URL` zelf in.
3. Wil je niet dat iedereen een account kan maken? Zet dan bij **Settings > Environment Variables** een eigen `INVITE_CODE`.
4. Voor **Wachtwoord vergeten?** moet het spel e-mail kunnen versturen. Zet bij dezelfde instellingen `MAIL_USER` (een Gmail-adres) en `MAIL_PASSWORD` (een [app-wachtwoord](https://myaccount.google.com/apppasswords) van dat adres). Een andere aanbieder kan ook: zie `.env.example`.
5. Start een nieuwe deployment, zodat de instellingen worden gebruikt.

De tabellen worden bij het eerste gebruik aangemaakt. Zonder database werkt het spel ook, maar dan alleen als gast.

## Zelf draaien

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # regels, en seizoenen die de balans bewaken
```

Voor accounts op je eigen computer kopieer je `.env.example` naar `.env.local` en vul je `DATABASE_URL` in.

## Stem en stadiongeluid maken

De verslaggever en het stadion zijn vooraf gemaakt met ElevenLabs. Tijdens het spelen wordt ElevenLabs nooit aangeroepen. Ontbreekt een opname, dan maakt het spel zelf geluid met WebAudio.

1. Zet `ELEVENLABS_API_KEY` en `ELEVENLABS_VOICE_ID` in `.env.local`. Git negeert dat bestand. Zet de sleutel niet in Vercel.
2. `npm run geluid -- --dry-run` toont wat het kost, `npm run geluid -- --proef` maakt 5 zinnen en 3 effecten, `npm run geluid` maakt de rest.
3. Luister op `/audio/luister.html`. Klinkt iets niet goed? `npm run geluid -- --alleen naast-2`.

De zinnen staan in `tools/audio/regels.json`, de prompts in `tools/audio/effecten.json`.

## Hoe het in elkaar zit

| Map | Inhoud |
| --- | --- |
| `src/engine` | De spelregels. Zuivere TypeScript zonder browser, met een eigen dobbelsteen: zelfde begin, zelfde uitkomst |
| `src/client/sound` | De verslaggever: wanneer hij praat, en het laden en mengen van opnames |
| `src/client` | Geluid met WebAudio, bewaren, en 2D-beeld als reserve |
| `src/client/three` | Het stadion, de spelers, de camera's en het schilderfilter |
| `public/art` | Achtergronden, het spelersmodel en de bewegingen |
| `tools/art` | De Blender- en Python-scripts waarmee die zijn gemaakt. De paden erin zijn die van de oorspronkelijke werkmap |
| `src/components` | De schermen |
| `src/app/api` | Inloggen en spellen bewaren |

Wachtwoorden worden met scrypt versleuteld. Een spel heeft een volgnummer, zodat twee apparaten elkaars voortgang niet overschrijven.

## Bronnen

- Lichaam van de spelers: [MakeHuman](http://www.makehumancommunity.org), vrijgegeven onder CC0.
- Bewegingen (lopen, trappen, springen): [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), vrij te gebruiken. De data is verkregen van mocap.cs.cmu.edu; de database is gemaakt met steun van NSF EIA-0196217. BVH-omzetting door Bruce Hahne.
- 3D in de browser: [three.js](https://threejs.org), MIT.
- Kantoor, kleedkamer, klembord, stadion en tenues zijn eigen werk.

## Nog te bouwen: samen online

De motor kent al een lijst van managers en draait ook op een server. Voor een gezamenlijke competitie zijn nog nodig:

- een competitie in de database, met een uitnodiging per speler
- acties (opstelling, training, bod) die de server controleert en uitvoert
- een speelronde die begint als iedereen klaar is, of als de tijd om is
- een wedstrijd tussen twee mensen, waarin beiden kunnen wisselen

Het seizoenseinde en het overstappen naar een andere club gaan nu nog uit van één manager per spel.

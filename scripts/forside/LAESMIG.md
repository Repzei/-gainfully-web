# Forsiden

Kilderne til gainfully.app's forside på 6 sprog. Siderne er færdige, statiske filer; ret aldrig i dem.

- `tekster.mjs`: al tekst, priser og links pr. sprog
- `stil.css`, `forside.js` (bevægelse og scroll), `tre.js` (de dele af three.js, der bruges)
- `build.mjs`: `node build.mjs live` bygger de rigtige forsider på 6 sprog (live siden 22/12-2026). `node build.mjs ny` bygger en skjult testudgave på `/ny/` til større ændringer; slet den igen bagefter. Testene bruger de rigtige forsider, medmindre `SIDE`/`BASE` er sat. Den gamle forside ligger i git-mærket `gammel-forside`
- `telefon.mjs`: stillbilleder af telefonen, der vises, til 3D er klar (kør igen, hvis skærmoptagelser eller pose 1 ændres, og byg derefter igen)
- `maaling.sql`: optælling uden cookies. Slukkes med `COUNT = null` i `build.mjs`
- `test/`: `sprog`, `rul`, `pil`, `interaktion`, `net`, `fps` (kræver en lokal server på port 8811 og Playwright i `hero-prototype`)

Billeder, film og appens skærmoptagelser ligger i `/forside/` og laves i `hero-prototype` (`render/alt.sh`, `render/pak.sh`, `capture/alle.sh`).
Kom i gang: `npm install`, derefter `node build.mjs ny`.

## Bevægelserne og valideringen
- `skaerm.js`: telefonens skærm. Fire stillbilleder pr. sprog og tema (`forside/skaerm/<sprog>-<tema>[-1..3][-hd]`), al bevægelse tegnes live. Billederne laves af `hero-prototype/render/skaerm.py` ud fra optagelserne.
- `skive.js`: skiven og grebet på Android uden videoafspiller. Data laves af `hero-prototype/render/skive.mjs`. iPhone og pc bruger filmene.
- **Kør altid `node test/valider.mjs 3` før en udgivelse** (serv på 8811, eller `SIDE=<adresse>`). Den optager skærmen på fire enheder og sammenligner hvert billede med renderingerne: spring i fluebenene, spøgelser, gentagelser, video på Android og vild scroll.
- `node test/uheld.mjs`: langsomt net, manglende filer, tabt grafik, rotation, temaskift og glemt adgangskode. Kør den også før en udgivelse.
- `node test/safari.mjs`: Safaris motor (WebKit): dobbelte hentninger, forsinket og manglende film, stroembesparelse, svirp, Safaris bjælker (`svh` mindre end skærmen) og reduceret bevægelse. `MOTOR=webkit node test/sprog.mjs` og `MOTOR=webkit node test/uheld.mjs` kører de andre i samme motor. Første gang: `npx playwright install webkit` i `hero-prototype`.

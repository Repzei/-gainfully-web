# Forsiden

Kilderne til gainfully.app's forside på 6 sprog. Siderne er færdige, statiske filer; ret aldrig i dem.

- `tekster.mjs`: al tekst, priser og links pr. sprog
- `stil.css`, `forside.js` (bevægelse og scroll), `tre.js` (de dele af three.js, der bruges)
- `build.mjs`: `node build.mjs ny` bygger testsiden `/ny/`; `node build.mjs live` bygger de rigtige forsider
- `telefon.mjs`: stillbilleder af telefonen, der vises, til 3D er klar (kør igen, hvis skærmoptagelser eller pose 1 ændres, og byg derefter igen)
- `maaling.sql`: optælling uden cookies. Slukkes med `COUNT = null` i `build.mjs`
- `test/`: `sprog`, `rul`, `pil`, `interaktion`, `net`, `fps` (kræver en lokal server på port 8811 og Playwright i `hero-prototype`)

Billeder, film og appens skærmoptagelser ligger i `/forside/` og laves i `hero-prototype` (`render/alt.sh`, `render/pak.sh`, `capture/alle.sh`).
Kom i gang: `npm install`, derefter `node build.mjs ny`.

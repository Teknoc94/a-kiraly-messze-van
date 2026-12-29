# A király messze van · The King Is Far Away

**▶ Játék / Play: https://teknoc94.github.io/a-kiraly-messze-van/**

![A térkép 1240 őszén / The map in autumn 1240](web/public/elonezet.jpg)

**Magyarul.** IV. Béla vagy, 1238-ban. Három éved van felkészülni, aztán jön a tatár. Utána fel kell építened, ami maradt. Körökre osztott stratégiai játék, böngészőben, telepítés nélkül. Asztali gépre készült, Chrome-ban és Safari motorjával próbáltuk; telefonra nem.

**In English.** You are King Béla IV of Hungary in 1238. You have three years to prepare before the Mongols come. Afterwards you rebuild what is left. A turn-based strategy game that runs in the browser, nothing to install. Click *Play in English* on the title screen; the introduction is narrated in Hungarian with English subtitles. Made for desktop computers; tested in Chrome and with Safari’s engine, not on phones.

## Mi igaz belőle? / What is true?
A valós személyek, helyek és események forrásai a `kutatas/` mappában vannak. A párbeszédek, a létszámok és a számok nagy része játékrajz; ez ott is, a játékban is ki van írva. / Sources for real people, places and events are in `kutatas/` (in Hungarian). Dialogue, army sizes and most numbers are invented for the game and marked as such.

## Futtatás / Running it
```
npm ci --ignore-scripts
npm run build
npm run kiszolgal   # http://localhost:5218
npm run ellenoriz   # típusok és tesztek / types and tests
```

## Licenc / Licence
- Kód / Code: **AGPL-3.0-only** (`LICENSE`). A csataszámítás a [Realms in Embers](https://github.com/michael-chipmates/realms-in-embers) motorjára épül / the battle engine builds on it (`THIRD_PARTY.md`).
- Képek, zenék, 3D-modellek, betűk / Images, music, 3D models, fonts: saját licencük alatt, tételesen / each under its own licence: `LICENCEK.md`, `CREDITS.md`.

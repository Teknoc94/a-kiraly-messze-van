# Kész 3D-források a csatához (2026. december 29.)
| Forrás | Amit ténylegesen használunk | Licenc |
|---|---|---|
| 0ad/0ad | ló és lovas mozgásai, lovak, híd, szekér, fák, nád, talaj, víz, por, füst, láng | CC BY-SA 3.0 |
| 0ADMods/terra_magna | tatár testek, ruhák, sisakok, íj, tegez, kis pajzs (hsziungnu) | CC BY-SA 3.0 |
| 0ADMods/millenniumad | láncpáncél, láncsuklya, orrvédős rusz és északi sisakok, bizánci nyereg, mandulapajzs, lándzsa, kard | CC BY-SA 3.0 |
| 0ADMods/delenda_est | láncpáncél-textúrák | CC BY-SA 3.0 (`Contributors and License.txt`), zenéje tilos |
| @three.ez/instanced-mesh | sokszorozás, távoli egyszerűsítés, árnyék | MIT |

Mit melyikhez rakunk: `scripts/modellek/szereplok.json` (az eredeti `art/actors` XML-ekből).

## Mit hagytunk ki, mert nem 1241-be való
Taréjos és tollas sisak, pikkelyes lópáncél, pteruges (szíjszoknya), rojtos római nyeregtakaró, kerek Karoling-pajzs, brossos köpeny.

## Hol találgatunk a viseletben (nem forrásolt!)
- **Tatárok:** a modellek hsziungnu harcosok, több mint ezer évvel korábbiak. A prém, a bőrsapka, a lamella és az összetett íj közel áll ahhoz, amit a mongolokról tudunk, de a szabás és a minták nem 13. századiak.
- **Magyarok:** Karoling és bizánci darabokból állnak, 9–11. századi formák. 1241-ben az élvonalban már zárt vagy lapos tetejű sisak is lehetett: ilyen szabad modellt nem találtunk. A pajzsok egyszínűek, címer nincs rajtuk, mert igazolt címerünk nincs hozzájuk.
- **Nyereg van, kengyel nincs.** A tatárok nyerge egyszerű bőrnyereg-modell, a bőr textúráját mi választottuk; a magyaroké bizánci páncélos lovasé. Kengyelmodell egyik jóváhagyott forrásban sincs, pedig 1241-ben mindkét fél használta: ez hiány.
- **Sisakok:** rusz és északi, orrvédős formák, 10–11. századiak. 1241-ben még előfordulhattak, de ez a mi feltevésünk, forrásunk nincs rá.
- **Lovak:** a tatár ló a valóságban kisebb és zömökebb volt. Csak kissé kicsinyítettük.
- **Pajzs a nyilazó tatárok karján:** az eredeti modell része, bizonytalan.
- **A híd** alakja, hossza ismeretlen. **A színlelt futás** általános tatár harcmód; hogy a hídnál így történt, nem állítjuk.

## A térkép fái, falvai, talaja
- Fák, nád, talaj: 0 A.D. Falusi házak, templomok: Millennium A.D. `caro_*` (Karoling) és `norse_*` (északi) modellek. **A magyar falvakhoz ez találgatás:** 13. századi magyar falusi házról kész, szabad modellt nem találtunk. A házak kicsik, közelről nem látszanak.
- A 34 000 fa a kész modellek képe a játék kameraállásából, a saját felületi irányukkal (`scripts/modellek/novenyek.mjs`). Az ötlet ismert módszer (impostor), a kód a miénk.
- Megnézett, de be nem épített GitHub-forrás: `dgreenheck/ez-tree` (számolt fák; a leírása szerint MIT), `nwpointer/three-landscape` (a kód MIT, a textúrái nem szabadok).

## A mozgásról
Az `attack_ranged_back.dae` nem hátrafelé lövés: a katona a háti tegezből húz nyilat, és előre lő. A hátrafelé nyilazás az `attack_ranged_hip.dae`-ből készül, a felsőtest elfordításával (`hatrafele` az `ossze.js`-ben).

## Yuka
Nincs beépítve. 400 lovas mozgása a saját, rövid csapatmozgatóval kb. 0,5 ezredmásodperc képkockánként; a Yukától itt nem várunk látható hasznot. Összehasonlító próba nem készült.

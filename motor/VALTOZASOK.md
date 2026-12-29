# Mit változtattunk az átvett motoron

Elv: az eredeti szabályok forgatókönyv nélkül változatlanok, ezért az eredeti tesztek és a rögzített lenyomatok tovább érvényesek.

## Kihagyott eredeti tesztek
| Teszt | Miért |
|---|---|
| `saves.test.ts` | az eredeti felület mentési rétegét (`ui/saves.ts`) vizsgálja, azt nem vettük át; a motor mentését a saját tesztünk nézi |
| `site.test.ts`, `heraldry.test.ts` | az eredeti weboldalt és címerrajzolót vizsgálják |
| `doc-gates.test.ts` | az eredeti leírófájlokat vizsgálja |

## Amit a motorhoz hozzáadtunk (mind csak a `state.k1241` kampányban él)
| Fájl | Mi |
|---|---|
| `engine/types.ts` | `vassal` viszony, három új csapat, a kampány állapota és lépései |
| `engine/content/units.ts` | lovasíjász, nehézlovas, számszeríjász (`recruit: null`: az eredeti játékban nem jelennek meg) |
| `engine/combat.ts` | `mezeiCsata`, `mezeiEsely`: az eredeti csataszámítás foglalás és hősök nélkül |
| `engine/actions.ts` | egyetlen bekötés: a kampány lépései ugyanazon a kapun és naplón mennek át |
| `k1241/` | **saját kód**: tábla, körök menete, urak, ostrom, élelem, a tatár viselkedése, jelenetek |

A kampány nem használja az eredeti gépi ellenfelet, gazdaságot, diplomáciát és kör végét.

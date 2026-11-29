# sampling.md — Tynysh (MedTech)

mode: lite (user-selected; framing + designer + typography only, no confirmation pauses)
invoked: 2026-11-29
brief-ref: PDF "4 идеи сайтов для хакатонов" §4 Tynysh; PRODUCT.md

---

## Framing VS

### Candidate pool (40 generated to pole quotas)

Per-pole counts: period 5 · practitioner 5 · subcultural 4 · spatial 4 · cross-cultural 4 · material 4 · brief-canon 4 · sensory 3 · domestic 3 · vernacular 2 · scientific 2 (cap held) = 40.

| idx | pole | framing | brief-fitness note |
|---|---|---|---|
| 0 | period | 1978 Soviet Kazakh ‘Балдырған’ children's magazine two-colour offset spreads | PASS — local, child-facing without pity; two-colour = low load |
| 1 | period | 1964 Tokyo Olympic pictogram sheets read as a calm wayfinding grammar | PASS — non-verbal pictograms map to SOS card |
| 2 | period | 1990s Almaty bus-ticket stubs and talon booklets on coloured newsprint | PASS — local material, tear-off logic |
| 3 | period | 1972 Scandinavian ‘Ikea-for-kids’ assembly booklets: wordless stepwise instruction | PASS — wordless steps = de-escalation script |
| 4 | period | 1983 Casio pocket-LCD calculator manuals with segmented numerals | FAIL — drifts into instrument pole |
| 5 | practitioner | Abdulkhak Isabaev-era Kazakh textile painter's palette logic (felt, wool, indigo) | PASS — regional colour fields |
| 6 | practitioner | Tove Jansson's Moomin valley maps: weather as safe/unsafe zones | PASS — map of quiet zones as weather |
| 7 | practitioner | Agnès Varda's beach-installation softness: personal archive as public space | PASS — doctor report as personal archive |
| 8 | practitioner | Kenya Hara ‘White’: emptiness as the active ingredient | PASS — quiet as product, risks generic minimal |
| 9 | practitioner | Bruno Munari's ‘Libri illeggibili’: touchable pages that communicate without words | PASS — tactile, non-verbal |
| 10 | subcultural | Kazakh aitys poetry-duel stage: two voices, call and response | PASS — parent ↔ app dialogue |
| 11 | subcultural | Deaf community visual-vernacular: high-contrast hand signal posters | PASS — non-verbal communication |
| 12 | subcultural | Long-distance trucker CB-radio log culture: terse status calls | PASS — terse events feed |
| 13 | subcultural | Mountain-hut refuge signage on Big Almaty trails: shelter distance and altitude | PASS — nearest quiet place as refuge |
| 14 | spatial | The yurt's shanyrak: a single circular opening that regulates light and air | PASS — bucket as shanyrak aperture; regulates load |
| 15 | spatial | Hospital sensory-room (Snoezelen) interiors: dimmable, padded, one light source | PASS — but close to clinical |
| 16 | spatial | Japanese tea-house nijiriguchi crawl door: deliberate threshold to calm | PASS — threshold before warning |
| 17 | spatial | Astana metro-less city underpasses: humming tiled corridors and refuge niches | PASS — urban refuge |
| 18 | cross-cultural | Kazakh ‘tus kiiz’ felt wall-hangings: bounded field, border, central medallion | PASS — bounded bucket field |
| 19 | cross-cultural | Persian miniature garden plans: walled paradise grid of water channels | PASS — quiet zones as walled garden |
| 20 | cross-cultural | Japanese weather-forecast ‘tenki’ symbols on NHK broadcast | PASS — forecast logic |
| 21 | cross-cultural | Korean bojagi patchwork: many small cloths stitched into calm order | PASS — events as patches |
| 22 | material | Hand-felted wool (kiiz) compressing fibres under steady pressure | PASS — bucket fills like felt densifying |
| 23 | material | Risograph two-ink overprint on uncoated recycled stock | PASS — but generic indie |
| 24 | material | Medication blister pack: one pocket per moment, pressed out in order | FAIL — reads clinical, stigma |
| 25 | material | Frosted glass sauna-door etching: light without glare | PASS — diffused light = low load |
| 26 | brief-canon | Calm-tech mindful wellness app, approached literally as breath and tide | PASS — canon engaged, risk cliché |
| 27 | brief-canon | Paediatric clinic picture-schedule (PECS cards) taken seriously as visual language | PASS — real ASD tool |
| 28 | brief-canon | Weather forecast for one child's nervous system | PASS — clear metaphor |
| 29 | brief-canon | The parent's paper diary of episodes, upgraded but still in their handwriting | PASS — honest continuity |
| 30 | sensory | Sound of a room going quiet: decibels as visible thickness of air | PASS — noise visible |
| 31 | sensory | Temperature of a cup of tea cooling: load rising and decaying with time | PASS — decay formula embodied |
| 32 | sensory | Weight of a backpack being filled and emptied through the day | PASS — bucket as carried weight |
| 33 | domestic | Kazakh dastarkhan setting order: what comes first, what comes last | PASS — order-of-operations script |
| 34 | domestic | Fridge-door family schedule: magnets, colour per child, wiped weekly | PASS — family ritual |
| 35 | domestic | Bedtime routine cards hung by the door, flipped one by one | PASS — de-escalation steps |
| 36 | vernacular | Hand-painted ‘ТИХО’ / ‘Тыныштық сақтаңыз’ signs in polyclinic corridors | PASS — local, wry |
| 37 | vernacular | Bazaar scale price-cards chalked on cardboard | FAIL — off-brief commerce |
| 38 | scientific | Seismograph drum slowly inked: tremors before the quake | PASS — precursor logic (cap 1/2) |
| 39 | scientific | Tide gauge station board at the Caspian port of Aktau | PASS — rising level (cap 2/2) |

### Brief-fitness gate
Marketing-director filter: FAIL idx 4 (instrument creep), 24 (clinical stigma), 37 (off-brief). Survivors: 37 candidates. Survivor list (pool index → survivor index) in order: all idx except 4, 24, 37.

### Bash ms-sample
```bash
python3 -c "import random,time,sys; n,k=int(sys.argv[1]),int(sys.argv[2]); s=int(time.time()*1000); print(f'SEED={s}'); print(f'PICKS={sorted(random.Random(s).sample(range(n),k))}')" 37 1
```
**stdout:**
```
SEED=1795933487640
PICKS=[31]
```
**resolved pick:** survivor 31 → pool idx 33 → domestic/ritual → *Kazakh dastarkhan setting order: what comes first, what comes last*
**user action:** none (lite, no pauses)
**final accepted:** Kazakh dastarkhan setting order (domestic/ritual)

Justification: the dastarkhan is a household ritual every Kazakh-speaking parent knows: a cloth laid in a fixed order, the host anticipating the guest's needs before they ask. That is exactly Tynysh's job — anticipate the child's load before it spills — and it gives the page grammar an order of operations (now → why → what to do → the rest of the day) instead of a dashboard grid. Hospitality, not pity; local, not clinical.

---

## Designer VS (conditioned on dastarkhan framing)

| # | discipline | slot | practitioner | fitness |
|---|---|---|---|---|
| 0 | graphic | fit | Ikko Tanaka (Nihon Buyo poster; food & ritual geometry) | PASS — ritual order as flat geometry |
| 1 | graphic | noncanon | Reza Abedini (Persian-Latin bilingual posters) | PASS — bilingual KZ/RU type layering |
| 2 | type | fit | Maria Doreuli (Contrast Foundry; Cyrillic specialist) | PASS — Cyrillic incl. Kazakh glyphs |
| 3 | type | noncanon | Nadine Chahine (Arabic/Latin harmonisation) | PASS — multi-script balance |
| 4 | industrial | fit | Naoto Fukasawa (Without Thought; MUJI CD player) | PASS — objects that disappear into ritual |
| 5 | industrial | noncanon | Patricia Urquiola (Fjord, textile-softened furniture) | PASS — softness, textile |
| 6 | architecture | fit | Balkrishna Doshi (Sangath; thresholds, shade) | PASS — shaded sequence of rooms |
| 7 | architecture | noncanon | Francis Kéré (Gando school; climate-calm rooms) | PASS — calm rooms for children |
| 8 | fine art | fit | Agnes Martin (grids of quiet) | PASS — quiet grid, risks cold |
| 9 | fine art | noncanon | Saule Suleimenova (Kazakh painter; cellophane-bag paintings of everyday Almaty) | PASS — local everyday material |
| 10 | photography | fit | Rinko Kawauchi (Utatane; soft domestic light) | PASS — domestic softness |
| 11 | photography | noncanon | Almagul Menlibayeva (Kazakh steppe photography/video) | PASS — steppe light, Kazakh women |
| 12 | fashion | fit | Issey Miyake (Pleats Please; body-comfortable) | PASS — comfort as form |
| 13 | fashion | noncanon | Aida Kaumenova (Kazakh couture with felt/ornament) | PASS — ornament carried carefully |
| 14 | film | fit | Abbas Kiarostami (Where Is the Friend's House; child's patient journey) | PASS — child's view, patience |
| 15 | film | noncanon | Adilkhan Yerzhanov (The Owners; Kazakh tragicomic framing) | FAIL → too dark for calm product. Replacement 15a: Sergey Dvortsevoy (Tulpan; yurt domestic life) PASS |
| 16 | digital | fit | Frank Chimero (The Shape of Design; calm web) | PASS — calm web craft |
| 17 | digital | noncanon | Devine Lu Linvega (Hundred Rabbits; low-power, offline-first tools) | PASS — offline/on-device ethic |
| 18 | craft | fit | Kazakh syrmak felt-rug makers (counter-change ornament) — named: Gulnar Bekbolatova (master of syrmak, Shymkent) | PASS — counter-change pattern = calm/alert duality |
| 19 | craft | noncanon | Sheila Hicks (woven minimes) | PASS — fibre bundles, tactile colour |

Designer fitness rounds: Round 1 19/20 PASS; idx 15 replaced → PASS. 20/20.

### Bash ms-sample
```bash
python3 -c "..." 20 1
```
**stdout:**
```
SEED=1795933512986
PICKS=[7]
```
**resolved pick:** idx 7 → architecture / noncanon → **Francis Kéré** (Gando Primary School, Burkina Faso, 2001; Serpentine Pavilion 2017)
**final accepted:** Francis Kéré

Justification: Kéré builds calm rooms for children out of what is locally at hand, and his signature move — the double roof that lets accumulated heat escape before it reaches the room — is literally Tynysh's bucket with decay. Under the dastarkhan framing his voice brings community, shade, filtered light and festive indigo (Serpentine canopy), not clinical white.

---

## Typography VS (conditioned on dastarkhan × Kéré)

Hard filter applied before pooling (brief requirement, not taste): every face must cover Kazakh Cyrillic Ә Ғ Қ Ң Ө Ұ Ү Һ І and be OFL/web-licensable. Verified with fontTools against @fontsource 400 files. Removed for missing Kazakh glyphs: Unbounded, Tenor Sans, Martian Mono (replaced in band). Impeccable training-default list excluded at generation.

| idx | typeface — role | band |
|---|---|---|
| 0 | Golos Text — body | canonical |
| 1 | PT Serif — body | canonical |
| 2 | Commissioner — body | canonical |
| 3 | Rubik — display | mid |
| 4 | Geologica — display | mid |
| 5 | Onest — body | mid |
| 6 | Literata — body | mid |
| 7 | Ysabeau Office — body | mid |
| 8 | Alegreya Sans — body | mid |
| 9 | Brygada 1918 — display | long-tail |
| 10 | Piazzolla — body | long-tail |
| 11 | Kurale — display | long-tail |
| 12 | Yeseva One — display | long-tail |
| 13 | Ubuntu Sans Mono — mono | long-tail |
| 14 | Gabriela — display | long-tail |

ms-sample (k):
```
SEED_K=1795933576908
K=3
```
ms-sample (picks):
```
SEED=1795933578783
PICKS=[6, 8, 11]
```
chosen typefaces: **Kurale** (display: brand, bucket numeral, headings — Eduardo Tunni's sturdy calligraphic serif with real Cyrillic warmth, like embroidered lettering on a dastarkhan border), **Alegreya Sans** (UI/body: humanist, calligraphic stroke, calm at small sizes, operate surfaces), **Literata** (reading: XAI explanations, doctor report, de-escalation scripts — long-form legibility).

---
name: Tynysh
world: dastarkhan × Kéré (inhabited-design lite: framing SEED=1795933487640, designer SEED=1795933512986, type SEED=1795933578783)
---

# Design system — Tynysh

## Thesis
The day laid out like a dastarkhan: what the guest needs now, then why, then what to do, then the rest. Every screen reads top-to-bottom in that order. No grids of equal stat cards, no pity-pastel health look.

## Physical scene
A parent in a fluorescent-lit mall or outdoors, phone in one hand, child's hand in the other → light ground by default; an evening dark theme follows `prefers-color-scheme`.

## Colour (Committed strategy)
| Token | Value | Role |
|---|---|---|
| `--indigo-700` | `oklch(0.36 0.155 272)` | The cloth: one flat field per screen (hero, Today "now" band, footer). Never a gradient. |
| `--ground` | `oklch(0.982 0.005 262)` | Cool lime-washed white. Not cream. |
| `--plate` | `oklch(0.995 0.002 262)` | "Dishes" on the ground: panels, forms. |
| `--calm` | `oklch(0.6 0.07 165)` | Eucalyptus. Bucket < 40, quiet places, "what helped". |
| `--rising` | `oklch(0.78 0.13 78)` | Sorghum ochre. Bucket 40–69. |
| `--warning` | `oklch(0.6 0.155 40)` | Laterite. Warning ≥ 70 or forecast overload, SOS. Only for these. |
| `--brand-ink` | indigo-700 / indigo-200 dark | Logo, active navigation. |

Ornament: `--shade-stripes` (thin vertical stripes, eucalyptus-pole shade) on the cloth only; a woven hem (`border-image`) where the cloth meets the ground.

## Type
- **Kurale** — the voice: headings, the bucket numeral, logo.
- **Alegreya Sans** — operating: UI, labels, buttons (base 18px; humanist, small x-height).
- **Literata** — reading: XAI reasons, scripts, honesty notes, help.
All three cover Kazakh Cyrillic (Ә Ғ Қ Ң Ө Ұ Ү Һ І), verified with fontTools. Scale: 13 / 15 / 18 / 21 / 27 / clamp 30–42 / clamp 38–66 / numeral clamp 76–132. Tabular numerals via `.num`.

## Components
- **Vessel** (`components/Vessel.tsx`): the bucket under a lifted roof (Kéré, Gando school). Fill rises with load; heat lines escape through the roof gap at the decay rate. Marks at 70 and 85.
- **DayCurve**: the day's bucket as an area chart, warning line dashed, doubles as the playback scrubber (range input overlay).
- **Plates** (`.plate`): 14px radius, 1px line, soft offset shadow. Never nested.
- **Buttons**: primary indigo, light (on cloth), outline-light, SOS laterite, ghost. 48px tap height, `scale(0.97)` on press.
- **Chips** for multi-select; **seg** for single choice.
- **Tags**: calm / rising / warning washes; dashed "Synthetic" tag on every synthetic number.

## Motion
`--ease-out: cubic-bezier(0.23,1,0.32,1)` for everything that responds; `--ease-drawer` reserved. Vessel fill 700ms; bars 500ms; buttons 160ms; hero XAI card enters with opacity + 8px + 3px blur. Hover effects gated by `(hover: hover) and (pointer: fine)`. Reduced motion: heat lines static, transitions near-instant.

## Accessibility
Tap targets ≥ 48px, focus rings themed from the palette, `aria-live` on changing readouts, skip link, route focus management, SOS card readable at arm's length (≥ 36px lead line), no flashing.

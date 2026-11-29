# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript, static SPA (user choice). All data stays on device (localStorage). Deploy target: any static host (Vercel/Netlify). No backend in the MVP.

## Users

- **Primary:** parent of a child aged 6–14 with autism spectrum disorder (РАС) or Tourette syndrome, living in a city (Astana, Almaty). The child wears ordinary smart-watch or fitness band. The parent checks the app on a phone, often outdoors, in a loud mall (ТРЦ), clinic or bus, with one hand free.
- **Secondary:** the child's doctor (receives a monthly report); a teenager learning to notice their own signals.

## Product Purpose

Tynysh (каз. «тыныш» — calm, quiet) tracks a child's "sensory bucket" during the day from pulse, noise and context, and warns the parent 15–30 minutes before a likely meltdown. Help usually arrives after the breakdown; Tynysh moves it before. Success: fewer meltdowns per month, and a higher share of warnings that led to a prevented episode.

## Positioning

Not a mood diary and not an SOS button. One signal → risk index with an explanation → concrete action. The model is personal: pulse norm and trigger weights adapt to the specific child after every logged episode. No medical device: ordinary watch + phone, no stigma.

## Operating Context

- Live dashboard with animated bucket 0–100 and a feed of the day's events.
- Early warning at ≥70 with XAI explanation (top-3 contributing factors) + de-escalation script + nearest quiet place.
- Quiet map (Astana, 20–30 points): crowd-sourced noise measurements and family tags (bright light, crowd, quiet room, working lift).
- Non-verbal SOS card: one tap, fullscreen, KZ/RU/EN, QR with instructions for security staff, parent gets geolocation.
- Doctor report: automatic episode log; monthly PDF with top triggers and dynamics.
- Sensory budget: forecast the "cost" of a trip (clinic, ТРЦ) and suggest quiet time and pauses.
- Data sources: synthetic day from CSV (stable demo), optional real pulse via Web Bluetooth Heart Rate profile, noise via Web Audio API microphone.

## Capabilities and Constraints

- Bucket algorithm: accumulating formula with decay and personal weights; each factor's contribution is explained. After a logged episode, weights retrain via logistic regression.
- All data on device (localStorage) — privacy argument for the jury.
- Interface in Kazakh (default), Russian, English. Mobile-first layout.
- Synthetic data must be labeled as synthetic.

## Brand Commitments

Name: Tynysh. Tone: calm, honest, non-clinical. Not a medical device, not a diagnosis — a support tool.

## Evidence on Hand

- Brief: "4 идеи сайтов для хакатонов", section 4 (MedTech-synergyx case + Social impact zone 7, Ecotech zones 1/3/5, SmartScape track 3, Fintech-overclock).
- No real users, testimonials, or clinical results exist. Do not fabricate them. All demo data is synthetic and labeled.

## Product Principles

1. Warn before, not after: every screen answers "what is happening now and what do I do".
2. Explain every number: the index is never shown without its top reasons.
3. The child's model, not the hospital average.
4. Calm by design: the interface must not add sensory load to a stressed parent.
5. Support, not replacement: never diagnoses; always points to a specialist (111 / doctor).

## Accessibility & Inclusion

Parents operate under stress, one-handed, outdoors: large tap targets (≥48px), high contrast, no flashing, reduced-motion respected. SOS card readable at arm's length by strangers. Trilingual.

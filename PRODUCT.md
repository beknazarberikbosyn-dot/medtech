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

Tynysh (каз. «тыныш» — calm, quiet) tracks a child's "sensory bucket" during the day from pulse, noise and context. It assesses how sensory load changes and models when an overload threshold could be reached if current conditions stay the same. It does not claim to predict a meltdown or to warn a fixed time ahead: that has not been validated. What to measure before any such claim: recall, precision, false alarms per day, lead time, coverage (`src/lib/validate.ts`).

## Positioning

Not a mood diary and not an SOS button. One signal → risk index with an explanation → concrete action. The model is personal: pulse norm and trigger weights adapt to the specific child once sensors have measured at least 8 episodes and 20 calm half hours. No medical device: ordinary watch + phone, no stigma.

## Operating Context

- Live dashboard with animated bucket 0–100 and a feed of the day's events.
- Warning at ≥70 with XAI explanation (top-3 contributing factors) + de-escalation script + nearest quiet place.
- Quiet map (Astana, 20–30 points): crowd-sourced noise measurements and family tags (bright light, crowd, quiet room, working lift).
- Non-verbal SOS card: one tap, fullscreen, KZ/RU/EN, QR with instructions for security staff, parent gets geolocation.
- Doctor report: automatic episode log; monthly PDF with top triggers and dynamics.
- Sensory budget: forecast the "cost" of a trip (clinic, ТРЦ) and suggest quiet time and pauses.
- Data sources: synthetic day from CSV (stable demo), optional real pulse via Web Bluetooth Heart Rate profile, noise via Web Audio API microphone.

## Capabilities and Constraints

- Bucket algorithm: accumulating formula with decay and personal weights; each factor's contribution is explained. Weights retrain via logistic regression with a minimum amount of data, limited steps, a held-out check and saved versions.
- All data on device (localStorage), optional PIN encryption, retention term, selective export, deletion. The demo child and the real child are stored apart.
- Interface in Kazakh (default), Russian, English. Mobile-first layout.
- Synthetic data must be labeled as synthetic.

## Brand Commitments

Name: Tynysh. Tone: calm, honest, non-clinical. Not a medical device, not a diagnosis — a support tool.

## Evidence on Hand

- Brief: "4 идеи сайтов для хакатонов", section 4 (MedTech-synergyx case + Social impact zone 7, Ecotech zones 1/3/5, SmartScape track 3, Fintech-overclock).
- No real users, testimonials, or clinical results exist. Do not fabricate them. All demo data is synthetic and labeled.

## Product Principles

1. Never claim more than was measured: missing data is named, not filled in. Every screen answers "what is happening now and what do I do".
2. Explain every number: the index is never shown without its top reasons.
3. The child's model, not the hospital average.
4. Calm by design: the interface must not add sensory load to a stressed parent.
5. Support, not replacement: never diagnoses; always points to a specialist (111 / doctor).

## Accessibility & Inclusion

Parents operate under stress, one-handed, outdoors: large tap targets (≥48px), high contrast, no flashing, reduced-motion respected. SOS card readable at arm's length by strangers. Trilingual.

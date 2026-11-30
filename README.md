# RailSakhi — Your Voice-First Railway Journey Companion

> **Tagline:** *Your Journey. Your Language. Your Sakhi.*  
> **Supporting Message:** *Travel with confidence. Just speak, and RailSakhi guides you.*

RailSakhi is a multilingual, voice-first, accessible railway journey companion built for elderly passengers, first-time travellers, visually impaired riders, and anyone unfamiliar with local railway station announcements.

---

## Demonstration Data Disclaimer

All train numbers, departure/arrival timings, intermediate stops, and platform-change alerts in RailSakhi use **local sample demonstration data** (`src/data/sampleRailways.ts`).  
RailSakhi is **not** connected to live Indian Railways, NTES, or IRCTC systems and does not book, cancel, or modify real railway tickets. Always verify official station display boards and consult uniformed railway staff during actual travel.

---

## Key Capabilities

1. **Interactive 3D Railway Station & Moving Train (Three.js)**
   - Composite procedural express train (`ExtrudeGeometry` nose, bogies, rotating wheels, pantograph, illuminated windows) and futuristic station canopy with instanced track sleepers and a live-updating 3D LED platform board.
   - Smooth damped camera presets (`Station Overview`, `Express Train`, `Platform Board`, `Aerial Track`), collapsible 3D controls dock, software-WebGL pacing, and graceful 2D fallback if WebGL is unavailable.
2. **Multilingual Voice & Text Companion (`English`, `हिन्दी`, `தமிழ்`)**
   - Web Speech API recognition (`en-IN`, `hi-IN`, `ta-IN`) and speech synthesis with adjustable playback rate (`0.8x`, `1.0x`, `1.2x`), Repeat, Stop Voice, and full text-input fallback.
   - Extensible translation architecture (`src/i18n/translations.ts`).
3. **Conversational Journey Setup & Confirmation**
   - Extracts source station, destination station, and travel date from natural speech or text, asks gentle follow-up questions for missing details, and presents an editable Journey Confirmation Card.
4. **Personalized Journey Dashboard & Route Timeline**
   - Displays sample train details, step-by-step boarding checklist, coach guidance, and an animated route timeline with intermediate demonstration stops.
5. **Context-Aware Q&A, Simulated Platform Alerts & Missed-Train Assistance**
   - Remembers your active trip for follow-ups (*"What is my platform?"*, *"Where should I go now?"*, *"Can you repeat that?"*).
   - Includes a **Simulate Platform Change** demo trigger that updates both the dashboard and the 3D station platform board and speaks the alert aloud.
   - Includes a dedicated **Missed Train Assistance** flow with calm next steps and clearly labelled demonstration alternative trains.
6. **Accessibility First**
   - Large readable text toggle, High Contrast mode, `>= 44px` touch targets, `focus-visible` keyboard outlines, ARIA live regions, and Smart Help & Emergency Guidance.

---

## Running Locally (Development)

No `.env` file or paid API keys are required. RailSakhi runs completely on its built-in multilingual intent engine (`src/shared/nluEngine.ts`), with optional Gemini phrasing enhancement on the server if `GEMINI_API_KEY` is provided.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Running with Docker Compose (One Command)

```bash
docker compose up --build
```

Then open **http://localhost:3000**.

---

## Production Build & Start (Without Docker)

```bash
npm install
npm run build
npm start
```

---

## Environment Variables (Optional)

See `.env.example` for safe placeholders:

- `PORT` — Server port (defaults to `3000`)
- `GEMINI_API_KEY` — Optional server-side Gemini API key; if omitted, RailSakhi uses its built-in offline multilingual NLU engine seamlessly.

---

## Project Structure

- `server.ts` — Express server with Vite dev middleware, static production serving, `/api/health`, and `/api/assistant`
- `src/three/` — Procedural Three.js textures, express train builder, and station architecture
- `src/components/` — `RailwayViewport3D`, `VoiceAssistantPanel`, `AssistantOrb`, `JourneyConfirmationCard`, `TrainSelectionList`, `JourneyDashboard`, `MissedTrainPanel`, `SmartHelpSection`
- `src/data/sampleRailways.ts` — Local demonstration stations and train schedules
- `src/i18n/translations.ts` — English, Hindi, and Tamil translation registry
- `src/shared/nluEngine.ts` — Deterministic multilingual NLU and context-aware dialogue manager

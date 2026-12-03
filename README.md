# Ereignishorizont — Vom Nichts zum neuen Traum

Eine interaktive, performante Scroll-Webapp ohne externe Runtime-Abhängigkeiten: Vom puren Schwarz über Sternenstaub, Sonnen, Planeten und eine Spiralgalaxie bis in das Kraftfeld eines Schwarzen Lochs mit Gravitationslinsen-Effekt und spürbarer Mauszeiger-Anziehung — und weiter in einen neuen Traum jenseits des Ereignishorizonts.

## Struktur

- `index.html` — Semantischer Einstiegspunkt inkl. SEO & Open-Graph-Metadaten
- `styles/tokens.css`, `styles/main.css` — Modulares Vanilla-CSS-Designsystem
- `src/cosmos/` — Deterministischer Kosmos-Generator, Sprite-Cache & 60fps Canvas-Renderer
- `src/interaction/gravityCursor.js` — Gravitations-Physik, Frame-Dragging, Ereignishorizont-Erfassung
- `src/audio/cosmicAudio.js` — Prozedurale Web-Audio-Klanglandschaft
- `vercel.json` — Fertige Vercel-Produktionskonfiguration (Clean URLs, Security & Cache Header)

## Lokal starten

```bash
npm run dev
```

## Auf Vercel deployen

Option A (per Vercel REST API mit Token):

```bash
VERCEL_TOKEN=<dein-token> npm run deploy:vercel
```

Option B (per Vercel CLI):

```bash
npx vercel --prod
```

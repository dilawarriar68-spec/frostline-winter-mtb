# Frostline — 5-Stage Winter MTB Challenge & Cozy Lodge

A 3D winter mountain biking challenge game built with Three.js, Vite, procedural PBR textures, and a Web Audio synthesizer — zero external assets or paid APIs required.

## Stages
1. **Pinecrest Ridge** — Carve through 10 golden trail gates before sundown.
2. **Black Ice Chute** — Brake cleanly into icy twilight switchbacks with shields intact.
3. **Boulderfall Gulch** — Weave past rolling canyon boulders & scree slaloms.
4. **Timber Jump Park** — Chain big airs across broken bridge gaps and land level.
5. **Whiteout Summit** — Survive blizzard crosswinds, uphill climbs, and warmth braziers to the lodge.

## Controls
- **Phone Tilt Steering**: Rotate your phone left/right (1:1 comfort-zone mapping up to `±34°`). Tap **`◎ Tilt`** to re-zero your resting grip angle.
- **Dual Hill Climb Pedals**: Tap **`PEDAL`** repeatedly for cadence speed (`L`/`R` crank strokes); hold **`BRAKE`** to stop, skid, reverse gently, or balance nose pitch mid-air.
- **Extras**: **`HOP`** (`Space`), **`⚡`** Boost (`E`), **`1st Cam` / `3rd Cam`** (`C`), **`☕ Lodge`** for the roaring fireplace, hot cocoa brewing buffs, upgrades, and tilt sensitivity/invert settings.
- **Desktop fallback**: `A`/`D` or `←`/`→` to steer, tap `W`/`↑` to pedal, hold `S`/`↓` to brake.

## Development & Build
```bash
npm install
npm run dev      # local dev server
npm run build    # outputs self-contained dist/index.html
```

## Testing Phone Tilt Over HTTPS (Private)
Mobile browsers require a secure **HTTPS** context (or `localhost`) for `DeviceOrientationEvent` / `DeviceMotionEvent`:
- Upload `dist/index.html` to a free HTTPS preview (e.g. Cloudflare Pages, Vercel Hobby connected to this private repo, or Netlify Drop).
- Open the HTTPS URL directly in **Chrome (Android)** or **Safari (iOS)** — not inside an in-app preview iframe.
- Note: On GitHub Free personal plans, **GitHub Pages requires a public repo**; keep this repo **private** while testing and use Cloudflare Pages/Vercel/Netlify Drop for a private HTTPS link.

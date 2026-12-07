# 3D Interactive Birthday Cake (Computer Vision Candle Blowing)

A cozy, romantic 3D birthday surprise built with **React**, **Three.js (`@react-three/fiber`)**, and **MediaPipe Face Landmarker** (`@mediapipe/tasks-vision`).

## Features
- **Computer Vision Blow Recognition**: Detects pursed/O-shaped lips via webcam in real time using MediaPipe Face Landmarker blendshapes & 468-point facial geometry (`src/cv/blowScoring.ts`).
- **Optional Microphone Wind Assist**: Toggleable mic breath assist for extra responsiveness.
- **Manual Fallback**: Hold `Space` or press-and-hold the **Blow** button anytime (even without a camera).
- **360° Interactive 3D Cake**: Procedural two-tier pastel strawberry & cream cake with glossy drips, berries, macarons, sprinkles, animated shader candle flames, rising smoke wisps, and full orbit/zoom controls.
- **Celebration Sequence**: Progressive candle blowout, 3D confetti burst, warm room-light brightening, background birthday music that starts when the candles are out, and a customizable love letter reveal.

## Personalizing It
Edit `src/config/birthdayConfig.ts` to customize:
- `recipientName`, `senderName`, `headline`, `subtitle`
- `cakeInscription` (printed on the cake's chocolate-gold plaque)
- `candleCount` & `blowDurationSeconds`
- `letterTitle`, `letterParagraphs`, `letterClosing`
- `colors` & audio enabled-by-default setting

## Running Locally
```bash
npm install
npm run dev
```

## Verification
```bash
npm test
npm run build
```

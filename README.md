# WILD TERRAIN 4x4

Bandarban-inspired 3D off-road game foundation built with:
- **Three.js + WebGL** (3D rendering)
- **Rapier 3D** (physics engine)
- **TypeScript + Vite** (build & bundling)
- **Capacitor** (Android packaging)
- **GitHub Actions** (automated APK builds)

## Step 1 Features
- Complete Vite + TypeScript configuration
- Three.js renderer with ACES tone mapping, soft shadows, and adaptive pixel ratio
- Bandarban-inspired atmospheric sky dome, fog, lighting, ground plane, and reference marker
- Rapier 3D WASM physics world initialized with a static ground collider
- Landscape viewport lock (CSS overlay + AndroidManifest `sensorLandscape`)
- Responsive resize and resource cleanup (`dispose()`)
- Automated GitHub Actions Android Debug APK workflow

## Local Commands (Optional)
```bash
npm install
npm run dev
npm run build

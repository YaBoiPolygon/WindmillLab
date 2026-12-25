# WindmillLab

Browser-based computer-vision biomechanics trainer for learning the breakdance Windmill safely, combining client-side MediaPipe pose estimation, an articulated 14-joint kinematic viewer, and a 10-step progressive curriculum.

**[Live App (GitHub Pages)](https://yaboipolygon.github.io/WindmillLab/)**

## Why It Exists

Power moves like the Windmill are normally taught through unannotated clips, making it easy to miss load-bearing mechanics (stab elbow angle, hip elevation, neck clearance) and injure wrists or shoulders. WindmillLab decomposes the move into measurable joint angles and progressive drills that run entirely in the browser with no backend required.

## Engineering & Architecture

- **Client-Side Pose Biomechanics (`src/utils/poseCoach.ts`, `src/components/PoseCoachLab.tsx`):** Runs `@mediapipe/tasks-vision` (`PoseLandmarker`) in browser memory on live webcam streams or uploaded attempt videos. Computes 2D vector angles and torso-normalized ratios across 33 landmarks:
  - Leg V-spread angle (ankle-to-mid-hip-to-ankle)
  - Left/right knee extension and stab elbow flexion angles
  - Hip-above-shoulder elevation ratio, torso tilt, and head/neck clearance ratio
  - Visibility-gated confidence scoring and safety caution flags
- **Articulated 14-Joint Kinematic Viewer (`src/components/StickmanViewer.tsx`):** Keyframe-interpolated SVG rig (`easeInOut` transitions across 14 joints) with `0.25x` / `0.5x` / `1x` playback speeds, frame-by-frame phase scrubbing, clockwise/counter-clockwise mirroring, floor-contact markers, and a center-of-mass plumb line.
- **10-Step Progressive Curriculum (`src/data/curriculum.ts`, `src/components/PracticeModal.tsx`, `src/components/WarmupModal.tsx`):** Four structured tiers (Foundation, Freezes, Spins & Transitions, Full Windmill) with set-completion gates, rest timers, Web Audio cue feedback (`src/utils/sound.ts`), and a guided 4-minute wrist/shoulder/core warm-up sequence.
- **Optional Vision Coaching (`askGeminiCoach` in `src/utils/poseCoach.ts`):** Sends sampled attempt frames alongside computed MediaPipe metrics to Gemini Flash when the user supplies their own API key (stored strictly in browser `localStorage`; core pose analysis works with zero API keys).

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS
- **Computer Vision:** `@mediapipe/tasks-vision` (`PoseLandmarker` WASM)
- **Deployment:** Static build via GitHub Actions -> GitHub Pages

## Quickstart

```bash
git clone https://github.com/YaBoiPolygon/WindmillLab.git
cd WindmillLab
npm install

# Start local dev server
npm run dev

# Type-check and build production bundle (tsc -b && vite build)
npm run build
```

## Status & License

Complete client-side web application live on GitHub Pages. No backend server or API key is required for the curriculum, stickman viewer, or MediaPipe pose analysis.

Licensed under the [MIT License](LICENSE).

# WindmillLab

An injury-safe, progressive breakdance training web app designed to teach the **Windmill** from zero using a structured 10-step staircase, interactive stickman biomechanics, built-in drill/rest timers, and browser-based pose analysis.

## Features
- **10-Step Staircase Curriculum** across 4 Tiers:
  1. *Foundation*: Wrist Lean & Hollow Core, Active Wide V-Leg Compression
  2. *Freezes*: Baby Freeze, Cricket/Turtle Stab Freeze, High-Hip Stab Launchpad
  3. *Spins & Transitions*: High Upper-Back Spin, Stab-to-Shoulder Collapse, Backspin-to-Restab
  4. *Windmill*: Single Full Windmill (1 Cycle), Continuous Windmills
- **Articulated Stickman Studio**: Play/pause, `0.25×` / `0.5×` / `1×` speed, frame-by-frame phase scrubber, CW/CCW Mirror toggle, floor contact highlights, and center-of-mass plumb line.
- **Built-In Drill, Warm-Up & Unlock System**: Complete each exercise's target sets (`0/3` → `3/3`) to automatically unlock the next step, run the 4-minute wrist/shoulder/core warm-up sequence, or reset progress anytime.
- **0 → Hero Tutorial Preview**: Animated 5-slide walkthrough right in the header showing how to go from Step 1 warm-ups to continuous windmills.
- **Camera & Video Form Coach**: Runs **MediaPipe Pose Landmarker** locally in your browser on uploaded attempt clips or live webcam to measure Leg V-Spread, Knee Straightness, Stab Elbow Angle, Hip Elevation, and Neck Clearance—plus optional **Gemini Vision Coach** integration with your own API key stored only in `localStorage`.

## Local Development
```bash
npm install
npm run dev
npm run build
```

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq: number, durationSec = 0.14, delaySec = 0, volume = 0.12) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Ignore audio context errors in restricted environments
  }
}

export function playStartChime() {
  playTone(523.25, 0.1, 0, 0.1);
  playTone(659.25, 0.14, 0.09, 0.1);
}

export function playCompleteChime() {
  playTone(587.33, 0.12, 0, 0.12);
  playTone(783.99, 0.12, 0.11, 0.12);
  playTone(1046.5, 0.22, 0.22, 0.13);
}

export function playTickBeep() {
  playTone(440, 0.06, 0, 0.06);
}

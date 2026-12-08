import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Flame,
  Lock,
  Pause,
  Play,
  Sparkles,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
  onStartStepOne: () => void;
}

const SCENES = [
  {
    id: 'warmup',
    stepLabel: '1 / 5 · WARM UP',
    title: 'Always Warm Up Wrists & Shoulders First',
    desc: 'Before touching the floor, run the 4-minute Joint Armor Warm-Up so your wrists and rotator cuffs stay pain-free.',
  },
  {
    id: 'stickman',
    stepLabel: '2 / 5 · STUDY THE STICKMAN',
    title: 'Watch Exact Body Position in Slow Motion',
    desc: 'Slow the stickman to 0.25×, flip Mirror (CW/CCW) to match your spin, and scrub through each phase cue.',
  },
  {
    id: 'unlock',
    stepLabel: '3 / 5 · COMPLETE SETS TO UNLOCK',
    title: 'Finish Target Sets → Unlock the Next Step',
    desc: 'Use the built-in timer to log your sets. Once you hit a step’s target sets (like 3/3), the next harder move unlocks automatically!',
  },
  {
    id: 'coach',
    stepLabel: '4 / 5 · CHECK YOUR FORM',
    title: 'Upload a Clip or Use Live Camera',
    desc: 'When you reach freezes or windmills, film an attempt. The Pose Coach checks your V-leg spread, knees, elbow stab, and hip height.',
  },
  {
    id: 'hero',
    stepLabel: '5 / 5 · 0 TO HERO',
    title: 'Climb From Step 1 to Continuous Windmills',
    desc: 'Small daily sessions beat forcing hard reps. Climb the 10-step staircase safely over weeks until full windmills click.',
  },
];

export function TutorialModal({ open, onClose, onStartStepOne }: TutorialModalProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [animTick, setAnimTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    setSceneIdx(0);
    setAutoPlay(true);
    setAnimTick(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !autoPlay) return;
    const id = window.setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % SCENES.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [open, autoPlay]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setAnimTick((t) => (t + 1) % 4);
    }, 650);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const scene = SCENES[sceneIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0b101c] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <h2 id="tutorial-title" className="font-display text-base font-bold text-white">
              0 → Hero Quick Tutorial Preview
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoPlay((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              {autoPlay ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {autoPlay ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tutorial"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Animated Stage */}
        <div className="p-5 space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-950 to-[#070b14] p-5 min-h-[190px] flex items-center justify-center">
            {scene.id === 'warmup' && (
              <div className="w-full max-w-sm space-y-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 animate-pulse">
                  <Flame className="h-6 w-6" />
                </div>
                <div className="flex justify-center gap-2">
                  {['Wrists', 'Shoulders', 'Core', 'V-Straddle'].map((label, i) => (
                    <div
                      key={label}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-all duration-300 ${
                        i <= animTick
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200 scale-105'
                          : 'bg-slate-900 border-slate-800 text-slate-500'
                      }`}
                    >
                      {i <= animTick ? '✓ ' : ''}
                      {label}
                    </div>
                  ))}
                </div>
                <div className="text-xs font-mono text-emerald-300">Joints Ready · Zero Pain</div>
              </div>
            )}

            {scene.id === 'stickman' && (
              <div className="w-full max-w-sm flex flex-col items-center gap-3">
                <svg viewBox="0 0 220 110" className="w-56 h-28">
                  <line x1="15" y1="92" x2="205" y2="92" stroke="#334155" strokeWidth="1.5" />
                  {/* Simple animated stickman leaning/floating through 4 ticks */}
                  <g
                    transform={`translate(${animTick * 6}, ${animTick % 2 === 0 ? 0 : -4})`}
                    className="transition-transform duration-300"
                  >
                    <circle cx="62" cy="52" r="7" fill="#0f172a" stroke="#f8fafc" strokeWidth="2" />
                    <line x1="69" y1="54" x2="108" y2="48" stroke="#f8fafc" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="80" y1="54" x2="88" y2="72" stroke="#22d3ee" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="88" y1="72" x2="80" y2="90" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round" />
                    <line x1="108" y1="48" x2="146" y2={30 - animTick * 3} stroke="#f8fafc" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="108" y1="48" x2="148" y2={54 - animTick * 2} stroke="#94a3b8" strokeWidth="3.5" strokeLinecap="round" />
                    <circle cx="88" cy="72" r="4" fill="#22d3ee" />
                    <circle cx="80" cy="90" r="3.5" fill="#f59e0b" />
                  </g>
                </svg>
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300">0.25× Slow-Mo</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">Mirror CW/CCW</span>
                </div>
              </div>
            )}

            {scene.id === 'unlock' && (
              <div className="w-full max-w-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2">
                    <div className="text-[11px] font-mono text-cyan-300">STEP 1</div>
                    <div className="text-xs font-semibold text-white">Sets: {Math.min(3, animTick + 1)} / 3</div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-300"
                        style={{ width: `${(Math.min(3, animTick + 1) / 3) * 100}%` }}
                      />
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-slate-500 shrink-0" />
                  <div
                    className={`flex-1 rounded-xl border px-3 py-2 transition-all duration-300 ${
                      animTick >= 2
                        ? 'border-emerald-500/50 bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono text-slate-300">STEP 2</span>
                      {animTick >= 2 ? (
                        <Unlock className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </div>
                    <div className="text-xs font-semibold text-white mt-0.5">
                      {animTick >= 2 ? 'Unlocked!' : 'Locked'}
                    </div>
                  </div>
                </div>
                <div className="text-center text-xs text-slate-400">
                  Hit the set goal → Step completes &amp; unlocks the next move
                </div>
              </div>
            )}

            {scene.id === 'coach' && (
              <div className="w-full max-w-sm space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Camera className="h-5 w-5 text-cyan-400" />
                    <div>
                      <div className="text-xs font-semibold text-white">Pose AI Overlay</div>
                      <div className="text-[11px] text-slate-400">Live Cam or Uploaded Video</div>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                    {84 + animTick * 3}/100
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">V-Spread</div>
                    <div className="font-mono text-xs font-bold text-cyan-300">108°</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Stab Elbow</div>
                    <div className="font-mono text-xs font-bold text-amber-300">90°</div>
                  </div>
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400">Hips</div>
                    <div className="font-mono text-xs font-bold text-emerald-300">HIGH ✓</div>
                  </div>
                </div>
              </div>
            )}

            {scene.id === 'hero' && (
              <div className="w-full max-w-sm space-y-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
                  <Trophy className="h-6 w-6" />
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                    const lit = num <= Math.min(10, (animTick + 1) * 3);
                    return (
                      <div
                        key={num}
                        className={`h-7 w-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center border transition-all duration-300 ${
                          lit
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        {lit && num === 10 ? <CheckCircle2 className="h-3.5 w-3.5" /> : num}
                      </div>
                    );
                  })}
                </div>
                <div className="text-xs font-mono text-emerald-300">
                  Step 1 → Freezes → Spins → Full Windmill
                </div>
              </div>
            )}
          </div>

          {/* Caption & Step Dots */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono text-cyan-400 tracking-wider">{scene.stepLabel}</div>
            <h3 className="font-display text-xl font-bold text-white">{scene.title}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{scene.desc}</p>
          </div>

          {/* Progress Dots & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-1.5">
              {SCENES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Jump to tutorial slide ${idx + 1}`}
                  onClick={() => {
                    setAutoPlay(false);
                    setSceneIdx(idx);
                  }}
                  className={`h-2 rounded-full transition-all ${
                    idx === sceneIdx ? 'w-6 bg-cyan-400' : 'w-2 bg-slate-700 hover:bg-slate-500'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setSceneIdx((i) => (i + 1) % SCENES.length);
                }}
                className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Next Slide
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartStepOne();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition"
              >
                Start Step 1
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

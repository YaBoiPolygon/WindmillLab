import { useEffect, useMemo, useRef, useState } from 'react';
import { FlipHorizontal2, Pause, Play, RotateCcw } from 'lucide-react';
import type { JointKey, Keyframe, PoseFrame, ProgressionStep } from '../types';

interface StickmanViewerProps {
  step: ProgressionStep;
}

const WIDTH = 360;
const HEIGHT = 240;
const FLOOR_Y = 195;

const JOINT_KEYS: JointKey[] = [
  'head',
  'neck',
  'lShoulder',
  'rShoulder',
  'lElbow',
  'rElbow',
  'lWrist',
  'rWrist',
  'lHip',
  'rHip',
  'lKnee',
  'rKnee',
  'lAnkle',
  'rAnkle',
];

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function interpolatePose(a: PoseFrame, b: PoseFrame, alpha: number): PoseFrame {
  const out = {} as PoseFrame;
  for (const key of JOINT_KEYS) {
    out[key] = {
      x: a[key].x + (b[key].x - a[key].x) * alpha,
      y: a[key].y + (b[key].y - a[key].y) * alpha,
    };
  }
  return out;
}

function sampleKeyframes(keyframes: Keyframe[], progress: number): {
  pose: PoseFrame;
  activeFrame: Keyframe;
} {
  if (keyframes.length === 0) {
    throw new Error('Step has no keyframes');
  }
  if (keyframes.length === 1 || progress <= keyframes[0].t) {
    return { pose: keyframes[0].pose, activeFrame: keyframes[0] };
  }
  const last = keyframes[keyframes.length - 1];
  if (progress >= last.t) {
    return { pose: last.pose, activeFrame: last };
  }

  for (let i = 0; i < keyframes.length - 1; i++) {
    const curr = keyframes[i];
    const next = keyframes[i + 1];
    if (progress >= curr.t && progress <= next.t) {
      const span = Math.max(0.0001, next.t - curr.t);
      const localT = (progress - curr.t) / span;
      const eased = easeInOut(localT);
      const activeFrame = localT < 0.55 ? curr : next;
      return {
        pose: interpolatePose(curr.pose, next.pose, eased),
        activeFrame,
      };
    }
  }

  return { pose: last.pose, activeFrame: last };
}

function mirrorPose(pose: PoseFrame, mirrored: boolean): PoseFrame {
  if (!mirrored) return pose;
  const out = {} as PoseFrame;
  for (const key of JOINT_KEYS) {
    out[key] = { x: WIDTH - pose[key].x, y: pose[key].y };
  }
  return out;
}

export function StickmanViewer({ step }: StickmanViewerProps) {
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.25 | 0.5 | 1>(0.5);
  const [mirrored, setMirrored] = useState(false);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    setProgress(0);
    setPlaying(true);
    lastTimeRef.current = null;
  }, [step.id]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = null;
      return;
    }

    const baseCycleMs = step.keyframes.length > 3 ? 4600 : 3400;

    const tick = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = now - lastTimeRef.current;
        const delta = (dt / baseCycleMs) * speed;
        setProgress((prev) => {
          const next = prev + delta;
          if (next >= 1) {
            return step.isLoop ? next - 1 : 0;
          }
          return next;
        });
      }
      lastTimeRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, speed, step.id, step.isLoop, step.keyframes.length]);

  const { pose: rawPose, activeFrame } = useMemo(
    () => sampleKeyframes(step.keyframes, progress),
    [step.keyframes, progress],
  );

  const pose = useMemo(() => mirrorPose(rawPose, mirrored), [rawPose, mirrored]);

  const midShoulder = {
    x: (pose.lShoulder.x + pose.rShoulder.x) / 2,
    y: (pose.lShoulder.y + pose.rShoulder.y) / 2,
  };
  const midHip = {
    x: (pose.lHip.x + pose.rHip.x) / 2,
    y: (pose.lHip.y + pose.rHip.y) / 2,
  };

  const highlightSet = new Set(activeFrame.highlightJoints ?? []);
  const contactSet = new Set(activeFrame.contactJoints ?? []);

  const bones: Array<{ a: PointTuple; b: PointTuple; color: string; width: number }> = [
    // Far side (right) slightly dimmer for depth clarity
    { a: [pose.rShoulder.x, pose.rShoulder.y], b: [pose.rElbow.x, pose.rElbow.y], color: '#64748b', width: 4.5 },
    { a: [pose.rElbow.x, pose.rElbow.y], b: [pose.rWrist.x, pose.rWrist.y], color: '#64748b', width: 4 },
    { a: [pose.rHip.x, pose.rHip.y], b: [pose.rKnee.x, pose.rKnee.y], color: '#94a3b8', width: 5.5 },
    { a: [pose.rKnee.x, pose.rKnee.y], b: [pose.rAnkle.x, pose.rAnkle.y], color: '#94a3b8', width: 4.5 },

    // Torso box / spine
    { a: [pose.lShoulder.x, pose.lShoulder.y], b: [pose.rShoulder.x, pose.rShoulder.y], color: '#e2e8f0', width: 4.5 },
    { a: [pose.lHip.x, pose.lHip.y], b: [pose.rHip.x, pose.rHip.y], color: '#e2e8f0', width: 4.5 },
    { a: [midShoulder.x, midShoulder.y], b: [midHip.x, midHip.y], color: '#f8fafc', width: 6 },
    { a: [pose.neck.x, pose.neck.y], b: [pose.head.x, pose.head.y], color: '#e2e8f0', width: 4.5 },

    // Primary / near side (left) highlighted cyan-white
    { a: [pose.lShoulder.x, pose.lShoulder.y], b: [pose.lElbow.x, pose.lElbow.y], color: '#38bdf8', width: 5.2 },
    { a: [pose.lElbow.x, pose.lElbow.y], b: [pose.lWrist.x, pose.lWrist.y], color: '#38bdf8', width: 4.5 },
    { a: [pose.lHip.x, pose.lHip.y], b: [pose.lKnee.x, pose.lKnee.y], color: '#f8fafc', width: 6 },
    { a: [pose.lKnee.x, pose.lKnee.y], b: [pose.lAnkle.x, pose.lAnkle.y], color: '#f8fafc', width: 5 },
  ];

  const annotationPoint = activeFrame.angleAnnotation
    ? pose[activeFrame.angleAnnotation.joint]
    : null;

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-[#0b101b] overflow-hidden shadow-xl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800/80 bg-slate-900/50">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-xs font-mono uppercase tracking-wider text-cyan-300">
            Biomechanical Stickman · {mirrored ? 'CW (Mirrored)' : 'CCW (Standard)'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {([0.25, 0.5, 1] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`px-2 py-1 rounded-md text-xs font-mono transition ${
                speed === s
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              {s}×
            </button>
          ))}
          <button
            type="button"
            onClick={() => setMirrored((m) => !m)}
            title="Mirror spin direction (CW vs CCW)"
            className={`ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition ${
              mirrored
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            Mirror
          </button>
        </div>
      </div>

      {/* SVG Motion Canvas */}
      <div className="relative bg-gradient-to-b from-[#090e18] to-[#060910] px-2 pt-2">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto max-h-[300px] select-none"
          role="img"
          aria-label={`Animated stickman demonstrating ${step.title}`}
        >
          <defs>
            <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(34,211,238,0.16)" />
              <stop offset="100%" stopColor="rgba(34,211,238,0)" />
            </radialGradient>
          </defs>

          {/* Subtle mat glow & floor grid */}
          <ellipse cx={WIDTH / 2} cy={FLOOR_Y + 4} rx="145" ry="18" fill="url(#floorGlow)" />
          <line x1="20" y1={FLOOR_Y} x2={WIDTH - 20} y2={FLOOR_Y} stroke="#334155" strokeWidth="1.5" />
          <line
            x1="40"
            y1={FLOOR_Y + 14}
            x2={WIDTH - 40}
            y2={FLOOR_Y + 14}
            stroke="#1e293b"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <text x="24" y={FLOOR_Y + 14} fill="#475569" fontSize="9" fontFamily="JetBrains Mono, monospace">
            MAT / FLOOR
          </text>

          {/* Center-of-mass plumb line from hips */}
          <line
            x1={midHip.x}
            y1={midHip.y}
            x2={midHip.x}
            y2={FLOOR_Y}
            stroke="rgba(167,139,250,0.4)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle cx={midHip.x} cy={FLOOR_Y} r="3" fill="rgba(167,139,250,0.65)" />

          {/* Floor contact rings */}
          {Array.from(contactSet).map((jk) => {
            const p = pose[jk];
            return (
              <g key={`contact-${jk}`}>
                <ellipse
                  cx={p.x}
                  cy={Math.min(FLOOR_Y + 1, p.y + 2)}
                  rx="11"
                  ry="4"
                  fill="rgba(245,158,11,0.16)"
                  stroke="#f59e0b"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}

          {/* Bones */}
          {bones.map((bone, idx) => (
            <line
              key={idx}
              x1={bone.a[0]}
              y1={bone.a[1]}
              x2={bone.b[0]}
              y2={bone.b[1]}
              stroke={bone.color}
              strokeWidth={bone.width}
              strokeLinecap="round"
            />
          ))}

          {/* Head circle */}
          <circle
            cx={pose.head.x}
            cy={pose.head.y}
            r="11.5"
            fill="#0f172a"
            stroke={contactSet.has('head') ? '#f59e0b' : '#f8fafc'}
            strokeWidth="2.5"
          />
          {/* Subtle direction dot on head */}
          <circle
            cx={pose.head.x + (mirrored ? 3.5 : -3.5)}
            cy={pose.head.y - 1.5}
            r="2"
            fill="#22d3ee"
          />

          {/* Joints & focus glows */}
          {JOINT_KEYS.filter((k) => k !== 'head').map((jk) => {
            const p = pose[jk];
            const isHi = highlightSet.has(jk);
            const isContact = contactSet.has(jk);
            return (
              <g key={jk}>
                {isHi && (
                  <circle cx={p.x} cy={p.y} r="9" fill="rgba(34,211,238,0.22)" stroke="#22d3ee" strokeWidth="1" />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHi ? 4.2 : 3}
                  fill={isContact ? '#f59e0b' : isHi ? '#22d3ee' : '#e2e8f0'}
                />
              </g>
            );
          })}

          {/* Angle / biomechanical callout */}
          {activeFrame.angleAnnotation && annotationPoint && (
            <g transform={`translate(${Math.min(WIDTH - 96, Math.max(12, annotationPoint.x + 10))}, ${Math.max(22, annotationPoint.y - 18)})`}>
              <rect
                x="0"
                y="-12"
                width="86"
                height="18"
                rx="6"
                fill="rgba(15,23,42,0.9)"
                stroke="rgba(34,211,238,0.5)"
                strokeWidth="1"
              />
              <text
                x="43"
                y="0"
                textAnchor="middle"
                fill="#67e8f9"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {activeFrame.angleAnnotation.text}
              </text>
            </g>
          )}
        </svg>

        {/* Legend Pills */}
        <div className="flex flex-wrap items-center justify-center gap-4 pb-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Active Focus Joint
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Floor Contact
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Hip Center-of-Mass
          </span>
        </div>
      </div>

      {/* Phase Scrub & Keyframe Selector */}
      <div className="px-4 py-3 border-t border-slate-800/80 space-y-3 bg-slate-950/60">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 transition shrink-0"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(progress * 100)}
            onChange={(e) => {
              setPlaying(false);
              setProgress(Number(e.target.value) / 100);
            }}
            aria-label="Scrub animation phase"
            className="w-full accent-cyan-400 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => {
              setProgress(0);
              setPlaying(true);
            }}
            aria-label="Restart animation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 transition shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Phase pills */}
        <div className="flex flex-wrap gap-1.5">
          {step.keyframes.map((kf) => {
            const active = activeFrame.t === kf.t;
            return (
              <button
                key={kf.label}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setProgress(kf.t);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {kf.label}
              </button>
            );
          })}
        </div>

        {/* Active Frame Cue */}
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-3.5 py-2.5">
          <div className="text-xs font-semibold text-cyan-300">{activeFrame.label}</div>
          <p className="mt-0.5 text-sm text-slate-200 leading-relaxed">{activeFrame.cue}</p>
        </div>
      </div>
    </div>
  );
}

type PointTuple = [number, number];

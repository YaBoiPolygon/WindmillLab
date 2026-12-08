import { useEffect, useState } from 'react';
import { CheckCircle2, Flame, Pause, Play, RotateCcw, X } from 'lucide-react';
import { WARMUP_DRILLS } from '../data/curriculum';
import { playCompleteChime, playStartChime } from '../utils/sound';

interface WarmupModalProps {
  open: boolean;
  warmupDone: boolean;
  onClose: () => void;
  onComplete: () => void;
}

export function WarmupModal({ open, warmupDone, onClose, onComplete }: WarmupModalProps) {
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(WARMUP_DRILLS[0].seconds);

  const drill = WARMUP_DRILLS[index];

  useEffect(() => {
    if (!open) {
      setRunning(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (index < WARMUP_DRILLS.length - 1) {
            playStartChime();
            const nextIdx = index + 1;
            setIndex(nextIdx);
            return WARMUP_DRILLS[nextIdx].seconds;
          }
          playCompleteChime();
          setRunning(false);
          onComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, index, onComplete]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="warmup-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0d121f] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-400" />
            <h2 id="warmup-title" className="font-display text-lg font-bold">
              4-Minute Joint Armor Warm-Up
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close warm-up"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Wrists and rotator cuffs take angled force during windmills. Run this sequence once before practicing freezes or entries.
        </p>

        {/* Active drill card */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-amber-300">
              DRILL {index + 1} / {WARMUP_DRILLS.length} · {drill.focus}
            </span>
            <span className="font-mono text-xl font-bold text-white">{secondsLeft}s</span>
          </div>
          <div className="text-base font-semibold text-white">{drill.title}</div>
          <p className="text-sm text-slate-300 leading-relaxed">{drill.instruction}</p>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 transition"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? 'Pause' : 'Start Sequence'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setIndex(0);
                setSecondsLeft(WARMUP_DRILLS[0].seconds);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Checklist of all 5 drills */}
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {WARMUP_DRILLS.map((d, i) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setRunning(false);
                setIndex(i);
                setSecondsLeft(d.seconds);
              }}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs border transition ${
                i === index
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                  : 'border-slate-800/80 bg-slate-900/40 text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <span>
                {i + 1}. {d.title}
              </span>
              <span className="font-mono text-slate-400">{d.seconds}s</span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              onComplete();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            <CheckCircle2 className="h-4 w-4" />
            {warmupDone ? 'Warm-Up Completed Today' : 'Mark Warm-Up Complete'}
          </button>
        </div>
      </div>
    </div>
  );
}

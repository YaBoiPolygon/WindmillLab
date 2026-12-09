import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Timer as TimerIcon,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ProgressionStep } from '../types';
import { playCompleteChime, playStartChime, playTickBeep } from '../utils/sound';
import { StickmanViewer } from './StickmanViewer';

interface PracticeModalProps {
  open: boolean;
  step: ProgressionStep;
  nextStep: ProgressionStep | null;
  setsLogged: number;
  isCompleted: boolean;
  attemptsToday: number;
  onClose: () => void;
  onLogSet: (secondsTrained: number) => void;
  onUndoSet: () => void;
  onGoToNextStep: () => void;
}

type Phase = 'idle' | 'prep' | 'work' | 'rest';

export function PracticeModal({
  open,
  step,
  nextStep,
  setsLogged,
  isCompleted,
  attemptsToday,
  onClose,
  onLogSet,
  onUndoSet,
  onGoToNextStep,
}: PracticeModalProps) {
  const [workDuration, setWorkDuration] = useState(step.timerDefaultSeconds);
  const [phase, setPhase] = useState<Phase>('idle');
  const [secondsLeft, setSecondsLeft] = useState(step.timerDefaultSeconds);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    setWorkDuration(step.timerDefaultSeconds);
    setPhase('idle');
    setSecondsLeft(step.timerDefaultSeconds);
  }, [step.id, step.timerDefaultSeconds, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || phase === 'idle') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === 'prep') {
            if (soundOn) playStartChime();
            setPhase('work');
            return workDuration;
          }
          if (phase === 'work') {
            if (soundOn) playCompleteChime();
            onLogSet(workDuration);
            setPhase('rest');
            return step.timerRestSeconds;
          }
          if (phase === 'rest') {
            if (soundOn) playStartChime();
            setPhase('idle');
            return workDuration;
          }
        } else if (phase === 'prep' && prev <= 4 && soundOn) {
          playTickBeep();
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, phase, workDuration, step.timerRestSeconds, soundOn, onLogSet]);

  if (!open) return null;

  const startWithPrep = () => {
    if (phase === 'idle') {
      if (soundOn) playTickBeep();
      setPhase('prep');
      setSecondsLeft(5);
    } else {
      setPhase('idle');
      setSecondsLeft(workDuration);
    }
  };

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  };

  const pct = Math.min(100, Math.round((setsLogged / step.recommendedSets) * 100));
  const overCap = attemptsToday >= step.maxAttemptsPerSession;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="practice-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0b101c] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-800 bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <TimerIcon className="h-4 w-4 text-amber-400 shrink-0" />
            <h2 id="practice-modal-title" className="font-display text-sm sm:text-base font-bold text-white truncate">
              Step {step.number}: {step.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              aria-label={soundOn ? 'Mute timer sounds' : 'Unmute timer sounds'}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded-md hover:bg-slate-800"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundOn ? 'Sound On' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close practice timer"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body: Timer on Top + Stickman Below */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Set Progress Bar */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-slate-200">
                {isCompleted
                  ? 'Goal reached! Step complete'
                  : `Do ${step.recommendedSets} sets to complete & unlock the next step`}
              </span>
              <span className={`font-mono font-bold shrink-0 ${isCompleted ? 'text-emerald-300' : 'text-cyan-300'}`}>
                {Math.min(setsLogged, step.recommendedSets)} / {step.recommendedSets} sets
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${isCompleted ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                style={{ width: `${isCompleted ? 100 : pct}%` }}
              />
            </div>
          </div>

          {isCompleted && nextStep && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
              <span className="flex items-center gap-2 font-medium">
                <Unlock className="h-4 w-4 text-emerald-300 shrink-0" />
                Step {nextStep.number} ({nextStep.title}) is unlocked!
              </span>
              <button
                type="button"
                onClick={() => {
                  onGoToNextStep();
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-300"
              >
                Go to Step {nextStep.number}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Timer Controls Box */}
          <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  {phase === 'idle' && 'Ready · 5s Get-Into-Position Lead-In'}
                  {phase === 'prep' && 'Get on the mat! Starting in...'}
                  {phase === 'work' && 'Active Hold / Drill Set'}
                  {phase === 'rest' && 'Recovery Rest — Shake Out Wrists'}
                </div>
                <div
                  className={`mt-0.5 font-mono text-4xl font-bold tracking-tight ${
                    phase === 'work'
                      ? 'text-cyan-300'
                      : phase === 'rest'
                      ? 'text-emerald-300'
                      : phase === 'prep'
                      ? 'text-amber-300'
                      : 'text-white'
                  }`}
                >
                  {formatSec(secondsLeft)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={startWithPrep}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                    phase === 'idle'
                      ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                      : 'bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30'
                  }`}
                >
                  {phase === 'idle' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  {phase === 'idle' ? 'Start Timer' : 'Stop'}
                </button>

                <button
                  type="button"
                  onClick={() => onLogSet(workDuration)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Log Set
                </button>

                <button
                  type="button"
                  disabled={setsLogged === 0}
                  onClick={onUndoSet}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 disabled:opacity-40 transition"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Undo
                </button>

                {phase !== 'idle' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhase('idle');
                      setSecondsLeft(workDuration);
                    }}
                    aria-label="Reset timer"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 text-slate-400 hover:text-slate-200"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">Hold/Set:</span>
                {[10, 15, 20, 30].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={phase !== 'idle'}
                    onClick={() => {
                      setWorkDuration(sec);
                      setSecondsLeft(sec);
                    }}
                    className={`px-2 py-1 rounded-md font-mono transition ${
                      workDuration === sec
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : 'bg-slate-800/70 text-slate-400 hover:text-slate-200 disabled:opacity-40'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <div className={`font-mono ${overCap ? 'text-amber-300' : 'text-slate-400'}`}>
                Daily cap:{' '}
                <span className="text-slate-100 font-semibold">
                  {attemptsToday}/{step.maxAttemptsPerSession}
                </span>
              </div>
            </div>
          </div>

          {/* Stickman Reference Inside Practice Pop-Up */}
          <StickmanViewer step={step} />
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, ShieldAlert, Timer as TimerIcon, Volume2, VolumeX } from 'lucide-react';
import type { ProgressionStep } from '../types';
import { playCompleteChime, playStartChime, playTickBeep } from '../utils/sound';

interface DrillTimerProps {
  step: ProgressionStep;
  setsLogged: number;
  isCompleted: boolean;
  attemptsToday: number;
  warmupDone: boolean;
  onLogSet: (secondsTrained: number) => void;
  onOpenWarmup: () => void;
}

type Phase = 'idle' | 'prep' | 'work' | 'rest';

export function DrillTimer({
  step,
  setsLogged,
  isCompleted,
  attemptsToday,
  warmupDone,
  onLogSet,
  onOpenWarmup,
}: DrillTimerProps) {
  const [workDuration, setWorkDuration] = useState(step.timerDefaultSeconds);
  const [phase, setPhase] = useState<Phase>('idle');
  const [secondsLeft, setSecondsLeft] = useState(step.timerDefaultSeconds);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    setWorkDuration(step.timerDefaultSeconds);
    setPhase('idle');
    setSecondsLeft(step.timerDefaultSeconds);
  }, [step.id, step.timerDefaultSeconds]);

  useEffect(() => {
    if (phase === 'idle') return;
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
  }, [phase, workDuration, step.timerRestSeconds, soundOn, onLogSet]);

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
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TimerIcon className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-100">Step Practice &amp; Unlock Timer</h3>
        </div>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label={soundOn ? 'Mute timer sounds' : 'Unmute timer sounds'}
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded-md hover:bg-slate-800"
        >
          {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {soundOn ? 'Sound On' : 'Muted'}
        </button>
      </div>

      {/* Clear Unlock Progress Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-200">
            {isCompleted
              ? `Goal reached! Next step unlocked`
              : `Do ${step.recommendedSets} sets to complete & unlock the next step`}
          </span>
          <span className={`font-mono font-bold ${isCompleted ? 'text-emerald-300' : 'text-cyan-300'}`}>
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

      {!warmupDone && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            Warm up wrists &amp; shoulders first to stay injury-free.
          </span>
          <button
            type="button"
            onClick={onOpenWarmup}
            className="shrink-0 rounded-md bg-amber-500/20 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-500/30"
          >
            Warm-Up
          </button>
        </div>
      )}

      {/* Main countdown display */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-slate-950/70 border border-slate-800 px-4 py-3">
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
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Complete 1 Set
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

      {/* Preset durations & safe daily volume */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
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
          </span>{' '}
          attempts today
        </div>
      </div>
    </div>
  );
}

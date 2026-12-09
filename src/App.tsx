import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flame,
  HelpCircle,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Undo2,
  Unlock,
} from 'lucide-react';
import { CURRICULUM, TIER_META } from './data/curriculum';
import type { DailyLog, ProgressionStep, StepProgress, TierId } from './types';
import { StickmanViewer } from './components/StickmanViewer';
import { PracticeModal } from './components/PracticeModal';
import { WarmupModal } from './components/WarmupModal';
import { PoseCoachLab } from './components/PoseCoachLab';
import { TutorialModal } from './components/TutorialModal';

const PROGRESS_KEY = 'windmill_lab_progress_v1';
const DAILY_KEY = 'windmill_lab_daily_v1';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function freshDaily(): DailyLog {
  return { date: todayIso(), warmupCompleted: false, attemptsToday: 0, secondsTrainedToday: 0 };
}

function loadStoredProgress(): Record<string, StepProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StepProgress>) : {};
  } catch {
    return {};
  }
}

function findCurrentStep(map: Record<string, StepProgress>): ProgressionStep {
  return CURRICULUM.find((s) => !map[s.id]?.mastered) ?? CURRICULUM[CURRICULUM.length - 1];
}

function openOnlyTier(tier: TierId): Record<TierId, boolean> {
  return {
    foundation: tier === 'foundation',
    freezes: tier === 'freezes',
    spins: tier === 'spins',
    windmill: tier === 'windmill',
  };
}

export function App() {
  const [initialProgress] = useState<Record<string, StepProgress>>(() => loadStoredProgress());
  const initialStep = useMemo(() => findCurrentStep(initialProgress), [initialProgress]);

  const [view, setView] = useState<'staircase' | 'coach'>('staircase');
  const [selectedId, setSelectedId] = useState<string>(initialStep.id);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [infoTab, setInfoTab] = useState<'cues' | 'mistakes' | 'safety'>('cues');
  const [unlockedToastStepId, setUnlockedToastStepId] = useState<string | null>(null);
  const [openTiers, setOpenTiers] = useState<Record<TierId, boolean>>(() =>
    openOnlyTier(initialStep.tier),
  );

  const toggleTier = (tierId: TierId) => {
    setOpenTiers((prev) => ({ ...prev, [tierId]: !prev[tierId] }));
  };

  const [progressMap, setProgressMap] = useState<Record<string, StepProgress>>(initialProgress);

  const [daily, setDaily] = useState<DailyLog>(() => {
    const today = todayIso();
    try {
      const raw = localStorage.getItem(DAILY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DailyLog;
        if (parsed.date === today) return parsed;
      }
    } catch {
      // ignore
    }
    return freshDaily();
  });

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressMap));
    } catch {
      // ignore
    }
  }, [progressMap]);

  useEffect(() => {
    try {
      localStorage.setItem(DAILY_KEY, JSON.stringify(daily));
    } catch {
      // ignore
    }
  }, [daily]);

  const activeStep = useMemo(
    () => CURRICULUM.find((s) => s.id === selectedId) ?? CURRICULUM[0],
    [selectedId],
  );

  const activeIndex = useMemo(
    () => CURRICULUM.findIndex((s) => s.id === activeStep.id),
    [activeStep.id],
  );

  const nextStep =
    activeIndex >= 0 && activeIndex < CURRICULUM.length - 1 ? CURRICULUM[activeIndex + 1] : null;

  const masteredCount = useMemo(
    () => CURRICULUM.filter((s) => progressMap[s.id]?.mastered).length,
    [progressMap],
  );

  const unmetPrereqs = useMemo(
    () =>
      activeStep.prerequisites
        .filter((pid) => !progressMap[pid]?.mastered)
        .map((pid) => CURRICULUM.find((s) => s.id === pid))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [activeStep, progressMap],
  );

  const selectStep = (step: ProgressionStep) => {
    setSelectedId(step.id);
    setOpenTiers((prev) => ({ ...prev, [step.tier]: true }));
    setUnlockedToastStepId(null);
  };

  const handleLogSet = (secondsTrained: number) => {
    const today = todayIso();
    setProgressMap((prev) => {
      const cur = prev[activeStep.id] ?? { setsLogged: 0, mastered: false };
      const nextSets = cur.setsLogged + 1;
      const autoMastered = cur.mastered || nextSets >= activeStep.recommendedSets;
      if (!cur.mastered && autoMastered && nextStep) {
        setUnlockedToastStepId(nextStep.id);
      }
      return {
        ...prev,
        [activeStep.id]: {
          ...cur,
          setsLogged: nextSets,
          mastered: autoMastered,
          lastPracticed: today,
        },
      };
    });
    setDaily((prev) => ({
      date: today,
      warmupCompleted: prev.date === today ? prev.warmupCompleted : false,
      attemptsToday: (prev.date === today ? prev.attemptsToday : 0) + 1,
      secondsTrainedToday: (prev.date === today ? prev.secondsTrainedToday : 0) + secondsTrained,
    }));
  };

  const handleUndoSet = () => {
    setProgressMap((prev) => {
      const cur = prev[activeStep.id] ?? { setsLogged: 0, mastered: false };
      const nextSets = Math.max(0, cur.setsLogged - 1);
      const stillMastered = nextSets >= activeStep.recommendedSets;
      if (!stillMastered) {
        setUnlockedToastStepId(null);
      }
      return {
        ...prev,
        [activeStep.id]: {
          ...cur,
          setsLogged: nextSets,
          mastered: stillMastered,
        },
      };
    });
  };

  const toggleMastered = (stepId: string) => {
    const stepObj = CURRICULUM.find((s) => s.id === stepId);
    const idx = CURRICULUM.findIndex((s) => s.id === stepId);
    const following = idx >= 0 && idx < CURRICULUM.length - 1 ? CURRICULUM[idx + 1] : null;

    setProgressMap((prev) => {
      const cur = prev[stepId] ?? { setsLogged: 0, mastered: false };
      const nextMastered = !cur.mastered;
      if (nextMastered && following) {
        setUnlockedToastStepId(following.id);
      } else {
        setUnlockedToastStepId(null);
      }
      return {
        ...prev,
        [stepId]: {
          ...cur,
          setsLogged:
            nextMastered && stepObj
              ? Math.max(cur.setsLogged, stepObj.recommendedSets)
              : Math.min(cur.setsLogged, Math.max(0, (stepObj?.recommendedSets ?? 1) - 1)),
          mastered: nextMastered,
          lastPracticed: todayIso(),
        },
      };
    });
  };

  const resetAllProgress = () => {
    setProgressMap({});
    setDaily(freshDaily());
    setSelectedId(CURRICULUM[0].id);
    setOpenTiers(openOnlyTier(CURRICULUM[0].tier));
    setUnlockedToastStepId(null);
    setPracticeOpen(false);
    setConfirmResetOpen(false);
    try {
      localStorage.removeItem(PROGRESS_KEY);
      localStorage.removeItem(DAILY_KEY);
    } catch {
      // ignore
    }
  };

  const activeProgress = progressMap[activeStep.id] ?? { setsLogged: 0, mastered: false };
  const displayedSets = Math.min(activeProgress.setsLogged, activeStep.recommendedSets);
  const unlockedToastStep = unlockedToastStepId
    ? CURRICULUM.find((s) => s.id === unlockedToastStepId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#080b12] studio-grid text-slate-100 flex flex-col">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#080b12]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 text-slate-950 font-display font-bold shadow-lg shadow-cyan-500/20">
              WL
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-white">WindmillLab</h1>
              <p className="text-xs text-slate-400">
                Do sets → Complete step → Unlock next move
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Tutorial
            </button>

            <button
              type="button"
              onClick={() => setWarmupOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition ${
                daily.warmupCompleted
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              {daily.warmupCompleted ? 'Warmed Up' : 'Warm-Up'}
            </button>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              title="Reset all staircase progress"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>

            {/* Primary view switcher */}
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setView('staircase')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  view === 'staircase' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Staircase ({masteredCount}/{CURRICULUM.length})
              </button>
              <button
                type="button"
                onClick={() => setView('coach')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  view === 'coach' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                Camera Coach
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-5 space-y-5">
        {/* Simple Progression Overview Bar */}
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-white">
              Your Windmill Staircase: {masteredCount} of {CURRICULUM.length} Steps Completed
            </div>
            <div className="text-xs text-slate-400">
              Complete the target sets on each exercise to automatically unlock the next step in order.
            </div>
          </div>
          <div className="w-full sm:w-56 space-y-1">
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.round((masteredCount / CURRICULUM.length) * 100)}%` }}
              />
            </div>
          </div>
        </section>

        {view === 'staircase' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Staircase Ladder */}
            <aside className="lg:col-span-5 space-y-3">
              {(['foundation', 'freezes', 'spins', 'windmill'] as TierId[]).map((tierId) => {
                const meta = TIER_META[tierId];
                const steps = CURRICULUM.filter((s) => s.tier === tierId);
                const isOpen = openTiers[tierId];
                const completedInTier = steps.filter((s) => progressMap[s.id]?.mastered).length;
                return (
                  <div
                    key={tierId}
                    className="rounded-2xl border border-slate-800/90 bg-slate-900/40 overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleTier(tierId)}
                      className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-slate-900/70 transition"
                    >
                      <span
                        className="text-xs font-mono uppercase tracking-wider font-semibold"
                        style={{ color: meta.accent }}
                      >
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
                        <span>
                          {completedInTier}/{steps.length}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-slate-300" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        )}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="px-3.5 pb-3.5 pt-0.5 space-y-1.5">
                        {steps.map((step) => {
                          const isSelected = step.id === activeStep.id;
                          const prog = progressMap[step.id];
                          const setsCount = prog?.setsLogged ?? 0;
                          const missingPrereqs = step.prerequisites.filter((p) => !progressMap[p]?.mastered);
                          const locked = missingPrereqs.length > 0 && !prog?.mastered;
                          const firstPrereq = locked
                            ? CURRICULUM.find((s) => s.id === missingPrereqs[0])
                            : null;

                          return (
                            <button
                              key={step.id}
                              type="button"
                              onClick={() => selectStep(step)}
                              className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left border transition ${
                                isSelected
                                  ? 'border-cyan-500/60 bg-cyan-500/10 shadow-md shadow-cyan-500/10'
                                  : locked
                                  ? 'border-slate-800/60 bg-slate-950/35 opacity-75 hover:opacity-100 hover:border-slate-700'
                                  : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                    prog?.mastered
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                      : isSelected
                                      ? 'bg-cyan-500 text-slate-950'
                                      : locked
                                      ? 'bg-slate-900 text-slate-500 border border-slate-800'
                                      : 'bg-slate-800 text-slate-200'
                                  }`}
                                >
                                  {prog?.mastered ? (
                                    <CheckCircle2 className="h-4 w-4" />
                                  ) : locked ? (
                                    <Lock className="h-3.5 w-3.5" />
                                  ) : (
                                    step.number
                                  )}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-semibold text-white truncate">{step.title}</div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {prog?.mastered
                                      ? `Done (${setsCount} sets) · Next unlocked`
                                      : locked && firstPrereq
                                      ? `Finish Step ${firstPrereq.number} (${firstPrereq.recommendedSets} sets) to unlock`
                                      : `Goal: ${Math.min(setsCount, step.recommendedSets)}/${step.recommendedSets} sets · ${step.targetSummary}`}
                                  </div>
                                </div>
                              </div>

                              <ChevronRight
                                className={`h-4 w-4 shrink-0 ${isSelected ? 'text-cyan-300' : 'text-slate-600'}`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </aside>

            {/* Right Active Step Studio */}
            <section className="lg:col-span-7 space-y-4">
              {/* Step Title & Action Bar Card */}
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-5 space-y-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-cyan-300">
                      STEP {activeStep.number} OF {CURRICULUM.length}
                    </span>
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-slate-300">
                      {activeStep.difficulty}
                    </span>
                    <span className="rounded-full bg-slate-950 border border-slate-800 px-2.5 py-0.5 text-slate-300">
                      Goal: {displayedSets}/{activeStep.recommendedSets} sets
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">{activeStep.title}</h2>
                  <p className="text-sm text-slate-300">{activeStep.subtitle}</p>
                </div>

                {/* Set & Step Action Row */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPracticeOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition"
                  >
                    <Timer className="h-3.5 w-3.5" />
                    Start Set ({displayedSets}/{activeStep.recommendedSets})
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLogSet(activeStep.timerDefaultSeconds)}
                    title="Quickly log 1 completed set without opening the timer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    Log Set
                  </button>

                  <button
                    type="button"
                    disabled={activeProgress.setsLogged === 0}
                    onClick={handleUndoSet}
                    title="Undo 1 logged set"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40 transition"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo Set
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('coach')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Check Form
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleMastered(activeStep.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition border ${
                      activeProgress.mastered
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeProgress.mastered ? 'Completed' : 'Mark Complete'}
                  </button>
                </div>

                {/* Unlock Celebration Banner */}
                {(unlockedToastStep || (activeProgress.mastered && nextStep)) && (() => {
                  const targetNext = unlockedToastStep ?? nextStep;
                  if (!targetNext) return null;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
                      <span className="flex items-center gap-2 font-medium">
                        <Unlock className="h-4 w-4 text-emerald-300 shrink-0" />
                        Step {activeStep.number} complete! Step {targetNext.number} ({targetNext.title}) is now unlocked.
                      </span>
                      <button
                        type="button"
                        onClick={() => selectStep(targetNext)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-300"
                      >
                        Go to Step {targetNext.number}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })()}

                {unmetPrereqs.length > 0 && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <div>
                      <strong>Locked Step Preview:</strong> Finish{' '}
                      {unmetPrereqs.map((p, idx) => (
                        <span key={p.id}>
                          {idx > 0 && ' and '}
                          <button
                            type="button"
                            onClick={() => selectStep(p)}
                            className="underline font-semibold hover:text-white"
                          >
                            Step {p.number} ({p.title})
                          </button>
                        </span>
                      ))}{' '}
                      first to unlock this safely.
                    </div>
                  </div>
                )}
              </div>

              {/* Standalone Warm-Up Warning Bar (right between Title Card and Stickman) */}
              {!daily.warmupCompleted && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 shadow-sm">
                  <span className="flex items-center gap-2.5 font-medium">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                    Warm up wrists &amp; shoulders first to stay injury-free.
                  </span>
                  <button
                    type="button"
                    onClick={() => setWarmupOpen(true)}
                    className="shrink-0 rounded-lg bg-amber-500/25 border border-amber-400/30 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/35 transition"
                  >
                    Warm-Up
                  </button>
                </div>
              )}

              {/* Interactive Stickman */}
              <StickmanViewer step={activeStep} />

              {/* Clean Tabbed Coaching Notes underneath */}
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-3">
                  <button
                    type="button"
                    onClick={() => setInfoTab('cues')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      infoTab === 'cues'
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    1. How to Position ({activeStep.bodyCues.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoTab('mistakes')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      infoTab === 'mistakes'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    2. Mistakes &amp; Fixes ({activeStep.mistakes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoTab('safety')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      infoTab === 'safety'
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    3. Safety Rules ({activeStep.safetyNotes.length})
                  </button>
                </div>

                {infoTab === 'cues' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeStep.bodyCues.map((cue) => (
                      <div key={cue.part} className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3">
                        <div className="text-xs font-semibold text-cyan-300">{cue.part}</div>
                        <p className="mt-1 text-xs text-slate-300 leading-relaxed">{cue.detail}</p>
                      </div>
                    ))}
                  </div>
                )}

                {infoTab === 'mistakes' && (
                  <div className="space-y-2.5">
                    {activeStep.mistakes.map((m) => (
                      <div key={m.mistake} className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3 text-xs space-y-1">
                        <div className="text-rose-300 font-medium">Mistake: {m.mistake}</div>
                        <div className="text-emerald-300">Fix: {m.fix}</div>
                      </div>
                    ))}
                  </div>
                )}

                {infoTab === 'safety' && (
                  <ul className="space-y-2 text-xs text-slate-300">
                    {activeStep.safetyNotes.map((note, idx) => (
                      <li key={idx} className="rounded-xl bg-rose-500/5 border border-rose-500/20 px-3 py-2.5 flex gap-2">
                        <span className="text-rose-400 font-bold">&bull;</span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        ) : (
          <PoseCoachLab
            step={activeStep}
            allSteps={CURRICULUM}
            onSelectStep={(id) => {
              const found = CURRICULUM.find((s) => s.id === id);
              if (found) selectStep(found);
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-4 px-4 sm:px-6 text-center text-xs text-slate-500">
        WindmillLab · Small daily steps build clean, pain-free power. Never train through sharp joint or neck pain.
      </footer>

      <PracticeModal
        open={practiceOpen}
        step={activeStep}
        nextStep={nextStep}
        setsLogged={activeProgress.setsLogged}
        isCompleted={activeProgress.mastered}
        attemptsToday={daily.attemptsToday}
        onClose={() => setPracticeOpen(false)}
        onLogSet={handleLogSet}
        onUndoSet={handleUndoSet}
        onGoToNextStep={() => {
          if (nextStep) selectStep(nextStep);
        }}
      />

      <WarmupModal
        open={warmupOpen}
        warmupDone={daily.warmupCompleted}
        onClose={() => setWarmupOpen(false)}
        onComplete={() =>
          setDaily((prev) => ({
            ...prev,
            date: todayIso(),
            warmupCompleted: true,
          }))
        }
      />

      <TutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onStartStepOne={() => {
          setView('staircase');
          selectStep(CURRICULUM[0]);
        }}
      />

      {/* Reset Progress Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#0d121f] p-5 space-y-4 shadow-2xl">
            <h2 id="reset-dialog-title" className="font-display text-lg font-bold text-white">
              Reset All Progress?
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              This clears all logged sets, completed steps, warm-up status, and today’s attempt count so you can start fresh from Step 1.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={resetAllProgress}
                className="rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Yes, Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ChevronRight,
  Flame,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CURRICULUM, TIER_META } from './data/curriculum';
import type { DailyLog, StepProgress, TierId } from './types';
import { StickmanViewer } from './components/StickmanViewer';
import { DrillTimer } from './components/DrillTimer';
import { WarmupModal } from './components/WarmupModal';
import { PoseCoachLab } from './components/PoseCoachLab';

const PROGRESS_KEY = 'windmill_lab_progress_v1';
const DAILY_KEY = 'windmill_lab_daily_v1';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function App() {
  const [view, setView] = useState<'staircase' | 'coach'>('staircase');
  const [selectedId, setSelectedId] = useState<string>(CURRICULUM[0].id);
  const [warmupOpen, setWarmupOpen] = useState(false);

  const [progressMap, setProgressMap] = useState<Record<string, StepProgress>>(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, StepProgress>) : {};
    } catch {
      return {};
    }
  });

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
    return { date: today, warmupCompleted: false, attemptsToday: 0, secondsTrainedToday: 0 };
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

  const handleLogSet = (secondsTrained: number) => {
    const today = todayIso();
    setProgressMap((prev) => {
      const cur = prev[activeStep.id] ?? { setsLogged: 0, mastered: false };
      return {
        ...prev,
        [activeStep.id]: {
          ...cur,
          setsLogged: cur.setsLogged + 1,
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

  const toggleMastered = (stepId: string) => {
    setProgressMap((prev) => {
      const cur = prev[stepId] ?? { setsLogged: 0, mastered: false };
      return {
        ...prev,
        [stepId]: { ...cur, mastered: !cur.mastered, lastPracticed: todayIso() },
      };
    });
  };

  const activeProgress = progressMap[activeStep.id] ?? { setsLogged: 0, mastered: false };
  const minutesToday = Math.round(daily.secondsTrainedToday / 60);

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
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-white">WindmillLab</h1>
                <span className="hidden sm:inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
                  INJURY-SAFE PROGRESSION
                </span>
              </div>
              <p className="text-xs text-slate-400">
                10-Step Windmill Staircase · Biomechanical Stickman &amp; Pose Coach
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Warm-up button */}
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
              {daily.warmupCompleted ? 'Warmed Up' : '4-Min Warm-Up'}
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
                Camera &amp; Video Coach
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6 space-y-6">
        {/* Daily Pacing & Readiness Banner */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatPill
            icon={<Award className="h-4 w-4 text-cyan-400" />}
            label="Staircase Mastery"
            value={`${masteredCount} / ${CURRICULUM.length} Steps`}
          />
          <StatPill
            icon={<Activity className="h-4 w-4 text-emerald-400" />}
            label="Daily Safe Volume"
            value={`${daily.attemptsToday} sets · ${minutesToday} min`}
          />
          <StatPill
            icon={<ShieldCheck className="h-4 w-4 text-amber-400" />}
            label="Pacing Rule"
            value="Stop before sloppy reps"
          />
          <StatPill
            icon={<Sparkles className="h-4 w-4 text-violet-400" />}
            label="Current Focus"
            value={`Step ${activeStep.number}: ${activeStep.difficulty}`}
          />
        </section>

        {view === 'staircase' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Staircase Ladder */}
            <aside className="lg:col-span-5 space-y-4">
              {(['foundation', 'freezes', 'spins', 'windmill'] as TierId[]).map((tierId) => {
                const meta = TIER_META[tierId];
                const steps = CURRICULUM.filter((s) => s.tier === tierId);
                return (
                  <div
                    key={tierId}
                    className="rounded-2xl border border-slate-800/90 bg-slate-900/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-xs font-mono uppercase tracking-wider font-semibold" style={{ color: meta.accent }}>
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {steps.filter((s) => progressMap[s.id]?.mastered).length}/{steps.length}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {steps.map((step) => {
                        const isSelected = step.id === activeStep.id;
                        const prog = progressMap[step.id];
                        const locked = step.prerequisites.some((p) => !progressMap[p]?.mastered);
                        return (
                          <button
                            key={step.id}
                            type="button"
                            onClick={() => setSelectedId(step.id)}
                            className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left border transition ${
                              isSelected
                                ? 'border-cyan-500/60 bg-cyan-500/10 shadow-md shadow-cyan-500/10'
                                : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                  prog?.mastered
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : isSelected
                                    ? 'bg-cyan-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {prog?.mastered ? <CheckCircle2 className="h-4 w-4" /> : step.number}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-white truncate">{step.title}</div>
                                <div className="text-[11px] text-slate-400 truncate">{step.targetSummary}</div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {locked && !prog?.mastered && (
                                <span title="Prerequisites not yet marked mastered">
                                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                                </span>
                              )}
                              <ChevronRight
                                className={`h-4 w-4 ${isSelected ? 'text-cyan-300' : 'text-slate-600'}`}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </aside>

            {/* Right Active Step Studio */}
            <section className="lg:col-span-7 space-y-5">
              {/* Step Title & Mastery Header */}
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-cyan-300">
                        STEP {activeStep.number} OF {CURRICULUM.length}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-slate-300">
                        {activeStep.difficulty}
                      </span>
                      <span className="text-slate-400">~{activeStep.recommendedMinutes} min/session</span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-bold text-white">
                      {activeStep.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-300">{activeStep.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setView('coach')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Check Form on Camera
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
                      {activeProgress.mastered ? 'Mastered' : 'Mark Mastered'}
                    </button>
                  </div>
                </div>

                {unmetPrereqs.length > 0 && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <div>
                      <strong>Recommended Prerequisites First:</strong> Master{' '}
                      {unmetPrereqs.map((p, idx) => (
                        <span key={p.id}>
                          {idx > 0 && ' and '}
                          <button
                            type="button"
                            onClick={() => setSelectedId(p.id)}
                            className="underline font-semibold hover:text-white"
                          >
                            Step {p.number} ({p.title})
                          </button>
                        </span>
                      ))}{' '}
                      before pushing full attempts here—this protects your wrists, shoulders, and neck.
                    </div>
                  </div>
                )}
              </div>

              {/* Interactive Stickman */}
              <StickmanViewer step={activeStep} />

              {/* Built-in Drill & Rest Timer */}
              <DrillTimer
                step={activeStep}
                setsToday={activeProgress.setsLogged}
                attemptsToday={daily.attemptsToday}
                warmupDone={daily.warmupCompleted}
                onLogSet={handleLogSet}
                onOpenWarmup={() => setWarmupOpen(true)}
              />

              {/* Helpful Info Underneath: Positioning, Mistakes, Safety */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-cyan-300">Exact Body Positioning</h3>
                  <div className="space-y-2.5">
                    {activeStep.bodyCues.map((cue) => (
                      <div key={cue.part} className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3">
                        <div className="text-xs font-semibold text-white">{cue.part}</div>
                        <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">{cue.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 space-y-3">
                    <h3 className="text-sm font-semibold text-amber-300">Common Mistakes &amp; Fixes</h3>
                    <div className="space-y-2.5">
                      {activeStep.mistakes.map((m) => (
                        <div key={m.mistake} className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3 text-xs space-y-1">
                          <div className="text-rose-300 font-medium">Mistake: {m.mistake}</div>
                          <div className="text-emerald-300">Fix: {m.fix}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-2">
                    <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" /> Injury-Prevention Guardrails
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {activeStep.safetyNotes.map((note, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-rose-400">&bull;</span>
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <PoseCoachLab
            step={activeStep}
            allSteps={CURRICULUM}
            onSelectStep={(id) => setSelectedId(id)}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-4 px-4 sm:px-6 text-center text-xs text-slate-500">
        WindmillLab · Small daily steps build clean, pain-free power. Never train through sharp joint or neck pain.
      </footer>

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
    </div>
  );
}

function StatPill({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 px-4 py-3 flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 border border-slate-800">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[11px] text-slate-400">{label}</div>
        <div className="text-xs sm:text-sm font-semibold text-white truncate">{value}</div>
      </div>
    </div>
  );
}

export default App;

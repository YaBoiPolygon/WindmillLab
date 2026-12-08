export type TierId = 'foundation' | 'freezes' | 'spins' | 'windmill';

export type JointKey =
  | 'head'
  | 'neck'
  | 'lShoulder'
  | 'rShoulder'
  | 'lElbow'
  | 'rElbow'
  | 'lWrist'
  | 'rWrist'
  | 'lHip'
  | 'rHip'
  | 'lKnee'
  | 'rKnee'
  | 'lAnkle'
  | 'rAnkle';

export interface Point2D {
  x: number;
  y: number;
}

export type PoseFrame = Record<JointKey, Point2D>;

export interface Keyframe {
  t: number; // normalized 0..1
  label: string;
  cue: string;
  pose: PoseFrame;
  highlightJoints?: JointKey[];
  contactJoints?: JointKey[];
  angleAnnotation?: {
    joint: JointKey;
    text: string;
  };
}

export interface ProgressionStep {
  id: string;
  number: number;
  tier: TierId;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Foundation' | 'Intermediate' | 'Advanced';
  recommendedMinutes: number;
  targetSummary: string;
  timerDefaultSeconds: number;
  timerRestSeconds: number;
  recommendedSets: number;
  maxAttemptsPerSession: number;
  prerequisites: string[];
  /** Biomechanical target mode for Camera / Video Coach */
  coachFocus: 'prep' | 'baby_freeze' | 'stab_freeze' | 'backspin' | 'windmill';
  keyframes: Keyframe[];
  isLoop: boolean;
  bodyCues: {
    part: string;
    detail: string;
  }[];
  mistakes: {
    mistake: string;
    fix: string;
  }[];
  safetyNotes: string[];
}

export interface StepProgress {
  setsLogged: number;
  mastered: boolean;
  lastPracticed?: string;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  warmupCompleted: boolean;
  attemptsToday: number;
  secondsTrainedToday: number;
}

export interface PoseMetrics {
  legSpreadDeg: number | null;
  leftKneeDeg: number | null;
  rightKneeDeg: number | null;
  leftElbowDeg: number | null;
  rightElbowDeg: number | null;
  hipAboveShoulderRatio: number | null; // >0 means hips are higher than shoulders on screen
  headClearanceRatio: number | null; // >0 means head is higher/safer relative to shoulders when inverted
  torsoTiltDeg: number | null;
  confidence: number;
}

export interface CoachAnalysis {
  score: number;
  headline: string;
  status: 'great' | 'adjust' | 'caution';
  feedback: string[];
  metrics: PoseMetrics;
}

export interface TimelineSample {
  timeSec: number;
  score: number;
  legSpreadDeg: number | null;
  hipAboveShoulderRatio: number | null;
  elbowDeg: number | null;
  summary: string;
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  FileVideo,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Square,
  Upload,
  Video,
} from 'lucide-react';
import type { CoachAnalysis, ProgressionStep, TimelineSample } from '../types';
import { askGeminiCoach, evaluateFormForStep } from '../utils/poseCoach';

interface PoseCoachLabProps {
  step: ProgressionStep;
  allSteps: ProgressionStep[];
  onSelectStep: (id: string) => void;
}

const GEMINI_KEY_STORAGE = 'windmill_lab_gemini_key_v1';

// Core upper/lower body skeleton edges (MediaPipe 33 indices)
const POSE_EDGES: Array<[number, number]> = [
  [11, 12], // shoulders
  [11, 23], // left torso
  [12, 24], // right torso
  [23, 24], // hips
  [11, 13],
  [13, 15], // left arm
  [12, 14],
  [14, 16], // right arm
  [23, 25],
  [25, 27], // left leg
  [24, 26],
  [26, 28], // right leg
  [0, 11],
  [0, 12], // head/neck support visual
];

export function PoseCoachLab({ step, allSteps, onSelectStep }: PoseCoachLabProps) {
  const [mode, setMode] = useState<'video' | 'camera'>('video');
  const [modelState, setModelState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [modelError, setModelError] = useState('');

  // Video upload state
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string>('');
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [scanningClip, setScanningClip] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [timeline, setTimeline] = useState<TimelineSample[]>([]);

  // Live camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Live pose evaluation
  const [analysis, setAnalysis] = useState<CoachAnalysis | null>(null);

  // Optional Gemini API coach
  const [apiKey, setApiKey] = useState(() => {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) ?? '';
    } catch {
      return '';
    }
  });
  const [showKey, setShowKey] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiReply, setAiReply] = useState('');
  const [aiError, setAiError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const stepRef = useRef(step);
  stepRef.current = step;

  // Save Gemini key locally only
  useEffect(() => {
    try {
      if (apiKey.trim()) localStorage.setItem(GEMINI_KEY_STORAGE, apiKey.trim());
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      // Ignore storage errors
    }
  }, [apiKey]);

  const ensureLandmarker = useCallback(async (): Promise<PoseLandmarker> => {
    if (landmarkerRef.current) return landmarkerRef.current;
    setModelState('loading');
    setModelError('');
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm',
      );
      let detector: PoseLandmarker;
      try {
        detector = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      } catch {
        detector = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      }
      landmarkerRef.current = detector;
      setModelState('ready');
      return detector;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load MediaPipe Pose model.';
      setModelState('error');
      setModelError(msg);
      throw err;
    }
  }, []);

  const drawSkeletonOverlay = useCallback(
    (landmarks: NormalizedLandmark[] | undefined, evalResult: CoachAnalysis | null) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 360;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);

      if (!landmarks || landmarks.length === 0) return;

      const lineColor =
        evalResult?.status === 'caution'
          ? '#fb7185'
          : evalResult?.status === 'adjust'
          ? '#fbbf24'
          : '#22d3ee';

      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2.5, w * 0.005);
      ctx.strokeStyle = lineColor;

      for (const [aIdx, bIdx] of POSE_EDGES) {
        const a = landmarks[aIdx];
        const b = landmarks[bIdx];
        if (!a || !b) continue;
        if ((a.visibility ?? 1) < 0.3 || (b.visibility ?? 1) < 0.3) continue;
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
      }

      // Draw joints
      for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
        const pt = landmarks[idx];
        if (!pt || (pt.visibility ?? 1) < 0.3) continue;
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, Math.max(4, w * 0.007), 0, Math.PI * 2);
        ctx.fillStyle = idx === 13 || idx === 14 ? '#f59e0b' : '#f8fafc';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();
      }
    },
    [],
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current && mode === 'camera') {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCountdown(null);
  }, [mode]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [stopCamera, videoUrl]);

  // Frame detection loop for active webcam or playing video
  const runDetectionTick = useCallback(() => {
    const video = videoRef.current;
    const detector = landmarkerRef.current;
    if (!video || !detector || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(runDetectionTick);
      return;
    }

    if (video.paused && mode === 'video') {
      rafRef.current = null;
      return;
    }

    const nowMs = performance.now();
    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;
      const result = detector.detectForVideo(video, nowMs);
      const lm = result.landmarks?.[0];
      if (lm) {
        const evalRes = evaluateFormForStep(lm, stepRef.current);
        setAnalysis(evalRes);
        drawSkeletonOverlay(lm, evalRes);
      } else {
        setAnalysis(null);
        drawSkeletonOverlay(undefined, null);
      }
    }

    rafRef.current = requestAnimationFrame(runDetectionTick);
  }, [drawSkeletonOverlay, mode]);

  // Analyze single paused frame
  const analyzeCurrentFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const detector = await ensureLandmarker();
    const res = detector.detectForVideo(video, performance.now());
    const lm = res.landmarks?.[0];
    if (lm) {
      const evalRes = evaluateFormForStep(lm, stepRef.current);
      setAnalysis(evalRes);
      drawSkeletonOverlay(lm, evalRes);
    } else {
      setAnalysis(null);
      drawSkeletonOverlay(undefined, null);
    }
  }, [drawSkeletonOverlay, ensureLandmarker]);

  const startCamera = async () => {
    setCameraError('');
    try {
      await ensureLandmarker();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(runDetectionTick);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start webcam.';
      setCameraError(msg);
      stopCamera();
    }
  };

  const handleDelayedCameraStart = () => {
    setCountdown(5);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      startCamera();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  const handleFileSelected = async (file?: File) => {
    if (!file) return;
    stopCamera();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const nextUrl = URL.createObjectURL(file);
    setVideoUrl(nextUrl);
    setVideoName(file.name);
    setTimeline([]);
    setAnalysis(null);
    setAiReply('');
    setVideoPlaying(false);
    try {
      await ensureLandmarker();
    } catch {
      // Error surfaced via modelError
    }
  };

  const toggleVideoPlay = async () => {
    const v = videoRef.current;
    if (!v || !videoUrl) return;
    if (v.paused) {
      await ensureLandmarker();
      await v.play();
      setVideoPlaying(true);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(runDetectionTick);
    } else {
      v.pause();
      setVideoPlaying(false);
    }
  };

  const scanWholeClip = async () => {
    const v = videoRef.current;
    if (!v || !videoUrl || !Number.isFinite(v.duration) || v.duration <= 0) return;
    v.pause();
    setVideoPlaying(false);
    setScanningClip(true);
    setScanProgress(0);
    setTimeline([]);

    try {
      const detector = await ensureLandmarker();
      const duration = v.duration;
      const sampleCount = Math.min(28, Math.max(8, Math.floor(duration * 3)));
      const samples: TimelineSample[] = [];
      let baseTs = performance.now();

      for (let i = 0; i < sampleCount; i++) {
        const targetTime = Math.min(duration - 0.05, (i / Math.max(1, sampleCount - 1)) * duration);
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            v.removeEventListener('seeked', onSeeked);
            resolve();
          };
          v.addEventListener('seeked', onSeeked);
          v.currentTime = targetTime;
        });

        baseTs += 50;
        const res = detector.detectForVideo(v, baseTs);
        const lm = res.landmarks?.[0];
        if (lm) {
          const evalRes = evaluateFormForStep(lm, stepRef.current);
          if (evalRes.score > 0) {
            samples.push({
              timeSec: Number(targetTime.toFixed(2)),
              score: evalRes.score,
              legSpreadDeg: evalRes.metrics.legSpreadDeg,
              hipAboveShoulderRatio: evalRes.metrics.hipAboveShoulderRatio,
              elbowDeg: evalRes.metrics.leftElbowDeg ?? evalRes.metrics.rightElbowDeg,
              summary: evalRes.feedback[0] ?? evalRes.headline,
            });
          }
          drawSkeletonOverlay(lm, evalRes);
          setAnalysis(evalRes);
        }
        setScanProgress(Math.round(((i + 1) / sampleCount) * 100));
      }

      setTimeline(samples);
    } finally {
      setScanningClip(false);
    }
  };

  const jumpToTimestamp = (timeSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    setVideoPlaying(false);
    v.currentTime = timeSec;
  };

  const captureFrameAndAskGemini = async () => {
    const v = videoRef.current;
    if (!v || v.readyState < 2) {
      setAiError('Load a video or turn on the camera first so a frame can be captured.');
      return;
    }
    if (!apiKey.trim()) {
      setAiError('Paste your Gemini API key above first (or use the free built-in Pose Coach below).');
      return;
    }

    setAiBusy(true);
    setAiError('');
    try {
      const cap = document.createElement('canvas');
      const scale = Math.min(1, 720 / (v.videoWidth || 720));
      cap.width = Math.round((v.videoWidth || 640) * scale);
      cap.height = Math.round((v.videoHeight || 360) * scale);
      const cctx = cap.getContext('2d');
      if (!cctx) throw new Error('Could not capture frame.');
      cctx.drawImage(v, 0, 0, cap.width, cap.height);
      const dataUrl = cap.toDataURL('image/jpeg', 0.82);
      const base64 = dataUrl.split(',')[1];

      const m = analysis?.metrics;
      const metricsSummary = m
        ? `Score ${analysis?.score}/100, Leg V-Spread: ${m.legSpreadDeg ?? 'N/A'}°, Left/Right Knee: ${m.leftKneeDeg ?? 'N/A'}°/${m.rightKneeDeg ?? 'N/A'}°, Elbows: ${m.leftElbowDeg ?? 'N/A'}°/${m.rightElbowDeg ?? 'N/A'}°, Hip-above-shoulder ratio: ${m.hipAboveShoulderRatio ?? 'N/A'}`
        : 'No pose metrics measured on this frame yet.';

      const reply = await askGeminiCoach({
        apiKey: apiKey.trim(),
        step,
        imagesBase64: [base64],
        metricsSummary,
        userQuestion: aiQuestion.trim() || undefined,
      });
      setAiReply(reply);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gemini request failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const lowestMoment =
    timeline.length > 0
      ? timeline.reduce((min, cur) => (cur.score < min.score ? cur : min), timeline[0])
      : null;

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-mono text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            REAL-TIME POSE &amp; VIDEO FORM COACH
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            Analyze Your Body Position
          </h2>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Upload a clip of your attempt (best for floor moves!) or turn on your live webcam. MediaPipe tracks 33 body landmarks locally in your browser to measure V-leg spread, knee lock, stab elbow angle, and hip height.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Target progression step for form analysis"
            value={step.id}
            onChange={(e) => onSelectStep(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            {allSteps.map((s) => (
              <option key={s.id} value={s.id}>
                Step {s.number}: {s.title}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setMode('video');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'video' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileVideo className="h-3.5 w-3.5" />
              Upload Video
            </button>
            <button
              type="button"
              onClick={() => {
                setVideoPlaying(false);
                setMode('camera');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'camera' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Live Camera
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Video / Webcam Viewport */}
        <div className="xl:col-span-7 space-y-4">
          <div className="relative rounded-2xl border border-slate-800 bg-[#070a11] overflow-hidden aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              src={mode === 'video' ? videoUrl ?? undefined : undefined}
              playsInline
              muted={mode === 'camera'}
              onSeeked={() => {
                if (mode === 'video' && !scanningClip) void analyzeCurrentFrame();
              }}
              onEnded={() => setVideoPlaying(false)}
              className={`w-full h-full object-contain ${
                mode === 'camera' && mirrorCamera ? '-scale-x-100' : ''
              } ${!videoUrl && mode === 'video' ? 'hidden' : ''} ${
                !cameraActive && mode === 'camera' ? 'hidden' : ''
              }`}
            />
            <canvas
              ref={canvasRef}
              className={`pointer-events-none absolute inset-0 w-full h-full object-contain ${
                mode === 'camera' && mirrorCamera ? '-scale-x-100' : ''
              }`}
            />

            {/* Empty Video Upload Dropzone */}
            {mode === 'video' && !videoUrl && (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                className="p-8 text-center max-w-md space-y-3"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-cyan-300">
                  <Upload className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-semibold text-white">
                  Drop an attempt video here
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Tip: Place your phone 2–3 meters away at floor height (side or 45° angle) so your whole body stays visible from hands to toes.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition"
                >
                  <Video className="h-4 w-4" />
                  Choose Video Clip
                </button>
              </div>
            )}

            {/* Empty Live Camera Placeholder */}
            {mode === 'camera' && !cameraActive && (
              <div className="p-8 text-center max-w-md space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-cyan-300">
                  <Camera className="h-6 w-6" />
                </div>
                {countdown !== null ? (
                  <>
                    <div className="font-mono text-5xl font-bold text-amber-300">{countdown}</div>
                    <p className="text-xs text-slate-300">Step onto your mat — camera starts automatically!</p>
                  </>
                ) : (
                  <>
                    <h3 className="font-display text-lg font-semibold text-white">
                      Real-Time Mat Camera Coach
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      All webcam processing happens locally in your browser—no video leaves your device. Use the 5s delay so you have time to get into position.
                    </p>
                    {cameraError && (
                      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                        {cameraError}
                      </div>
                    )}
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition"
                      >
                        <Camera className="h-4 w-4" />
                        Start Now
                      </button>
                      <button
                        type="button"
                        onClick={handleDelayedCameraStart}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
                      >
                        5s Countdown Start
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Loading Overlay */}
            {modelState === 'loading' && (
              <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-slate-950/90 border border-slate-700 px-3 py-1 text-xs text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading Pose AI model...
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            hidden
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />

          {modelError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              Pose model could not load ({modelError}). Make sure you have internet access for the MediaPipe model download, or use the Gemini Frame Coach below.
            </div>
          )}

          {/* Controls below viewport */}
          {mode === 'video' && videoUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleVideoPlay}
                  disabled={scanningClip}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  {videoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {videoPlaying ? 'Pause' : 'Play & Track'}
                </button>
                <button
                  type="button"
                  onClick={scanWholeClip}
                  disabled={scanningClip}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
                >
                  {scanningClip ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {scanningClip ? `Scanning ${scanProgress}%` : 'Scan Full Clip'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 truncate max-w-[160px]">{videoName}</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Replace
                </button>
              </div>
            </div>
          )}

          {mode === 'camera' && cameraActive && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/50 px-4 py-3">
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 px-3.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Camera
              </button>
              <button
                type="button"
                onClick={() => setMirrorCamera((m) => !m)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                {mirrorCamera ? 'Mirrored: On' : 'Mirrored: Off'}
              </button>
            </div>
          )}

          {/* Timeline Chart for Full Clip Scan */}
          {timeline.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
                  Clip Biomechanics Timeline (Click any bar to inspect)
                </span>
                {lowestMoment && (
                  <button
                    type="button"
                    onClick={() => jumpToTimestamp(lowestMoment.timeSec)}
                    className="text-xs text-amber-300 hover:underline font-medium"
                  >
                    Jump to weakest frame ({lowestMoment.timeSec}s · {lowestMoment.score}/100)
                  </button>
                )}
              </div>

              <div className="flex items-end gap-1 h-24 pt-2">
                {timeline.map((sample, idx) => {
                  const color =
                    sample.score >= 85
                      ? 'bg-emerald-400'
                      : sample.score >= 65
                      ? 'bg-cyan-400'
                      : 'bg-amber-400';
                  return (
                    <button
                      key={idx}
                      type="button"
                      title={`${sample.timeSec}s · Score ${sample.score}/100 · ${sample.summary}`}
                      onClick={() => jumpToTimestamp(sample.timeSec)}
                      style={{ height: `${Math.max(18, sample.score)}%` }}
                      className={`flex-1 rounded-t-sm ${color} opacity-80 hover:opacity-100 transition`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Live Metrics, Advice & Optional Gemini AI */}
        <div className="xl:col-span-5 space-y-4">
          {/* Form Score & Live Advice Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Target: Step {step.number} · {step.title}
              </span>
              {analysis && analysis.score > 0 && (
                <span
                  className={`font-mono text-sm font-bold px-2.5 py-0.5 rounded-full ${
                    analysis.status === 'caution'
                      ? 'bg-rose-500/20 text-rose-300'
                      : analysis.score >= 85
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  Form {analysis.score}/100
                </span>
              )}
            </div>

            {analysis ? (
              <>
                <div className="flex items-start gap-2.5">
                  {analysis.status === 'caution' ? (
                    <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
                  )}
                  <div className="text-sm font-semibold text-white">{analysis.headline}</div>
                </div>

                {/* Live Angle Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <MetricTile
                    label="Leg V-Spread"
                    value={analysis.metrics.legSpreadDeg !== null ? `${analysis.metrics.legSpreadDeg}°` : '—'}
                    target="Target > 95°"
                  />
                  <MetricTile
                    label="Knee Straightness"
                    value={
                      analysis.metrics.leftKneeDeg !== null || analysis.metrics.rightKneeDeg !== null
                        ? `${analysis.metrics.leftKneeDeg ?? '—'}° / ${analysis.metrics.rightKneeDeg ?? '—'}°`
                        : '—'
                    }
                    target="Target > 155°"
                  />
                  <MetricTile
                    label="Elbow Angles (L/R)"
                    value={
                      analysis.metrics.leftElbowDeg !== null || analysis.metrics.rightElbowDeg !== null
                        ? `${analysis.metrics.leftElbowDeg ?? '—'}° / ${analysis.metrics.rightElbowDeg ?? '—'}°`
                        : '—'
                    }
                    target="Stab ~ 90°"
                  />
                  <MetricTile
                    label="Hip Elevation"
                    value={
                      analysis.metrics.hipAboveShoulderRatio !== null
                        ? analysis.metrics.hipAboveShoulderRatio > 0
                          ? `+${analysis.metrics.hipAboveShoulderRatio}`
                          : `${analysis.metrics.hipAboveShoulderRatio}`
                        : '—'
                    }
                    target="Positive = High Hips"
                  />
                </div>

                <ul className="space-y-2 border-t border-slate-800 pt-3">
                  {analysis.feedback.map((item, idx) => (
                    <li key={idx} className="text-xs text-slate-200 leading-relaxed flex gap-2">
                      <span className="text-cyan-400 font-bold">&bull;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Play your video, click <strong>Scan Full Clip</strong>, or start the live camera to see real-time joint angles and coaching feedback here.
              </div>
            )}
          </div>

          {/* Optional Gemini AI Deep Coach */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-violet-400" />
                <h3 className="text-sm font-semibold text-white">Gemini Vision Coach (Optional)</h3>
              </div>
              <span className="text-[11px] text-slate-400">Stored locally only</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste Google AI Studio Gemini API key..."
                className="flex-1 min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="rounded-xl border border-slate-700 p-2 text-slate-400 hover:text-white"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Optional question (e.g. Why do my heels drop on the catch?)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={captureFrameAndAskGemini}
              disabled={aiBusy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500/20 border border-violet-500/40 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/30 disabled:opacity-50 transition"
            >
              {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {aiBusy ? 'Analyzing Frame with Gemini...' : 'Analyze Current Frame with Gemini'}
            </button>

            {aiError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {aiError}
              </div>
            )}

            {aiReply && (
              <div className="rounded-xl border border-violet-500/30 bg-slate-950/80 p-3.5 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                {aiReply}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricTile({ label, value, target }: { label: string; value: string; target: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono text-base font-bold text-white">{value}</div>
      <div className="text-[10px] text-cyan-400/80">{target}</div>
    </div>
  );
}

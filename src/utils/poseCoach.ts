import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { CoachAnalysis, PoseMetrics, ProgressionStep } from '../types';

// MediaPipe 33 landmark indices
const NOSE = 0;
const L_SHOULDER = 11;
const R_SHOULDER = 12;
const L_ELBOW = 13;
const R_ELBOW = 14;
const L_WRIST = 15;
const R_WRIST = 16;
const L_HIP = 23;
const R_HIP = 24;
const L_KNEE = 25;
const R_KNEE = 26;
const L_ANKLE = 27;
const R_ANKLE = 28;

function angleBetweenPoints(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): number | null {
  const vis = Math.min(a.visibility ?? 1, b.visibility ?? 1, c.visibility ?? 1);
  if (vis < 0.35) return null;
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-5 || mag2 < 1e-5) return null;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return Math.round((Math.acos(cos) * 180) / Math.PI);
}

function legVAngle(landmarks: NormalizedLandmark[]): number | null {
  const lh = landmarks[L_HIP];
  const rh = landmarks[R_HIP];
  const la = landmarks[L_ANKLE];
  const ra = landmarks[R_ANKLE];
  if (!lh || !rh || !la || !ra) return null;
  if (Math.min(lh.visibility ?? 1, rh.visibility ?? 1, la.visibility ?? 1, ra.visibility ?? 1) < 0.35) return null;

  const midHip = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2, z: 0, visibility: 1 };
  return angleBetweenPoints(la, midHip, ra);
}

export function computePoseMetrics(landmarks: NormalizedLandmark[]): PoseMetrics {
  const ls = landmarks[L_SHOULDER];
  const rs = landmarks[R_SHOULDER];
  const lh = landmarks[L_HIP];
  const rh = landmarks[R_HIP];
  const nose = landmarks[NOSE];

  const legSpreadDeg = legVAngle(landmarks);
  const leftKneeDeg = angleBetweenPoints(landmarks[L_HIP], landmarks[L_KNEE], landmarks[L_ANKLE]);
  const rightKneeDeg = angleBetweenPoints(landmarks[R_HIP], landmarks[R_KNEE], landmarks[R_ANKLE]);
  const leftElbowDeg = angleBetweenPoints(landmarks[L_SHOULDER], landmarks[L_ELBOW], landmarks[L_WRIST]);
  const rightElbowDeg = angleBetweenPoints(landmarks[R_SHOULDER], landmarks[R_ELBOW], landmarks[R_WRIST]);

  let hipAboveShoulderRatio: number | null = null;
  let headClearanceRatio: number | null = null;
  let torsoTiltDeg: number | null = null;

  if (ls && rs && lh && rh) {
    const midShoulderY = (ls.y + rs.y) / 2;
    const midShoulderX = (ls.x + rs.x) / 2;
    const midHipY = (lh.y + rh.y) / 2;
    const midHipX = (lh.x + rh.x) / 2;
    const torsoLen = Math.max(0.06, Math.hypot(midHipX - midShoulderX, midHipY - midShoulderY));

    // In screen coords y=0 is top, y=1 is bottom, so shoulderY - hipY > 0 means hips are HIGHER than shoulders
    hipAboveShoulderRatio = Number(((midShoulderY - midHipY) / torsoLen).toFixed(2));
    torsoTiltDeg = Math.round((Math.atan2(midShoulderY - midHipY, midHipX - midShoulderX) * 180) / Math.PI);

    if (nose && (nose.visibility ?? 1) > 0.35) {
      // Positive means head is above shoulder line; negative means head dropped below shoulders
      headClearanceRatio = Number(((midShoulderY - nose.y) / torsoLen).toFixed(2));
    }
  }

  const visList = [ls, rs, lh, rh, landmarks[L_ANKLE], landmarks[R_ANKLE]].map((p) => p?.visibility ?? 0.5);
  const confidence = Math.round((visList.reduce((a, b) => a + b, 0) / visList.length) * 100);

  return {
    legSpreadDeg,
    leftKneeDeg,
    rightKneeDeg,
    leftElbowDeg,
    rightElbowDeg,
    hipAboveShoulderRatio,
    headClearanceRatio,
    torsoTiltDeg,
    confidence,
  };
}

export function evaluateFormForStep(landmarks: NormalizedLandmark[], step: ProgressionStep): CoachAnalysis {
  const metrics = computePoseMetrics(landmarks);
  const feedback: string[] = [];
  let score = 84;
  let status: CoachAnalysis['status'] = 'great';

  if (metrics.confidence < 45) {
    return {
      score: 0,
      headline: 'Step further back so your whole body fits in frame',
      status: 'adjust',
      feedback: ['Make sure head, hands, hips, and both feet are clearly visible with good lighting.'],
      metrics,
    };
  }

  const avgKnee =
    metrics.leftKneeDeg !== null && metrics.rightKneeDeg !== null
      ? Math.round((metrics.leftKneeDeg + metrics.rightKneeDeg) / 2)
      : metrics.leftKneeDeg ?? metrics.rightKneeDeg;

  const bentElbow =
    metrics.leftElbowDeg !== null && metrics.rightElbowDeg !== null
      ? Math.min(metrics.leftElbowDeg, metrics.rightElbowDeg)
      : metrics.leftElbowDeg ?? metrics.rightElbowDeg;

  if (step.coachFocus === 'prep') {
    if (metrics.legSpreadDeg !== null) {
      if (metrics.legSpreadDeg >= 95) {
        score += 8;
        feedback.push(`Great V-spread (${metrics.legSpreadDeg}°) — strong base for rotational torque.`);
      } else if (metrics.legSpreadDeg < 75 && step.id === 'wide-v-straddle') {
        score -= 14;
        status = 'adjust';
        feedback.push(`Open your V-straddle wider (currently ${metrics.legSpreadDeg}°; aim for 95°+).`);
      }
    }
    if (avgKnee !== null && avgKnee < 150 && step.id === 'wide-v-straddle') {
      score -= 14;
      status = 'adjust';
      feedback.push(`Lock both knees straighter (currently ~${avgKnee}°).`);
    }
    if (step.id === 'wrist-hollow-prep' && metrics.leftElbowDeg !== null && metrics.leftElbowDeg < 155) {
      score -= 12;
      status = 'adjust';
      feedback.push(`Keep elbows locked straight (~${metrics.leftElbowDeg}° detected) during planche leans.`);
    }
  } else if (step.coachFocus === 'baby_freeze') {
    if (bentElbow !== null) {
      if (bentElbow >= 70 && bentElbow <= 115) {
        score += 8;
        feedback.push(`Solid ~90° elbow shelf (${bentElbow}°) supporting your side.`);
      } else {
        score -= 12;
        status = 'adjust';
        feedback.push(`Adjust your stab elbow closer to ~90° (currently ${bentElbow}°) for a stable shelf.`);
      }
    }
    if (metrics.hipAboveShoulderRatio !== null && metrics.hipAboveShoulderRatio > 0.1) {
      score += 6;
      feedback.push('Good hip elevation above your shoulders!');
    } else {
      score -= 10;
      status = 'adjust';
      feedback.push('Stack your hips higher above your shoulder line by leaning slightly forward.');
    }
  } else if (step.coachFocus === 'stab_freeze') {
    if (bentElbow !== null) {
      if (bentElbow >= 72 && bentElbow <= 115) {
        score += 6;
        feedback.push(`Clean stab elbow angle (${bentElbow}°). Keep it tucked into your soft ab pocket.`);
      } else if (bentElbow < 65) {
        score -= 12;
        status = 'adjust';
        feedback.push(`Elbow is overly collapsed (${bentElbow}°)—push slightly back up toward ~90°.`);
      } else {
        score -= 10;
        status = 'adjust';
        feedback.push(`Bend your stab elbow deeper (~90°, currently ${bentElbow}°) so it locks under your core.`);
      }
    }
    if (metrics.hipAboveShoulderRatio !== null) {
      if (metrics.hipAboveShoulderRatio >= 0.15) {
        score += 8;
        feedback.push('Hips are elevated above shoulders—great seesaw balance!');
      } else {
        score -= 14;
        status = 'adjust';
        feedback.push('Hips are too low—dip chest slightly toward the mat to raise hips higher.');
      }
    }
    if (metrics.legSpreadDeg !== null && metrics.legSpreadDeg < 85) {
      score -= 10;
      feedback.push(`Flare your legs wider into a V (currently ${metrics.legSpreadDeg}°, target >90°).`);
    }
    if (metrics.headClearanceRatio !== null && metrics.headClearanceRatio < -0.35) {
      score -= 14;
      status = 'caution';
      feedback.push('Safety check: keep your head hovering off the floor rather than dropping weight onto your neck.');
    }
  } else {
    // backspin or windmill
    if (metrics.legSpreadDeg !== null) {
      if (metrics.legSpreadDeg >= 95) {
        score += 8;
        feedback.push(`Awesome wide V-legs (${metrics.legSpreadDeg}°) generating clean rotational momentum!`);
      } else {
        score -= 16;
        status = 'adjust';
        feedback.push(`Legs are closing (${metrics.legSpreadDeg}°)—keep pushing both heels wide (>95°)!`);
      }
    }
    if (avgKnee !== null) {
      if (avgKnee >= 155) {
        score += 6;
        feedback.push(`Clean straight knees (~${avgKnee}°).`);
      } else {
        score -= 14;
        status = 'adjust';
        feedback.push(`Straighten your knees more (~${avgKnee}° detected)—bent knees stall the spin.`);
      }
    }
    if (metrics.hipAboveShoulderRatio !== null) {
      if (metrics.hipAboveShoulderRatio >= 0.12) {
        feedback.push('Good hip elevation above your upper back/shoulders.');
      } else {
        score -= 14;
        status = 'adjust';
        feedback.push('Lift hips higher over your upper shoulder blades—avoid dropping onto your lower back.');
      }
    }
    if (metrics.headClearanceRatio !== null && metrics.headClearanceRatio < -0.45) {
      score -= 10;
      status = 'caution';
      feedback.push('Keep your neck protected—avoid slamming or compressing your head during transitions.');
    }
  }

  if (feedback.length === 0) {
    feedback.push('Solid body alignment! Hold steady and keep reps smooth and controlled.');
  }

  score = Math.max(25, Math.min(99, score));
  if (score < 65 && status === 'great') status = 'adjust';

  const headline =
    status === 'caution'
      ? 'Protect your neck & joints — adjust alignment'
      : score >= 85
      ? 'Clean form! Keep that tension consistent'
      : 'Good attempt — refine the cues below';

  return { score, headline, status, feedback, metrics };
}

export async function askGeminiCoach(params: {
  apiKey: string;
  step: ProgressionStep;
  imagesBase64: string[];
  metricsSummary: string;
  userQuestion?: string;
}): Promise<string> {
  const { apiKey, step, imagesBase64, metricsSummary, userQuestion } = params;
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];

  const promptText = [
    `You are an encouraging, safety-first breakdance (b-boying) coach specializing in teaching the Windmill progression step by step without injury.`,
    `The student is currently practicing Step ${step.number}: "${step.title}" (${step.subtitle}).`,
    `Measured pose biomechanics from MediaPipe: ${metricsSummary}`,
    userQuestion ? `Student question: ${userQuestion}` : '',
    `Inspect the captured frame(s) carefully and give concise, actionable coaching in 3 short sections:`,
    `1) **What Looks Good** (1-2 specific observations)`,
    `2) **Top 2 Adjustments** (exact body tweaks for elbow stab, shoulder roll, hip height, or V-leg straightness)`,
    `3) **Injury-Safety Check** (wrist/shoulder/neck protection reminder tailored to what you see).`,
    `Keep your response under 180 words and super practical.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [
    { text: promptText },
    ...imagesBase64.map((b64) => ({
      inline_data: { mime_type: 'image/jpeg', data: b64 },
    })),
  ];

  let lastError = 'Gemini request failed.';
  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 420 },
        }),
      },
    );

    if (res.ok) {
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n').trim();
      if (text) return text;
      lastError = 'Gemini returned an empty response.';
    } else {
      const errText = await res.text().catch(() => '');
      lastError = `HTTP ${res.status}: ${errText.slice(0, 180)}`;
      if (res.status === 400 || res.status === 401 || res.status === 403) break;
    }
  }

  throw new Error(lastError);
}

import { birthdayConfig } from '../config/birthdayConfig';

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface BlowEvaluationInput {
  blendshapes?: BlendshapeCategory[];
  landmarks?: NormalizedLandmark[];
  micLevel?: number;
  micAssistEnabled?: boolean;
  threshold?: number;
}

export interface BlowEvaluationResult {
  /** Combined confidence score in [0, 1] */
  score: number;
  /** Pure computer vision confidence score in [0, 1] */
  cvScore: number;
  /** Microphone wind/puff score in [0, 1] */
  micScore: number;
  /** Whether the frame crosses the blow threshold */
  isBlowing: boolean;
  /** Interpreted mouth pose for UI feedback */
  mouthPose: 'none' | 'neutral' | 'pursed' | 'open';
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function distance2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function getBlendshapeMap(categories?: BlendshapeCategory[]): Record<string, number> {
  const map: Record<string, number> = {};
  if (!categories) return map;
  for (const item of categories) {
    map[item.categoryName] = item.score;
  }
  return map;
}

/**
 * Evaluates whether a user is making a "blowing out candles" facial pose
 * using MediaPipe FaceLandmarker blendshapes and normalized 468-point geometry.
 */
export function evaluateBlowFrame(input: BlowEvaluationInput): BlowEvaluationResult {
  const threshold = input.threshold ?? birthdayConfig.cv.blowThreshold;
  const micScore = input.micAssistEnabled ? clamp01(input.micLevel ?? 0) : 0;

  const hasLandmarks = Boolean(input.landmarks && input.landmarks.length >= 455);
  const hasBlendshapes = Boolean(input.blendshapes && input.blendshapes.length > 0);

  if (!hasLandmarks && !hasBlendshapes) {
    const fallbackScore = input.micAssistEnabled ? micScore * 0.85 : 0;
    return {
      score: fallbackScore,
      cvScore: 0,
      micScore,
      isBlowing: fallbackScore >= threshold,
      mouthPose: 'none',
    };
  }

  let blendshapeScore = 0;
  let smilePenalty = 0;
  let jawPenalty = 0;

  if (hasBlendshapes) {
    const bs = getBlendshapeMap(input.blendshapes);
    const pucker = bs['mouthPucker'] ?? 0;
    const funnel = bs['mouthFunnel'] ?? 0;
    const cheekPuff = bs['cheekPuff'] ?? 0;
    const smile = ((bs['mouthSmileLeft'] ?? 0) + (bs['mouthSmileRight'] ?? 0)) * 0.5;
    const jawOpen = bs['jawOpen'] ?? 0;

    // Pucker is the strongest indicator of blowing; funnel and cheek puff reinforce it.
    blendshapeScore = clamp01(pucker * 0.95 + funnel * 0.42 + cheekPuff * 0.25);
    smilePenalty = Math.max(0, smile - 0.32) * 0.65;
    jawPenalty = Math.max(0, jawOpen - 0.35) * 0.75;
  }

  let geometryScore = 0;
  let mouthPose: BlowEvaluationResult['mouthPose'] = 'neutral';

  if (hasLandmarks && input.landmarks) {
    const lm = input.landmarks;
    const leftCheek = lm[234];
    const rightCheek = lm[454];
    const leftCorner = lm[61];
    const rightCorner = lm[291];
    const upperInner = lm[13];
    const lowerInner = lm[14];

    const faceWidth = Math.max(0.001, distance2D(leftCheek, rightCheek));
    const mouthWidth = distance2D(leftCorner, rightCorner) / faceWidth;
    const mouthGap = distance2D(upperInner, lowerInner) / faceWidth;

    // Neutral mouth width is ~0.34-0.44 of faceWidth; pursed/blowing narrows to ~0.20-0.31.
    const narrowness = clamp01((0.36 - mouthWidth) / 0.14);
    const aspectRatio = mouthGap / Math.max(0.05, mouthWidth);

    // Ideal blow aperture is small and rounded (not tightly shut, not wide open yawning).
    const roundedOpening =
      mouthGap > 0.008 && mouthGap < 0.16 ? clamp01((aspectRatio - 0.08) / 0.28) : 0;

    if (mouthGap >= 0.16) {
      mouthPose = 'open';
    } else if (narrowness > 0.35 || blendshapeScore > 0.4) {
      mouthPose = 'pursed';
    }

    geometryScore = clamp01(narrowness * 0.65 + roundedOpening * 0.35);
  }

  const rawCv = hasBlendshapes
    ? blendshapeScore * 0.72 + geometryScore * 0.28
    : geometryScore;

  const cvScore = clamp01(rawCv - smilePenalty - jawPenalty);

  let combinedScore = cvScore;
  if (input.micAssistEnabled) {
    const w = birthdayConfig.cv.micAssistWeight;
    // Hybrid assist: strong CV alone still triggers, and mic wind boosts soft puckers.
    combinedScore = clamp01(Math.max(cvScore, cvScore * (1 - w * 0.4) + micScore * w));
  }

  return {
    score: combinedScore,
    cvScore,
    micScore,
    isBlowing: combinedScore >= threshold,
    mouthPose,
  };
}

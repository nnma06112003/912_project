import { describe, expect, it } from 'vitest';
import { evaluateBlowFrame, type NormalizedLandmark } from './blowScoring';

function makeMockLandmarks(mouthWidthRatio: number, mouthGapRatio: number): NormalizedLandmark[] {
  const landmarks: NormalizedLandmark[] = Array.from({ length: 468 }, () => ({
    x: 0.5,
    y: 0.5,
  }));

  // Face width = 0.5 (from 0.25 to 0.75)
  landmarks[234] = { x: 0.25, y: 0.5 };
  landmarks[454] = { x: 0.75, y: 0.5 };

  const halfMouthWidth = (mouthWidthRatio * 0.5) / 2;
  const halfGap = (mouthGapRatio * 0.5) / 2;

  landmarks[61] = { x: 0.5 - halfMouthWidth, y: 0.65 };
  landmarks[291] = { x: 0.5 + halfMouthWidth, y: 0.65 };
  landmarks[13] = { x: 0.5, y: 0.65 - halfGap };
  landmarks[14] = { x: 0.5, y: 0.65 + halfGap };

  return landmarks;
}

describe('evaluateBlowFrame', () => {
  it('returns zero score when no face is detected', () => {
    const res = evaluateBlowFrame({});
    expect(res.score).toBe(0);
    expect(res.isBlowing).toBe(false);
    expect(res.mouthPose).toBe('none');
  });

  it('detects blowing when mouthPucker is strong and lips are narrowed', () => {
    const landmarks = makeMockLandmarks(0.24, 0.05);
    const res = evaluateBlowFrame({
      landmarks,
      blendshapes: [
        { categoryName: 'mouthPucker', score: 0.78 },
        { categoryName: 'mouthFunnel', score: 0.35 },
        { categoryName: 'mouthSmileLeft', score: 0.05 },
        { categoryName: 'mouthSmileRight', score: 0.05 },
        { categoryName: 'jawOpen', score: 0.08 },
      ],
    });

    expect(res.isBlowing).toBe(true);
    expect(res.cvScore).toBeGreaterThan(0.6);
    expect(res.mouthPose).toBe('pursed');
  });

  it('does not trigger on a wide smile or neutral resting face', () => {
    const smileLandmarks = makeMockLandmarks(0.45, 0.03);
    const smileRes = evaluateBlowFrame({
      landmarks: smileLandmarks,
      blendshapes: [
        { categoryName: 'mouthPucker', score: 0.08 },
        { categoryName: 'mouthSmileLeft', score: 0.8 },
        { categoryName: 'mouthSmileRight', score: 0.8 },
        { categoryName: 'jawOpen', score: 0.1 },
      ],
    });

    expect(smileRes.isBlowing).toBe(false);
    expect(smileRes.cvScore).toBeLessThan(0.2);
  });

  it('does not trigger on a wide yawn (high jawOpen)', () => {
    const yawnLandmarks = makeMockLandmarks(0.36, 0.24);
    const res = evaluateBlowFrame({
      landmarks: yawnLandmarks,
      blendshapes: [
        { categoryName: 'mouthPucker', score: 0.2 },
        { categoryName: 'jawOpen', score: 0.85 },
      ],
    });

    expect(res.isBlowing).toBe(false);
    expect(res.mouthPose).toBe('open');
  });

  it('boosts detection when micAssistEnabled is active with wind noise', () => {
    const softPuckerLandmarks = makeMockLandmarks(0.3, 0.04);
    const res = evaluateBlowFrame({
      landmarks: softPuckerLandmarks,
      blendshapes: [{ categoryName: 'mouthPucker', score: 0.35 }],
      micAssistEnabled: true,
      micLevel: 0.7,
    });

    expect(res.isBlowing).toBe(true);
    expect(res.micScore).toBe(0.7);
  });
});

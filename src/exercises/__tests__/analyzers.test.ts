import { describe, expect, it } from 'vitest';
import { BicepCurlAnalyzer, scoreBicepCurlRep } from '@/exercises/bicepCurlAnalyzer';
import { PushupAnalyzer, scorePushupRep } from '@/exercises/pushupAnalyzer';
import { SquatAnalyzer, scoreSquatRep } from '@/exercises/squatAnalyzer';
import { LandmarkIndex, type PoseFrame, type PoseLandmark } from '@/types/pose';

function baseLandmarks(visibility = 0.95): PoseLandmark[] {
  return Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility,
    presence: visibility,
  }));
}

function makeSquatPose(kneeAngleDeg: number, torsoLeanDeg: number, visibility = 0.95): PoseLandmark[] {
  const arr = baseLandmarks(visibility);
  const thighLen = 0.2;
  const rad = (kneeAngleDeg * Math.PI) / 180;
  const hipX = 0.45 - thighLen * Math.sin(rad);
  const hipY = 0.72 + thighLen * Math.cos(rad);

  const torsoLen = 0.24;
  const leanRad = (torsoLeanDeg * Math.PI) / 180;
  const shoulderX = hipX + torsoLen * Math.sin(leanRad);
  const shoulderY = hipY - torsoLen * Math.cos(leanRad);

  arr[LandmarkIndex.NOSE] = { x: shoulderX, y: Math.max(0.08, shoulderY - 0.1), z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_SHOULDER] = { x: shoulderX - 0.06, y: shoulderY, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_SHOULDER] = { x: shoulderX + 0.06, y: shoulderY, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_HIP] = { x: hipX - 0.05, y: hipY, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_HIP] = { x: hipX + 0.05, y: hipY, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_KNEE] = { x: 0.45 - 0.05, y: 0.72, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_KNEE] = { x: 0.45 + 0.05, y: 0.72, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_ANKLE] = { x: 0.45 - 0.05, y: 0.9, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_ANKLE] = { x: 0.45 + 0.05, y: 0.9, z: 0, visibility, presence: visibility };

  return arr;
}

function makePushupPose(elbowAngleDeg: number, visibility = 0.95): PoseLandmark[] {
  const arr = baseLandmarks(visibility);
  // Horizontal plank along y=0.65: ankle(0.82,0.65) -> hip(0.56,0.65) -> shoulder(0.32,0.65)
  // Upper arm points straight down-ish or angled; compute wrist relative to elbow at (0.32, 0.78)
  const shoulder = { x: 0.32, y: 0.65, z: 0, visibility, presence: visibility };
  const elbow = { x: 0.32, y: 0.78, z: 0, visibility, presence: visibility };
  const rad = (elbowAngleDeg * Math.PI) / 180;
  // Vector elbow->shoulder is (0, -1). Rotate by rad to place wrist at bottom (0.14 length)
  const wrist = {
    x: elbow.x + 0.14 * Math.sin(rad),
    y: elbow.y - 0.14 * Math.cos(rad),
    z: 0,
    visibility,
    presence: visibility,
  };

  arr[LandmarkIndex.NOSE] = { x: 0.24, y: 0.6, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_SHOULDER] = shoulder;
  arr[LandmarkIndex.RIGHT_SHOULDER] = shoulder;
  arr[LandmarkIndex.LEFT_ELBOW] = elbow;
  arr[LandmarkIndex.RIGHT_ELBOW] = elbow;
  arr[LandmarkIndex.LEFT_WRIST] = wrist;
  arr[LandmarkIndex.RIGHT_WRIST] = wrist;
  arr[LandmarkIndex.LEFT_HIP] = { x: 0.56, y: 0.65, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_HIP] = { x: 0.56, y: 0.65, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_ANKLE] = { x: 0.82, y: 0.35, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_ANKLE] = { x: 0.82, y: 0.35, z: 0, visibility, presence: visibility };
  // Adjust hip y to stay inline with shoulder(0.32,0.65)->ankle(0.82,0.65) so vertical span >= 0.22
  arr[LandmarkIndex.LEFT_ANKLE] = { x: 0.82, y: 0.65, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_ANKLE] = { x: 0.82, y: 0.65, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.NOSE] = { x: 0.24, y: 0.50, z: 0, visibility, presence: visibility };
  return arr;
}

function makeCurlPose(elbowAngleDeg: number, visibility = 0.95): PoseLandmark[] {
  const arr = baseLandmarks(visibility);
  arr[LandmarkIndex.NOSE] = { x: 0.5, y: 0.18, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_SHOULDER] = { x: 0.42, y: 0.32, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_SHOULDER] = { x: 0.58, y: 0.32, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.LEFT_HIP] = { x: 0.44, y: 0.60, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_HIP] = { x: 0.56, y: 0.60, z: 0, visibility, presence: visibility };

  const elbow = { x: 0.42, y: 0.48, z: 0, visibility, presence: visibility };
  // Upper arm elbow->shoulder is (0, -1). Rotate forearm by elbowAngleDeg
  const rad = (elbowAngleDeg * Math.PI) / 180;
  const wrist = {
    x: elbow.x - 0.16 * Math.sin(rad),
    y: elbow.y - 0.16 * Math.cos(rad),
    z: 0,
    visibility,
    presence: visibility,
  };

  arr[LandmarkIndex.LEFT_ELBOW] = elbow;
  arr[LandmarkIndex.LEFT_WRIST] = wrist;
  arr[LandmarkIndex.RIGHT_ELBOW] = { x: 0.58, y: 0.48, z: 0, visibility, presence: visibility };
  arr[LandmarkIndex.RIGHT_WRIST] = { x: 0.58, y: 0.64, z: 0, visibility, presence: visibility };
  return arr;
}

describe('Exercise scoring and analyzers', () => {
  it('scores deep balanced squats significantly higher than shallow forward-leaning squats', () => {
    const greatSquat = scoreSquatRep({
      repNumber: 1,
      setNumber: 1,
      minKneeAngleDeg: 88,
      maxKneeAngleDeg: 170,
      peakTorsoLeanDeg: 22,
      minKneeToAnkleRatio: 0.98,
      repDurationMs: 2400,
      eccentricMs: 1400,
      concentricMs: 1000,
      timestampMs: 2400,
    });

    const poorSquat = scoreSquatRep({
      repNumber: 2,
      setNumber: 1,
      minKneeAngleDeg: 116,
      maxKneeAngleDeg: 152,
      peakTorsoLeanDeg: 54,
      minKneeToAnkleRatio: 0.68,
      repDurationMs: 950,
      eccentricMs: 450,
      concentricMs: 500,
      timestampMs: 4000,
    });

    expect(greatSquat.formScore).toBeGreaterThanOrEqual(90);
    expect(poorSquat.formScore).toBeLessThan(60);
    expect(greatSquat.componentScores).toHaveLength(5);
    expect(poorSquat.feedback.primaryCue.length).toBeGreaterThan(5);
  });

  it('SquatAnalyzer counts a valid synthetic squat rep and enforces confidence threshold', () => {
    const analyzer = new SquatAnalyzer();

    const lowConfFrame: PoseFrame = {
      landmarks: makeSquatPose(90, 20, 0.2),
      timestampMs: 100,
    };
    const lowRes = analyzer.processFrame(lowConfFrame, 1);
    expect(lowRes.confidence.isReliable).toBe(false);
    expect(lowRes.completedRep).toBeUndefined();

    // Custom high threshold (0.85) rejects 0.70 visibility landmarks
    const strictRes = analyzer.processFrame(
      { landmarks: makeSquatPose(170, 20, 0.7), timestampMs: 150 },
      1,
      0.85
    );
    expect(strictRes.confidence.isReliable).toBe(false);

    const keyframes = [
      { angle: 172, count: 6 },
      { angle: 150, count: 6 },
      { angle: 132, count: 8 },
      { angle: 92, count: 10 },
      { angle: 130, count: 8 },
      { angle: 172, count: 12 },
    ];

    const completedReps = [];
    let t = 200;
    for (const kf of keyframes) {
      for (let i = 0; i < kf.count; i++) {
        t += 45;
        const res = analyzer.processFrame(
          { landmarks: makeSquatPose(kf.angle, 20, 0.95), timestampMs: t },
          1
        );
        if (res.completedRep) completedReps.push(res.completedRep);
      }
    }

    expect(completedReps).toHaveLength(1);
    expect(completedReps[0].isValid).toBe(true);
    expect(completedReps[0].formScore).toBeGreaterThanOrEqual(75);
  });

  it('PushupAnalyzer detects a full synthetic push-up rep and evaluates plank alignment', () => {
    const analyzer = new PushupAnalyzer();
    const keyframes = [
      { angle: 170, count: 6 },
      { angle: 146, count: 6 },
      { angle: 120, count: 8 },
      { angle: 88, count: 10 },
      { angle: 130, count: 8 },
      { angle: 170, count: 12 },
    ];

    const completed = [];
    let t = 100;
    for (const kf of keyframes) {
      for (let i = 0; i < kf.count; i++) {
        t += 45;
        const res = analyzer.processFrame(
          { landmarks: makePushupPose(kf.angle, 0.95), timestampMs: t },
          1
        );
        if (res.completedRep) completed.push(res.completedRep);
      }
    }

    expect(completed).toHaveLength(1);
    expect(completed[0].exerciseId).toBe('pushups');
    expect(completed[0].formScore).toBeGreaterThanOrEqual(75);

    const sagged = scorePushupRep({
      repNumber: 2,
      setNumber: 1,
      minElbowAngleDeg: 110,
      maxElbowAngleDeg: 150,
      maxBodySagDeg: 28,
      repDurationMs: 1000,
      eccentricMs: 400,
      concentricMs: 600,
      timestampMs: 4000,
    });
    expect(completed[0].formScore).toBeGreaterThan(sagged.formScore);
  });

  it('BicepCurlAnalyzer detects a full curl rep and penalizes torso swing', () => {
    const analyzer = new BicepCurlAnalyzer();
    const keyframes = [
      { angle: 165, count: 6 },
      { angle: 138, count: 6 },
      { angle: 95, count: 8 },
      { angle: 44, count: 10 },
      { angle: 105, count: 8 },
      { angle: 165, count: 12 },
    ];

    const completed = [];
    let t = 100;
    for (const kf of keyframes) {
      for (let i = 0; i < kf.count; i++) {
        t += 45;
        const res = analyzer.processFrame(
          { landmarks: makeCurlPose(kf.angle, 0.95), timestampMs: t },
          1
        );
        if (res.completedRep) completed.push(res.completedRep);
      }
    }

    expect(completed).toHaveLength(1);
    expect(completed[0].exerciseId).toBe('bicep_curls');
    expect(completed[0].formScore).toBeGreaterThan(80);

    const swingingCurl = scoreBicepCurlRep({
      repNumber: 2,
      setNumber: 1,
      minElbowAngleDeg: 66,
      maxElbowAngleDeg: 142,
      maxElbowDriftRatio: 0.34,
      torsoSwingRangeDeg: 19,
      repDurationMs: 1000,
      eccentricMs: 400,
      concentricMs: 600,
      timestampMs: 4000,
    });
    expect(swingingCurl.formScore).toBeLessThan(60);
  });
});

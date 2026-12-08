import { clamp } from '@/engine/geometry';
import type { ComponentScore, ComponentStatus, ScoringWeightConfig } from '@/types/exercise';

export function statusFromScore(score: number): ComponentStatus {
  if (score >= 82) return 'strong';
  if (score >= 65) return 'good';
  return 'needs_work';
}

export interface RawComponentInput {
  key: string;
  score: number;
  explanation: string;
}

export function buildComponentScores(
  rawComponents: RawComponentInput[],
  weights: ScoringWeightConfig[],
  fallbackWeight = 0.2
): ComponentScore[] {
  const weightsMap = Object.fromEntries(weights.map((w) => [w.key, w]));

  return rawComponents.map((c) => {
    const weight = weightsMap[c.key]?.weight ?? fallbackWeight;
    const label = weightsMap[c.key]?.label ?? c.key;
    const score = clamp(Math.round(c.score), 0, 100);
    return {
      key: c.key,
      label,
      score,
      weight,
      weightedPoints: Math.round(score * weight * 10) / 10,
      status: statusFromScore(score),
      explanation: c.explanation,
    };
  });
}

export function computeWeightedTotalScore(componentScores: ComponentScore[]): number {
  const sum = componentScores.reduce((acc, c) => acc + c.score * c.weight, 0);
  return clamp(Math.round(sum), 0, 100);
}

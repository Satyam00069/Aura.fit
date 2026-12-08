import { useState } from 'react';
import { Pause, Play, SkipForward, Square, Timer } from 'lucide-react';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { PROTOTYPE_SCORING_DISCLAIMER } from '@/config/exercises';
import type { CameraStatus } from '@/hooks/useCamera';
import type { ModelLoadState } from '@/hooks/usePoseCoach';
import { formatDuration, getScoreBadgeClass } from '@/lib/metrics';
import type { ExerciseDefinition, RepEvaluation } from '@/types/exercise';

interface SessionMetricsPanelProps {
  exercise: ExerciseDefinition;
  cameraStatus: CameraStatus;
  modelState: ModelLoadState;
  isPoseReliable: boolean;
  sessionState: 'setup' | 'active' | 'paused' | 'resting';
  currentSetNumber: number;
  currentSetReps: RepEvaluation[];
  currentSetInvalidCount: number;
  currentSetAvgScore: number;
  totalSessionReps: number;
  activeDurationSec: number;
  restDurationSec: number;
  onStartWorkout: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinishSetAndRest: () => void;
  onStartNextSet: () => void;
  onEndWorkout: () => void;
}

export function SessionMetricsPanel({
  exercise,
  cameraStatus,
  modelState,
  isPoseReliable,
  sessionState,
  currentSetNumber,
  currentSetReps,
  currentSetInvalidCount,
  currentSetAvgScore,
  totalSessionReps,
  activeDurationSec,
  restDurationSec,
  onStartWorkout,
  onPause,
  onResume,
  onFinishSetAndRest,
  onStartNextSet,
  onEndWorkout,
}: SessionMetricsPanelProps) {
  const [showInstructions, setShowInstructions] = useState(false);
  const latestRep = currentSetReps[currentSetReps.length - 1] ?? null;

  return (
    <aside className="space-y-4 lg:col-span-4" aria-label="Workout Controls and Form Metrics">
      {/* Session Controls */}
      <div className="aura-panel p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Workout Timer</span>
          </div>
          <span className="text-lg font-bold text-text tabular-nums">
            {formatDuration(activeDurationSec + restDurationSec)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-control border border-border bg-surface-subtle px-3 py-2">
            <span className="text-muted">Active</span>
            <p className="mt-0.5 font-semibold text-text tabular-nums">
              {formatDuration(activeDurationSec)}
            </p>
          </div>
          <div className="rounded-control border border-border bg-surface-subtle px-3 py-2">
            <span className="text-muted">Rest</span>
            <p className="mt-0.5 font-semibold text-text tabular-nums">
              {formatDuration(restDurationSec)}
            </p>
          </div>
        </div>

        {sessionState === 'setup' ? (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={cameraStatus !== 'ready' || modelState !== 'ready'}
              onClick={onStartWorkout}
              className="aura-btn-primary w-full"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Start Set 1
            </button>
            {cameraStatus === 'ready' && !isPoseReliable && (
              <p className="text-[11px] text-warning">
                Tip: Step back until the status badge turns green (“Tracking Locked”) before starting.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {sessionState === 'active' ? (
                <button type="button" onClick={onPause} className="aura-btn-secondary w-full">
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  Pause
                </button>
              ) : sessionState === 'paused' ? (
                <button type="button" onClick={onResume} className="aura-btn-primary w-full">
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Resume
                </button>
              ) : (
                <button type="button" onClick={onStartNextSet} className="aura-btn-primary w-full">
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Start Set {currentSetNumber}
                </button>
              )}

              {sessionState !== 'resting' ? (
                <button
                  type="button"
                  onClick={onFinishSetAndRest}
                  className="aura-btn-secondary w-full"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                  Next Set
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onEndWorkout}
                  className="aura-btn-secondary border-error/40 text-error hover:bg-error/10 w-full"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  End
                </button>
              )}
            </div>

            {sessionState !== 'resting' && (
              <button
                type="button"
                onClick={onEndWorkout}
                className="aura-btn-secondary border-error/35 text-error hover:border-error/60 hover:bg-error/10 w-full"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                End Workout & View Report
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Rep & Score Telemetry */}
      <div className="aura-panel p-5">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-control border border-border bg-surface-subtle p-3">
            <p className="text-[11px] uppercase tracking-wider text-muted">Set {currentSetNumber}</p>
            <p className="mt-1 text-2xl font-bold text-text tabular-nums">{currentSetReps.length}</p>
            <p className="text-[11px] text-muted">valid reps</p>
          </div>
          <div className="rounded-control border border-border bg-surface-subtle p-3">
            <p className="text-[11px] uppercase tracking-wider text-muted">Set Avg</p>
            <p className="mt-1 text-2xl font-bold text-primary tabular-nums">
              {currentSetReps.length > 0 ? Math.round(currentSetAvgScore) : '—'}
            </p>
            <p className="text-[11px] text-muted">out of 100</p>
          </div>
          <div className="rounded-control border border-border bg-surface-subtle p-3">
            <p className="text-[11px] uppercase tracking-wider text-muted">Total</p>
            <p className="mt-1 text-2xl font-bold text-text tabular-nums">{totalSessionReps}</p>
            <p className="text-[11px] text-muted">session reps</p>
          </div>
        </div>

        {currentSetInvalidCount > 0 && (
          <p className="mt-2.5 text-center text-[11px] text-warning">
            {currentSetInvalidCount} incomplete movement
            {currentSetInvalidCount === 1 ? '' : 's'} filtered out
          </p>
        )}

        {/* Latest Rep Score Breakdown */}
        <div className="mt-5 border-t border-border pt-4">
          {latestRep ? (
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Rep #{latestRep.repNumber} Breakdown
                  </p>
                  <p className="mt-1 text-xs text-text">{latestRep.feedback.primaryCue}</p>
                </div>
                <ScoreRing score={latestRep.formScore} size={74} strokeWidth={6} />
              </div>

              <div className="mt-3 space-y-2">
                {latestRep.componentScores.map((comp) => (
                  <div key={comp.key}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted">
                        {comp.label} ({Math.round(comp.weight * 100)}%)
                      </span>
                      <span className="font-semibold text-text tabular-nums">{comp.score}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className={`h-full rounded-full ${
                          comp.status === 'strong'
                            ? 'bg-success'
                            : comp.status === 'good'
                              ? 'bg-warning'
                              : 'bg-error'
                        }`}
                        style={{ width: `${comp.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-control border border-dashed border-border bg-surface-subtle p-4 text-center text-xs text-muted">
              Complete your first valid {exercise.shortName.toLowerCase()} repetition to view
              component-by-component form scores.
            </div>
          )}
        </div>

        {/* Recent Rep Pills */}
        {currentSetReps.length > 0 && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted mb-2">
              This Set Timeline
            </p>
            <div className="flex flex-wrap gap-1.5">
              {currentSetReps.map((r) => (
                <span
                  key={r.id}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${getScoreBadgeClass(
                    r.formScore
                  )}`}
                  title={r.feedback.summary}
                >
                  R{r.repNumber}: {r.formScore}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Exercise Guide */}
      <div className="aura-card p-4">
        <button
          type="button"
          aria-expanded={showInstructions}
          onClick={() => setShowInstructions((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-semibold text-text"
        >
          <span>Technique Checklist & Disclaimer</span>
          <span className="text-primary">{showInstructions ? 'Hide' : 'Show'}</span>
        </button>
        {showInstructions && (
          <div className="mt-3 space-y-2 border-t border-border pt-3 text-xs text-muted">
            <ul className="space-y-1">
              {exercise.techniqueChecks.map((check, i) => (
                <li key={i}>• {check}</li>
              ))}
            </ul>
            <p className="pt-2 text-[11px] leading-relaxed text-muted/80">
              {PROTOTYPE_SCORING_DISCLAIMER}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

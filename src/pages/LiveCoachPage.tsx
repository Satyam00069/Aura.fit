import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, FlipHorizontal2 } from 'lucide-react';
import { CameraPreviewPane } from '@/components/coach/CameraPreviewPane';
import { SessionMetricsPanel } from '@/components/coach/SessionMetricsPanel';
import { EXERCISES } from '@/config/exercises';
import { useCamera } from '@/hooks/useCamera';
import { usePoseCoach } from '@/hooks/usePoseCoach';
import { calculateRepWeightedAverage } from '@/lib/metrics';
import { loadPreferences, savePreferences } from '@/lib/preferences';
import type { ExerciseId, RepEvaluation } from '@/types/exercise';
import type { ActiveWorkoutSummary } from '@/types/workout';

interface SetAccumulator {
  setNumber: number;
  exerciseId: ExerciseId;
  durationSeconds: number;
  reps: RepEvaluation[];
  invalidAttemptsCount: number;
}

export function LiveCoachPage() {
  const { exerciseId: paramExerciseId } = useParams<{ exerciseId?: string }>();
  const navigate = useNavigate();

  const exerciseId: ExerciseId =
    paramExerciseId && paramExerciseId in EXERCISES
      ? (paramExerciseId as ExerciseId)
      : 'squats';
  const exercise = EXERCISES[exerciseId];

  const prefsInitial = useMemo(() => loadPreferences(), []);
  const [mirror, setMirror] = useState(prefsInitial.mirrorCamera);
  const [showSkeleton, setShowSkeleton] = useState(prefsInitial.showSkeletonOverlay);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const {
    videoRef,
    status: cameraStatus,
    errorMessage: cameraError,
    devices,
    selectedDeviceId,
    startCamera,
    stopCamera,
    switchCamera,
  } = useCamera(prefsInitial.preferredCameraId);

  const [sessionState, setSessionState] = useState<'setup' | 'active' | 'paused' | 'resting'>('setup');
  const [startedAtIso, setStartedAtIso] = useState<string | null>(null);
  const [currentSetNumber, setCurrentSetNumber] = useState(1);
  const [completedSets, setCompletedSets] = useState<SetAccumulator[]>([]);
  const [currentSetReps, setCurrentSetReps] = useState<RepEvaluation[]>([]);
  const [currentSetInvalidCount, setCurrentSetInvalidCount] = useState(0);
  const [currentSetElapsedSec, setCurrentSetElapsedSec] = useState(0);
  const [activeDurationSec, setActiveDurationSec] = useState(0);
  const [restDurationSec, setRestDurationSec] = useState(0);
  const [recentInvalidNotice, setRecentInvalidNotice] = useState<string | null>(null);

  const handleRepCompleted = useCallback((rep: RepEvaluation) => {
    setCurrentSetReps((prev) => [...prev, rep]);
    setRecentInvalidNotice(null);
  }, []);

  const handleInvalidAttempt = useCallback((reason: string) => {
    setCurrentSetInvalidCount((c) => c + 1);
    setRecentInvalidNotice(reason);
  }, []);

  // Run ML inference during pre-session framing check ('setup') and active sets ('active'),
  // pausing inference during rest/pause to conserve laptop CPU & battery.
  const runInference = sessionState === 'setup' || sessionState === 'active';

  const {
    modelState,
    modelError,
    analysis,
    fps,
    retryModelLoad,
    resetAnalyzer,
  } = usePoseCoach({
    videoRef,
    canvasRef,
    exerciseId,
    cameraReady: cameraStatus === 'ready',
    runInference,
    isActive: sessionState === 'active',
    isPaused: sessionState !== 'active',
    setNumber: currentSetNumber,
    showSkeleton,
    mirror,
    minConfidenceThreshold: prefsInitial.minConfidenceThreshold,
    onRepCompleted: handleRepCompleted,
    onInvalidAttempt: handleInvalidAttempt,
  });

  useEffect(() => {
    const current = loadPreferences();
    savePreferences({
      ...current,
      mirrorCamera: mirror,
      showSkeletonOverlay: showSkeleton,
      preferredCameraId: selectedDeviceId,
    });
  }, [mirror, showSkeleton, selectedDeviceId]);

  useEffect(() => {
    if (sessionState === 'setup') return;
    const interval = window.setInterval(() => {
      if (sessionState === 'active') {
        setActiveDurationSec((s) => s + 1);
        setCurrentSetElapsedSec((s) => s + 1);
      } else if (sessionState === 'resting') {
        setRestDurationSec((s) => s + 1);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [sessionState]);

  useEffect(() => {
    if (!recentInvalidNotice) return;
    const t = window.setTimeout(() => setRecentInvalidNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [recentInvalidNotice]);

  useEffect(() => {
    setSessionState('setup');
    setStartedAtIso(null);
    setCurrentSetNumber(1);
    setCompletedSets([]);
    setCurrentSetReps([]);
    setCurrentSetInvalidCount(0);
    setCurrentSetElapsedSec(0);
    setActiveDurationSec(0);
    setRestDurationSec(0);
    resetAnalyzer();
  }, [exerciseId, resetAnalyzer]);

  const handleStartWorkout = () => {
    resetAnalyzer();
    setStartedAtIso(new Date().toISOString());
    setSessionState('active');
    setCurrentSetNumber(1);
    setCompletedSets([]);
    setCurrentSetReps([]);
    setCurrentSetInvalidCount(0);
    setCurrentSetElapsedSec(0);
    setActiveDurationSec(0);
    setRestDurationSec(0);
  };

  const handleFinishSetAndRest = () => {
    setCompletedSets((prev) => [
      ...prev,
      {
        setNumber: currentSetNumber,
        exerciseId,
        durationSeconds: currentSetElapsedSec,
        reps: currentSetReps,
        invalidAttemptsCount: currentSetInvalidCount,
      },
    ]);
    setCurrentSetNumber((n) => n + 1);
    setCurrentSetReps([]);
    setCurrentSetInvalidCount(0);
    setCurrentSetElapsedSec(0);
    resetAnalyzer();
    setSessionState('resting');
  };

  const handleStartNextSet = () => {
    resetAnalyzer();
    setSessionState('active');
  };

  const handleEndWorkout = () => {
    const finalSets: SetAccumulator[] = [...completedSets];
    if (currentSetReps.length > 0 || currentSetElapsedSec > 0 || finalSets.length === 0) {
      finalSets.push({
        setNumber: currentSetNumber,
        exerciseId,
        durationSeconds: currentSetElapsedSec,
        reps: currentSetReps,
        invalidAttemptsCount: currentSetInvalidCount,
      });
    }

    stopCamera();

    const summary: ActiveWorkoutSummary = {
      exerciseId,
      startedAtIso: startedAtIso ?? new Date().toISOString(),
      endedAtIso: new Date().toISOString(),
      totalDurationSeconds: activeDurationSec + restDurationSec,
      activeDurationSeconds: activeDurationSec,
      restDurationSeconds: restDurationSec,
      sets: finalSets,
      clientSubmissionId: crypto.randomUUID
        ? crypto.randomUUID()
        : `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };

    navigate('/report', { state: { workoutSummary: summary } });
  };

  const currentSetAvgScore = useMemo(
    () => calculateRepWeightedAverage(currentSetReps.map((r) => r.formScore)),
    [currentSetReps]
  );

  const totalSessionReps =
    completedSets.reduce((sum, s) => sum + s.reps.length, 0) + currentSetReps.length;
  const confidencePercent = analysis
    ? Math.round(analysis.confidence.overallConfidence * 100)
    : 0;
  const isPoseReliable = Boolean(analysis?.confidence.isReliable);

  if (!exercise.aiSupported) {
    return (
      <div className="aura-panel mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-xl font-bold text-text">{exercise.name} — Coming Soon</h1>
        <p className="mt-2 text-sm text-muted">
          The movement state machine and form scoring thresholds for {exercise.shortName} are not
          yet calibrated. Select Squats, Push-ups, or Bicep Curls for live AI coaching.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/library" className="aura-btn-secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Library
          </Link>
          <Link to="/coach/squats" className="aura-btn-primary">
            Launch Squat Coach
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/library"
            className="aura-btn-ghost border border-border px-3 py-2"
            aria-label="Back to Workout Library"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-text sm:text-xl">{exercise.name}</h1>
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {exercise.requiredCameraAngle}
              </span>
            </div>
            <p className="text-xs text-muted">
              Set {currentSetNumber} ·{' '}
              {sessionState === 'setup' ? 'Camera & Framing Check' : sessionState.toUpperCase()}
            </p>
          </div>
        </div>

        {/* Camera & Overlay Quick Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {devices.length > 0 && (
            <select
              aria-label="Select camera"
              value={selectedDeviceId ?? ''}
              onChange={(e) => {
                if (e.target.value) void switchCamera(e.target.value);
              }}
              className="rounded-control border border-border-strong bg-surface px-3 py-2 text-xs text-text focus:border-primary focus:outline-none"
            >
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setMirror((m) => !m)}
            aria-pressed={mirror}
            className="aura-btn-secondary px-3 py-2 text-xs"
            title="Mirror webcam feed"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
            Mirror
          </button>

          <button
            type="button"
            onClick={() => setShowSkeleton((s) => !s)}
            aria-pressed={showSkeleton}
            className="aura-btn-secondary px-3 py-2 text-xs"
            title="Toggle pose skeleton overlay"
          >
            {showSkeleton ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Skeleton
          </button>
        </div>
      </div>

      {/* Main 65% / 35% Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <CameraPreviewPane
          videoRef={videoRef}
          canvasRef={canvasRef}
          exercise={exercise}
          cameraStatus={cameraStatus}
          cameraError={cameraError}
          selectedDeviceId={selectedDeviceId}
          modelState={modelState}
          modelError={modelError}
          analysis={analysis}
          fps={fps}
          mirror={mirror}
          isPoseReliable={isPoseReliable}
          confidencePercent={confidencePercent}
          recentInvalidNotice={recentInvalidNotice}
          onStartCamera={startCamera}
          onRetryModelLoad={retryModelLoad}
        />

        <SessionMetricsPanel
          exercise={exercise}
          cameraStatus={cameraStatus}
          modelState={modelState}
          isPoseReliable={isPoseReliable}
          sessionState={sessionState}
          currentSetNumber={currentSetNumber}
          currentSetReps={currentSetReps}
          currentSetInvalidCount={currentSetInvalidCount}
          currentSetAvgScore={currentSetAvgScore}
          totalSessionReps={totalSessionReps}
          activeDurationSec={activeDurationSec}
          restDurationSec={restDurationSec}
          onStartWorkout={handleStartWorkout}
          onPause={() => setSessionState('paused')}
          onResume={() => setSessionState('active')}
          onFinishSetAndRest={handleFinishSetAndRest}
          onStartNextSet={handleStartNextSet}
          onEndWorkout={handleEndWorkout}
        />
      </div>
    </div>
  );
}

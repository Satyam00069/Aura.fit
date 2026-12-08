import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { CameraStatus } from '@/hooks/useCamera';
import type { ModelLoadState } from '@/hooks/usePoseCoach';
import type { ExerciseDefinition, MovementAnalysisFrame } from '@/types/exercise';

interface CameraPreviewPaneProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  exercise: ExerciseDefinition;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  selectedDeviceId: string | null;
  modelState: ModelLoadState;
  modelError: string | null;
  analysis: MovementAnalysisFrame | null;
  fps: number;
  mirror: boolean;
  isPoseReliable: boolean;
  confidencePercent: number;
  recentInvalidNotice: string | null;
  onStartCamera: (deviceId?: string | null) => Promise<boolean>;
  onRetryModelLoad: () => Promise<void>;
}

export function CameraPreviewPane({
  videoRef,
  canvasRef,
  exercise,
  cameraStatus,
  cameraError,
  selectedDeviceId,
  modelState,
  modelError,
  analysis,
  fps,
  mirror,
  isPoseReliable,
  confidencePercent,
  recentInvalidNotice,
  onStartCamera,
  onRetryModelLoad,
}: CameraPreviewPaneProps) {
  return (
    <section
      aria-label="Live Camera Preview"
      className="aura-panel relative overflow-hidden lg:col-span-8 flex flex-col"
    >
      <div className="relative aspect-video w-full bg-[#090C09] flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Live webcam pose preview"
          className={`h-full w-full object-contain ${mirror ? '-scale-x-100' : ''} ${
            cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />

        {/* Status Pill Top-Left */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md ${
              cameraStatus !== 'ready'
                ? 'border-border-strong bg-bg/80 text-muted'
                : isPoseReliable
                  ? 'border-success/40 bg-bg/80 text-success'
                  : 'border-warning/40 bg-bg/80 text-warning'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                cameraStatus !== 'ready'
                  ? 'bg-muted'
                  : isPoseReliable
                    ? 'bg-success'
                    : 'bg-warning'
              }`}
            />
            {cameraStatus !== 'ready'
              ? 'Camera Offline'
              : isPoseReliable
                ? `Tracking Locked (${confidencePercent}%)`
                : `Framing / Confidence (${confidencePercent}%)`}
          </span>

          {cameraStatus === 'ready' && modelState === 'ready' && (
            <span className="rounded-full border border-border-strong bg-bg/80 px-2.5 py-1 text-[11px] font-medium text-muted backdrop-blur-md tabular-nums">
              {fps} FPS · {analysis?.phase ?? 'idle'}
            </span>
          )}
        </div>

        {/* Model Loading Overlay */}
        {cameraStatus === 'ready' && modelState === 'loading' && (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center bg-bg/75 backdrop-blur-sm p-6 text-center"
          >
            <RefreshCw className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-text">
              Loading on-device MediaPipe Pose Landmarker…
            </p>
            <p className="mt-1 text-xs text-muted">
              First load caches the pose model locally in your browser.
            </p>
          </div>
        )}

        {/* Model Error Overlay */}
        {modelState === 'error' && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center bg-bg/85 p-6 text-center"
          >
            <AlertTriangle className="h-8 w-8 text-error" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-text">Pose Model Unavailable</p>
            <p className="mt-1 max-w-md text-xs text-muted">{modelError}</p>
            <button
              type="button"
              onClick={() => void onRetryModelLoad()}
              className="aura-btn-primary mt-4"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry Model Load
            </button>
          </div>
        )}

        {/* Pre-permission / Camera Error Overlay */}
        {cameraStatus !== 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-card border border-border-strong bg-surface text-primary">
              {cameraStatus === 'permission_denied' ||
              cameraStatus === 'no_camera' ||
              cameraStatus === 'disconnected' ||
              cameraStatus === 'error' ||
              cameraStatus === 'unsupported' ? (
                <CameraOff className="h-7 w-7 text-error" aria-hidden="true" />
              ) : (
                <Camera className="h-7 w-7" aria-hidden="true" />
              )}
            </div>

            <h2 className="mt-4 text-base font-semibold text-text">
              {cameraStatus === 'requesting'
                ? 'Requesting webcam permission…'
                : cameraStatus === 'permission_denied'
                  ? 'Camera Permission Required'
                  : cameraStatus === 'no_camera'
                    ? 'No Camera Detected'
                    : cameraStatus === 'disconnected'
                      ? 'Camera Disconnected'
                      : cameraStatus === 'unsupported'
                        ? 'Browser Not Supported'
                        : 'Camera Setup & Positioning Check'}
            </h2>

            <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">
              {cameraError ?? exercise.cameraSetupGuide}
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-control border border-border bg-surface/90 px-3.5 py-2 text-[11px] text-muted">
              <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span>
                Video stays strictly on your device. No raw frames are recorded or uploaded.
              </span>
            </div>

            {cameraStatus !== 'unsupported' && (
              <button
                type="button"
                disabled={cameraStatus === 'requesting'}
                onClick={() => void onStartCamera(selectedDeviceId)}
                className="aura-btn-primary mt-5"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {cameraStatus === 'idle'
                  ? 'Enable Camera & Check Framing'
                  : cameraStatus === 'requesting'
                    ? 'Waiting for permission…'
                    : 'Retry Camera'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Coaching Feedback Bar */}
      <div className="border-t border-border bg-surface-subtle p-4" aria-live="polite">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            {recentInvalidNotice ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            ) : !isPoseReliable && cameraStatus === 'ready' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {recentInvalidNotice
                  ? 'Incomplete Movement (Not Counted)'
                  : !isPoseReliable && cameraStatus === 'ready'
                    ? 'Occlusion / Framing Notice — Rep Scoring Paused'
                    : 'Live Coaching Cue'}
              </p>
              <p className="mt-0.5 text-sm font-medium text-text">
                {recentInvalidNotice
                  ? recentInvalidNotice
                  : analysis?.liveCue ?? exercise.cameraSetupGuide}
              </p>
            </div>
          </div>

          {cameraStatus === 'ready' && (
            <div className="w-full sm:w-44 shrink-0">
              <div className="flex justify-between text-[11px] text-muted mb-1">
                <span>Rep Depth</span>
                <span className="tabular-nums">
                  {Math.round((analysis?.repProgress ?? 0) * 100)}%
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated"
                role="progressbar"
                aria-label="Repetition depth progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round((analysis?.repProgress ?? 0) * 100)}
              >
                <div
                  className="h-full rounded-full bg-primary transition-all duration-100"
                  style={{ width: `${Math.round((analysis?.repProgress ?? 0) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

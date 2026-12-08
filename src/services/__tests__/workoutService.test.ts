import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLocalCachedSessions,
  fetchUserWorkoutSessions,
  saveWorkoutSession,
} from '@/services/workoutService';
import type { ActiveWorkoutSummary } from '@/types/workout';

const mockState = vi.hoisted(() => ({
  configured: false,
  existingSessionId: null as string | null,
  insertSessionFail: false,
  insertedSessions: [] as unknown[],
  insertedSets: [] as unknown[],
  insertedReps: [] as unknown[],
}));

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: () => mockState.configured,
  getSupabaseClient: () =>
    mockState.configured
      ? {
          from: (table: string) => {
            if (table === 'workout_sessions') {
              return {
                select: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: mockState.existingSessionId
                        ? { id: mockState.existingSessionId }
                        : null,
                      error: null,
                    }),
                  }),
                }),
                insert: (payload: unknown) => {
                  mockState.insertedSessions.push(payload);
                  return {
                    select: () => ({
                      single: async () =>
                        mockState.insertSessionFail
                          ? { data: null, error: { message: 'DB permission error' } }
                          : { data: { id: 'cloud-session-1' }, error: null },
                    }),
                  };
                },
              };
            }
            if (table === 'exercise_sets') {
              return {
                insert: (payload: unknown) => {
                  mockState.insertedSets.push(payload);
                  return {
                    select: () => ({
                      single: async () => ({ data: { id: 'cloud-set-1' }, error: null }),
                    }),
                  };
                },
              };
            }
            if (table === 'rep_scores') {
              return {
                insert: async (payload: unknown) => {
                  mockState.insertedReps.push(payload);
                  return { error: null };
                },
              };
            }
            return {};
          },
        }
      : null,
}));

function makeSummary(submissionId: string): ActiveWorkoutSummary {
  return {
    exerciseId: 'squats',
    startedAtIso: '2026-12-08T00:00:00.000Z',
    endedAtIso: '2026-12-08T00:03:00.000Z',
    totalDurationSeconds: 180,
    activeDurationSeconds: 150,
    restDurationSeconds: 30,
    clientSubmissionId: submissionId,
    sets: [
      {
        setNumber: 1,
        exerciseId: 'squats',
        durationSeconds: 150,
        invalidAttemptsCount: 1,
        reps: [
          {
            id: 'rep-1',
            repNumber: 1,
            setNumber: 1,
            exerciseId: 'squats',
            isValid: true,
            formScore: 88,
            componentScores: [],
            feedback: {
              primaryCue: 'Good depth.',
              cues: ['Good depth.'],
              strengths: ['Depth (92/100)'],
              summary: 'Scored 88/100',
            },
            durationMs: 2200,
            eccentricMs: 1200,
            concentricMs: 1000,
            minPrimaryAngleDeg: 90,
            maxPrimaryAngleDeg: 170,
            timestampMs: 2200,
          },
        ],
      },
    ],
  };
}

describe('workoutService persistence, validation, and cloud integration', () => {
  const userId = 'test-user-123';

  beforeEach(() => {
    clearLocalCachedSessions(userId);
    mockState.configured = false;
    mockState.existingSessionId = null;
    mockState.insertSessionFail = false;
    mockState.insertedSessions = [];
    mockState.insertedSets = [];
    mockState.insertedReps = [];
  });

  it('saves and retrieves a valid workout session locally and prevents duplicate submissions', async () => {
    const summary = makeSummary('submission-uuid-0001');
    const res1 = await saveWorkoutSession(userId, summary);
    expect(res1.error).toBeNull();
    expect(res1.savedToCloud).toBe(false);
    expect(res1.session?.validReps).toBe(1);
    expect(res1.session?.averageScore).toBe(88);

    await saveWorkoutSession(userId, summary);
    const history = await fetchUserWorkoutSessions(userId);
    expect(history.sessions).toHaveLength(1);
  });

  it('rejects invalid empty workout payloads via Zod validation', async () => {
    const bad = makeSummary('bad-sub-123456');
    bad.sets = [];
    const res = await saveWorkoutSession(userId, bad);
    expect(res.session).toBeNull();
    expect(res.error).toBeTruthy();
  });

  it('persists session, sets, and rep_scores to Supabase when configured', async () => {
    mockState.configured = true;
    const summary = makeSummary('cloud-sub-0001');
    const res = await saveWorkoutSession(userId, summary);

    expect(res.error).toBeNull();
    expect(res.savedToCloud).toBe(true);
    expect(res.duplicatePrevented).toBe(false);
    expect(res.session?.id).toBe('cloud-session-1');
    expect(mockState.insertedSessions).toHaveLength(1);
    expect(mockState.insertedSets).toHaveLength(1);
    expect(mockState.insertedReps).toHaveLength(1);
  });

  it('detects duplicate client_submission_id in Supabase and skips re-inserting', async () => {
    mockState.configured = true;
    mockState.existingSessionId = 'existing-cloud-99';

    const res = await saveWorkoutSession(userId, makeSummary('cloud-dup-0001'));
    expect(res.savedToCloud).toBe(true);
    expect(res.duplicatePrevented).toBe(true);
    expect(mockState.insertedSessions).toHaveLength(0);
  });

  it('returns session draft and error cleanly when Supabase insert fails', async () => {
    mockState.configured = true;
    mockState.insertSessionFail = true;

    const res = await saveWorkoutSession(userId, makeSummary('cloud-fail-0001'));
    expect(res.savedToCloud).toBe(false);
    expect(res.error).toContain('DB permission error');
    expect(res.session).not.toBeNull();
  });
});

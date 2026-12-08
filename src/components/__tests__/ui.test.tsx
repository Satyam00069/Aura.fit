import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { DashboardPage } from '@/pages/DashboardPage';
import { LiveCoachPage } from '@/pages/LiveCoachPage';
import { LoginPage } from '@/pages/LoginPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { WorkoutLibraryPage } from '@/pages/WorkoutLibraryPage';
import { WorkoutReportPage } from '@/pages/WorkoutReportPage';
import type { ActiveWorkoutSummary } from '@/types/workout';

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => null,
}));

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 640, height: 280 }}>{children}</div>
    ),
  };
});

describe('AURA.FIT UI component & workflow checks', () => {
  it('WorkoutLibraryPage labels AI-supported exercises separately from Coming Soon exercises', () => {
    render(
      <MemoryRouter>
        <WorkoutLibraryPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Bodyweight Squats')).toBeInTheDocument();
    expect(screen.getByText('Push-ups')).toBeInTheDocument();
    expect(screen.getByText('Dumbbell Bicep Curls')).toBeInTheDocument();
    expect(screen.getByText('Overhead Shoulder Press')).toBeInTheDocument();
    expect(screen.getByText('Forward / Split Lunges')).toBeInTheDocument();

    expect(screen.getAllByText('AI Supported')).toHaveLength(3);
    expect(screen.getAllByText('Coming Soon')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /Detector Coming Soon/i })).toHaveLength(2);
  });

  it('LiveCoachPage renders camera positioning check and privacy notice for squats', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/coach/squats']}>
          <Routes>
            <Route path="/coach/:exerciseId" element={<LiveCoachPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText('Bodyweight Squats')).toBeInTheDocument();
    expect(screen.getByText(/Camera Setup & Positioning Check/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enable Camera & Check Framing/i })).toBeInTheDocument();
    expect(screen.getByText(/No raw frames are recorded or uploaded/i)).toBeInTheDocument();
  });

  it('LiveCoachPage blocks unsupported coming-soon exercise with clear navigation', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/coach/lunges']}>
          <Routes>
            <Route path="/coach/:exerciseId" element={<LiveCoachPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Forward \/ Split Lunges — Coming Soon/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Launch Squat Coach/i })).toBeInTheDocument();
  });

  it('DashboardPage displays honest zero-data onboarding state for new users', async () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByText(/Get ready for your first AI-coached session/i)
    ).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start Workout/i })).toBeInTheDocument();
  });

  it('WorkoutReportPage renders completed summary, component breakdown, and disclaimer', async () => {
    const summary: ActiveWorkoutSummary = {
      exerciseId: 'squats',
      startedAtIso: '2026-12-08T00:00:00.000Z',
      endedAtIso: '2026-12-08T00:02:00.000Z',
      totalDurationSeconds: 120,
      activeDurationSeconds: 100,
      restDurationSeconds: 20,
      clientSubmissionId: 'ui-test-sub-1234',
      sets: [
        {
          setNumber: 1,
          exerciseId: 'squats',
          durationSeconds: 100,
          invalidAttemptsCount: 0,
          reps: [
            {
              id: 'rep-ui-1',
              repNumber: 1,
              setNumber: 1,
              exerciseId: 'squats',
              isValid: true,
              formScore: 91,
              componentScores: [
                {
                  key: 'depth',
                  label: 'Depth',
                  score: 94,
                  weight: 0.25,
                  weightedPoints: 23.5,
                  status: 'strong',
                  explanation: 'Reached 90° knee angle — strong parallel depth.',
                },
              ],
              feedback: {
                primaryCue: 'Strong, controlled squat — maintain that rhythm.',
                cues: ['Strong, controlled squat — maintain that rhythm.'],
                strengths: ['Depth (94/100)'],
                summary: 'Scored 91/100',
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

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: '/report', state: { workoutSummary: summary } }]}>
          <Routes>
            <Route path="/report" element={<WorkoutReportPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Bodyweight Squats')).toBeInTheDocument();
    expect(screen.getByText('91/100')).toBeInTheDocument();
    expect(screen.getByText(/Reached 90° knee angle/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Workout/i })).toBeInTheDocument();
    expect(screen.getByText(/not a medical assessment/i)).toBeInTheDocument();
  });

  it('SettingsPage updates measurement labels when switching between metric and imperial', async () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByLabelText('Height (cm)')).toBeInTheDocument();
    expect(screen.getByLabelText('Weight (kg)')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Measurement System'), {
      target: { value: 'imperial' },
    });

    expect(screen.getByLabelText('Height (in)')).toBeInTheDocument();
    expect(screen.getByLabelText('Weight (lb)')).toBeInTheDocument();
  });

  it('LoginPage shows local browser mode banner when Supabase is not configured', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Supabase environment keys not configured/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue in Local Browser Mode/i })).toBeInTheDocument();
  });
});

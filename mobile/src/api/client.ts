import {
  DashboardData,
  Exercise,
  ExerciseProgression,
  GymWorkout,
  RunLog,
  RunType,
  User,
} from '../types';

const API_BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

let authToken: string | null = null;

export function setApiToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const authApi = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
  updatePreferences: (payload: { weightUnit?: 'kg' | 'lbs'; distanceUnit?: 'km' | 'mi' }) =>
    request<{ user: User }>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const dashboardApi = {
  get: () => request<DashboardData>('/api/dashboard'),
};

export const exercisesApi = {
  list: () => request<{ exercises: Exercise[] }>('/api/exercises'),
  create: (payload: { name: string; muscleGroup: string; equipment: string }) =>
    request<{ exercise: Exercise }>('/api/exercises', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  progression: (id: string) => request<ExerciseProgression>(`/api/exercises/${id}/progression`),
};

export const workoutsApi = {
  list: () => request<{ workouts: GymWorkout[] }>('/api/workouts'),
  create: (payload: {
    title: string;
    durationMinutes?: number;
    notes?: string;
    sets: Array<{
      exerciseId: string;
      weight: number;
      reps: number;
      rpe?: number;
      isWarmup?: boolean;
    }>;
  }) =>
    request<{ workout: GymWorkout; prsCount: number }>('/api/workouts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) => request<{ deleted: boolean }>(`/api/workouts/${id}`, { method: 'DELETE' }),
};

export const runsApi = {
  list: () =>
    request<{
      runs: RunLog[];
      weeklySummary: {
        thisWeekKm: number;
        lastWeekKm: number;
        weeklyOverloadPct: number | null;
      };
    }>('/api/runs'),
  create: (payload: {
    title: string;
    runType: RunType;
    distanceKm: number;
    durationSeconds: number;
    elevationGainM?: number;
    avgHeartRate?: number;
    perceivedEffort?: number;
    notes?: string;
  }) =>
    request<{ run: RunLog }>('/api/runs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) => request<{ deleted: boolean }>(`/api/runs/${id}`, { method: 'DELETE' }),
};

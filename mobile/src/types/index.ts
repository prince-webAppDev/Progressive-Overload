export type WeightUnit = 'kg' | 'lbs';
export type DistanceUnit = 'km' | 'mi';
export type RunType = 'EASY' | 'TEMPO' | 'INTERVAL' | 'LONG' | 'RACE' | 'RECOVERY';

export interface User {
  id: string;
  name: string;
  email: string;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
}

export interface ExerciseStats {
  lastWeight: number;
  lastReps: number;
  lastDate: string;
  bestWeight: number;
  best1RM: number;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  isCustom: boolean;
  stats: ExerciseStats | null;
}

export interface GymSet {
  id: string;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  isWarmup: boolean;
  isPR: boolean;
  estimated1RM: number;
  volume: number;
  exercise: {
    id: string;
    name: string;
    muscleGroup: string;
    equipment: string;
  };
}

export interface GymWorkout {
  id: string;
  title: string;
  date: string;
  durationMinutes: number | null;
  notes: string | null;
  sets: GymSet[];
}

export interface RunLog {
  id: string;
  title: string;
  runType: RunType;
  distanceKm: number;
  durationSeconds: number;
  paceSecPerKm: number;
  elevationGainM: number | null;
  avgHeartRate: number | null;
  perceivedEffort: number | null;
  isPR: boolean;
  notes: string | null;
  date: string;
}

export interface DashboardData {
  gym: {
    thisWeekWorkouts: number;
    thisWeekVolume: number;
    lastWeekVolume: number;
    overloadPct: number | null;
  };
  runs: {
    thisWeekRunCount: number;
    thisWeekKm: number;
    lastWeekKm: number;
    overloadPct: number | null;
    avgPaceSecPerKm: number;
  };
  recentPRs: {
    gym: Array<{
      id: string;
      exerciseName: string;
      muscleGroup: string;
      weight: number;
      reps: number;
      estimated1RM: number;
      date: string;
    }>;
    runs: Array<{
      id: string;
      title: string;
      runType: RunType;
      distanceKm: number;
      paceSecPerKm: number;
      date: string;
    }>;
  };
}

export interface ExerciseProgression {
  exercise: Exercise;
  sessions: Array<{
    workoutId: string;
    title: string;
    date: string;
    topWeight: number;
    topReps: number;
    max1RM: number;
    totalVolume: number;
    sets: Array<{ weight: number; reps: number; rpe: number | null; isPR: boolean }>;
  }>;
  overloadDelta: {
    weightDiff: number;
    estimated1RMDiff: number;
    volumeDiff: number;
  } | null;
}

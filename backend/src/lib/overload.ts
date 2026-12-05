/**
 * Epley formula for estimated 1-rep max.
 * Returns weight directly when reps === 1.
 */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return Number(weight.toFixed(2));
  return Number((weight * (1 + reps / 30)).toFixed(2));
}

export function calculateSetVolume(weight: number, reps: number): number {
  return Number((weight * reps).toFixed(2));
}

export function calculatePaceSecPerKm(distanceKm: number, durationSeconds: number): number {
  if (distanceKm <= 0) return 0;
  return Number((durationSeconds / distanceKm).toFixed(2));
}

export function formatPace(paceSecPerKm: number): string {
  if (!paceSecPerKm || paceSecPerKm <= 0) return '--:--';
  const mins = Math.floor(paceSecPerKm / 60);
  const secs = Math.round(paceSecPerKm % 60);
  const adjustedMins = secs === 60 ? mins + 1 : mins;
  const adjustedSecs = secs === 60 ? 0 : secs;
  return `${adjustedMins}:${String(adjustedSecs).padStart(2, '0')}`;
}

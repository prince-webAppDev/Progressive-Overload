import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const [workouts, runs, recentGymPRs, recentRunPRs] = await Promise.all([
      prisma.gymWorkout.findMany({
        where: { userId: req.userId, date: { gte: fourteenDaysAgo } },
        include: { sets: true },
        orderBy: { date: 'desc' },
      }),
      prisma.runLog.findMany({
        where: { userId: req.userId, date: { gte: fourteenDaysAgo } },
        orderBy: { date: 'desc' },
      }),
      prisma.gymSet.findMany({
        where: { isPR: true, workout: { userId: req.userId } },
        include: {
          exercise: { select: { name: true, muscleGroup: true } },
          workout: { select: { date: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.runLog.findMany({
        where: { userId: req.userId, isPR: true },
        orderBy: { date: 'desc' },
        take: 5,
      }),
    ]);

    let thisWeekWorkouts = 0;
    let thisWeekVolume = 0;
    let lastWeekVolume = 0;

    for (const w of workouts) {
      const vol = w.sets
        .filter((s) => !s.isWarmup)
        .reduce((acc, s) => acc + s.volume, 0);
      if (w.date >= sevenDaysAgo) {
        thisWeekWorkouts += 1;
        thisWeekVolume += vol;
      } else {
        lastWeekVolume += vol;
      }
    }

    let thisWeekRunCount = 0;
    let thisWeekRunKm = 0;
    let lastWeekRunKm = 0;
    let thisWeekRunSeconds = 0;

    for (const r of runs) {
      if (r.date >= sevenDaysAgo) {
        thisWeekRunCount += 1;
        thisWeekRunKm += r.distanceKm;
        thisWeekRunSeconds += r.durationSeconds;
      } else {
        lastWeekRunKm += r.distanceKm;
      }
    }

    const gymOverloadPct =
      lastWeekVolume > 0
        ? Number((((thisWeekVolume - lastWeekVolume) / lastWeekVolume) * 100).toFixed(1))
        : null;

    const runOverloadPct =
      lastWeekRunKm > 0
        ? Number((((thisWeekRunKm - lastWeekRunKm) / lastWeekRunKm) * 100).toFixed(1))
        : null;

    const avgPaceSecPerKm =
      thisWeekRunKm > 0 ? Number((thisWeekRunSeconds / thisWeekRunKm).toFixed(2)) : 0;

    res.json({
      gym: {
        thisWeekWorkouts,
        thisWeekVolume: Number(thisWeekVolume.toFixed(1)),
        lastWeekVolume: Number(lastWeekVolume.toFixed(1)),
        overloadPct: gymOverloadPct,
      },
      runs: {
        thisWeekRunCount,
        thisWeekKm: Number(thisWeekRunKm.toFixed(2)),
        lastWeekKm: Number(lastWeekRunKm.toFixed(2)),
        overloadPct: runOverloadPct,
        avgPaceSecPerKm,
      },
      recentPRs: {
        gym: recentGymPRs.map((s) => ({
          id: s.id,
          exerciseName: s.exercise.name,
          muscleGroup: s.exercise.muscleGroup,
          weight: s.weight,
          reps: s.reps,
          estimated1RM: s.estimated1RM,
          date: s.workout.date,
        })),
        runs: recentRunPRs.map((r) => ({
          id: r.id,
          title: r.title,
          runType: r.runType,
          distanceKm: r.distanceKm,
          paceSecPerKm: r.paceSecPerKm,
          date: r.date,
        })),
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard' });
  }
});

export default router;

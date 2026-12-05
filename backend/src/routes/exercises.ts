import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middleware/auth';

const router = Router();

const createExerciseSchema = z.object({
  name: z.string().trim().min(2).max(80),
  muscleGroup: z.string().trim().min(2).max(40),
  equipment: z.string().trim().min(2).max(40).default('Barbell'),
});

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const exercises = await prisma.exercise.findMany({
      where: {
        OR: [{ userId: null }, { userId: req.userId }],
      },
      orderBy: [{ muscleGroup: 'asc' }, { name: 'asc' }],
    });

    const userSets = await prisma.gymSet.findMany({
      where: {
        isWarmup: false,
        workout: { userId: req.userId },
      },
      include: {
        workout: { select: { date: true } },
      },
      orderBy: { workout: { date: 'desc' } },
    });

    const statsByExercise = new Map<
      string,
      {
        lastWeight: number;
        lastReps: number;
        lastDate: Date;
        bestWeight: number;
        best1RM: number;
      }
    >();

    for (const set of userSets) {
      const existing = statsByExercise.get(set.exerciseId);
      if (!existing) {
        statsByExercise.set(set.exerciseId, {
          lastWeight: set.weight,
          lastReps: set.reps,
          lastDate: set.workout.date,
          bestWeight: set.weight,
          best1RM: set.estimated1RM,
        });
      } else {
        if (set.weight > existing.bestWeight) existing.bestWeight = set.weight;
        if (set.estimated1RM > existing.best1RM) existing.best1RM = set.estimated1RM;
      }
    }

    const enriched = exercises.map((ex) => ({
      ...ex,
      stats: statsByExercise.get(ex.id) ?? null,
    }));

    res.json({ exercises: enriched });
  } catch (err) {
    console.error('Get exercises error:', err);
    res.status(500).json({ error: 'Failed to fetch exercises' });
  }
});

router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createExerciseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid exercise data', details: parsed.error.flatten() });
      return;
    }

    const exercise = await prisma.exercise.create({
      data: {
        userId: req.userId!,
        name: parsed.data.name,
        muscleGroup: parsed.data.muscleGroup,
        equipment: parsed.data.equipment,
        isCustom: true,
      },
    });

    res.status(201).json({ exercise: { ...exercise, stats: null } });
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === 'P2002') {
      res.status(409).json({ error: 'You already have an exercise with this name' });
      return;
    }
    console.error('Create exercise error:', err);
    res.status(500).json({ error: 'Failed to create exercise' });
  }
});

router.get('/:id/progression', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const exerciseId = String(req.params.id);
    const exercise = await prisma.exercise.findFirst({
      where: {
        id: exerciseId,
        OR: [{ userId: null }, { userId: req.userId }],
      },
    });

    if (!exercise) {
      res.status(404).json({ error: 'Exercise not found' });
      return;
    }

    const sets = await prisma.gymSet.findMany({
      where: {
        exerciseId,
        isWarmup: false,
        workout: { userId: req.userId },
      },
      include: {
        workout: { select: { id: true, title: true, date: true } },
      },
      orderBy: [{ workout: { date: 'asc' } }, { setNumber: 'asc' }],
    });

    const sessionsMap = new Map<
      string,
      {
        workoutId: string;
        title: string;
        date: Date;
        topWeight: number;
        topReps: number;
        max1RM: number;
        totalVolume: number;
        sets: { weight: number; reps: number; rpe: number | null; isPR: boolean }[];
      }
    >();

    for (const s of sets) {
      let entry = sessionsMap.get(s.workoutId);
      if (!entry) {
        entry = {
          workoutId: s.workoutId,
          title: s.workout.title,
          date: s.workout.date,
          topWeight: s.weight,
          topReps: s.reps,
          max1RM: s.estimated1RM,
          totalVolume: 0,
          sets: [],
        };
        sessionsMap.set(s.workoutId, entry);
      }

      if (s.weight > entry.topWeight || (s.weight === entry.topWeight && s.reps > entry.topReps)) {
        entry.topWeight = s.weight;
        entry.topReps = s.reps;
      }
      if (s.estimated1RM > entry.max1RM) {
        entry.max1RM = s.estimated1RM;
      }
      entry.totalVolume = Number((entry.totalVolume + s.volume).toFixed(2));
      entry.sets.push({
        weight: s.weight,
        reps: s.reps,
        rpe: s.rpe,
        isPR: s.isPR,
      });
    }

    const sessions = Array.from(sessionsMap.values());
    const latest = sessions[sessions.length - 1] ?? null;
    const previous = sessions.length >= 2 ? sessions[sessions.length - 2] : null;

    const overloadDelta =
      latest && previous
        ? {
            weightDiff: Number((latest.topWeight - previous.topWeight).toFixed(2)),
            estimated1RMDiff: Number((latest.max1RM - previous.max1RM).toFixed(2)),
            volumeDiff: Number((latest.totalVolume - previous.totalVolume).toFixed(2)),
          }
        : null;

    res.json({ exercise, sessions, overloadDelta });
  } catch (err) {
    console.error('Progression error:', err);
    res.status(500).json({ error: 'Failed to fetch exercise progression' });
  }
});

export default router;

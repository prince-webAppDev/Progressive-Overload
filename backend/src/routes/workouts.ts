import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { calculateEstimated1RM, calculateSetVolume } from '../lib/overload';

const router = Router();

const setInputSchema = z.object({
  exerciseId: z.string().uuid(),
  weight: z.number().min(0).max(2000),
  reps: z.number().int().min(1).max(500),
  rpe: z.number().min(1).max(10).optional(),
  isWarmup: z.boolean().optional(),
  notes: z.string().max(250).optional(),
});

const createWorkoutSchema = z.object({
  title: z.string().trim().min(1).max(100),
  date: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(1).max(600).optional(),
  notes: z.string().max(500).optional(),
  sets: z.array(setInputSchema).min(1),
});

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 25, 100);
    const workouts = await prisma.gymWorkout.findMany({
      where: { userId: req.userId },
      include: {
        sets: {
          include: {
            exercise: {
              select: { id: true, name: true, muscleGroup: true, equipment: true },
            },
          },
          orderBy: { setNumber: 'asc' },
        },
      },
      orderBy: { date: 'desc' },
      take: limit,
    });

    res.json({ workouts });
  } catch (err) {
    console.error('List workouts error:', err);
    res.status(500).json({ error: 'Failed to load workouts' });
  }
});

router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createWorkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid workout payload', details: parsed.error.flatten() });
      return;
    }

    const { title, date, durationMinutes, notes, sets } = parsed.data;
    const exerciseIds = Array.from(new Set(sets.map((s) => s.exerciseId)));

    // Fetch existing best 1RM per exercise for PR detection
    const previousBests = await prisma.gymSet.groupBy({
      by: ['exerciseId'],
      where: {
        exerciseId: { in: exerciseIds },
        isWarmup: false,
        workout: { userId: req.userId },
      },
      _max: {
        estimated1RM: true,
        weight: true,
      },
    });

    const bestMap = new Map<string, number>();
    for (const row of previousBests) {
      bestMap.set(row.exerciseId, row._max.estimated1RM ?? 0);
    }

    const preparedSets = sets.map((s, idx) => {
      const isWarmup = Boolean(s.isWarmup);
      const estimated1RM = calculateEstimated1RM(s.weight, s.reps);
      const volume = calculateSetVolume(s.weight, s.reps);

      let isPR = false;
      if (!isWarmup && estimated1RM > 0) {
        const currentBest = bestMap.get(s.exerciseId) ?? 0;
        if (estimated1RM > currentBest) {
          isPR = true;
          bestMap.set(s.exerciseId, estimated1RM);
        }
      }

      return {
        exerciseId: s.exerciseId,
        setNumber: idx + 1,
        weight: s.weight,
        reps: s.reps,
        rpe: s.rpe ?? null,
        isWarmup,
        isPR,
        estimated1RM,
        volume,
        notes: s.notes ?? null,
      };
    });

    const workout = await prisma.gymWorkout.create({
      data: {
        userId: req.userId!,
        title,
        date: date ? new Date(date) : new Date(),
        durationMinutes: durationMinutes ?? null,
        notes: notes ?? null,
        sets: {
          create: preparedSets,
        },
      },
      include: {
        sets: {
          include: {
            exercise: {
              select: { id: true, name: true, muscleGroup: true, equipment: true },
            },
          },
          orderBy: { setNumber: 'asc' },
        },
      },
    });

    const prsAchieved = workout.sets.filter((s) => s.isPR);
    res.status(201).json({ workout, prsCount: prsAchieved.length });
  } catch (err) {
    console.error('Create workout error:', err);
    res.status(500).json({ error: 'Failed to save workout' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.gymWorkout.findFirst({
      where: { id: String(req.params.id), userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Workout not found' });
      return;
    }

    await prisma.gymWorkout.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete workout error:', err);
    res.status(500).json({ error: 'Failed to delete workout' });
  }
});

export default router;

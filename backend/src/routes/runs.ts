import { Router, Response } from 'express';
import { RunType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { calculatePaceSecPerKm } from '../lib/overload';

const router = Router();

const createRunSchema = z.object({
  title: z.string().trim().min(1).max(100),
  runType: z.nativeEnum(RunType).default(RunType.EASY),
  distanceKm: z.number().positive().max(300),
  durationSeconds: z.number().int().positive().max(172800),
  elevationGainM: z.number().int().min(0).max(20000).optional(),
  avgHeartRate: z.number().int().min(40).max(240).optional(),
  perceivedEffort: z.number().int().min(1).max(10).optional(),
  notes: z.string().max(500).optional(),
  date: z.string().datetime().optional(),
});

router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const runs = await prisma.runLog.findMany({
      where: { userId: req.userId },
      orderBy: { date: 'desc' },
      take: limit,
    });

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const recentRuns = await prisma.runLog.findMany({
      where: {
        userId: req.userId,
        date: { gte: fourteenDaysAgo },
      },
      select: { distanceKm: true, durationSeconds: true, date: true },
    });

    let thisWeekKm = 0;
    let lastWeekKm = 0;
    for (const r of recentRuns) {
      if (r.date >= sevenDaysAgo) {
        thisWeekKm += r.distanceKm;
      } else {
        lastWeekKm += r.distanceKm;
      }
    }

    const weeklyOverloadPct =
      lastWeekKm > 0
        ? Number((((thisWeekKm - lastWeekKm) / lastWeekKm) * 100).toFixed(1))
        : null;

    res.json({
      runs,
      weeklySummary: {
        thisWeekKm: Number(thisWeekKm.toFixed(2)),
        lastWeekKm: Number(lastWeekKm.toFixed(2)),
        weeklyOverloadPct,
      },
    });
  } catch (err) {
    console.error('List runs error:', err);
    res.status(500).json({ error: 'Failed to load runs' });
  }
});

router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createRunSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid run payload', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    const paceSecPerKm = calculatePaceSecPerKm(data.distanceKm, data.durationSeconds);

    // Detect PR: longest run ever OR fastest pace on runs >= 1km
    const prevStats = await prisma.runLog.aggregate({
      where: { userId: req.userId },
      _max: { distanceKm: true },
      _min: { paceSecPerKm: true },
    });

    const prevLongest = prevStats._max.distanceKm ?? 0;
    const prevFastestPace = prevStats._min.paceSecPerKm ?? Infinity;

    const isLongestPR = data.distanceKm > prevLongest && prevLongest > 0;
    const isPacePR = data.distanceKm >= 1 && paceSecPerKm < prevFastestPace && prevFastestPace < Infinity;
    const isPR = isLongestPR || isPacePR || prevLongest === 0;

    const run = await prisma.runLog.create({
      data: {
        userId: req.userId!,
        title: data.title,
        runType: data.runType,
        distanceKm: data.distanceKm,
        durationSeconds: data.durationSeconds,
        paceSecPerKm,
        elevationGainM: data.elevationGainM ?? null,
        avgHeartRate: data.avgHeartRate ?? null,
        perceivedEffort: data.perceivedEffort ?? null,
        isPR,
        notes: data.notes ?? null,
        date: data.date ? new Date(data.date) : new Date(),
      },
    });

    res.status(201).json({ run });
  } catch (err) {
    console.error('Create run error:', err);
    res.status(500).json({ error: 'Failed to save run' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.runLog.findFirst({
      where: { id: String(req.params.id), userId: req.userId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Run not found' });
      return;
    }

    await prisma.runLog.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete run error:', err);
    res.status(500).json({ error: 'Failed to delete run' });
  }
});

export default router;

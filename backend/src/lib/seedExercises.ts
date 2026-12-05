import { PrismaClient } from '@prisma/client';

export const DEFAULT_EXERCISES = [
  { name: 'Barbell Bench Press', muscleGroup: 'Chest', equipment: 'Barbell' },
  { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', equipment: 'Dumbbell' },
  { name: 'Barbell Back Squat', muscleGroup: 'Legs', equipment: 'Barbell' },
  { name: 'Romanian Deadlift', muscleGroup: 'Legs', equipment: 'Barbell' },
  { name: 'Leg Press', muscleGroup: 'Legs', equipment: 'Machine' },
  { name: 'Conventional Deadlift', muscleGroup: 'Back', equipment: 'Barbell' },
  { name: 'Barbell Bent-Over Row', muscleGroup: 'Back', equipment: 'Barbell' },
  { name: 'Pull-Ups', muscleGroup: 'Back', equipment: 'Bodyweight' },
  { name: 'Lat Pulldown', muscleGroup: 'Back', equipment: 'Cable' },
  { name: 'Overhead Press', muscleGroup: 'Shoulders', equipment: 'Barbell' },
  { name: 'Dumbbell Lateral Raise', muscleGroup: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Barbell Bicep Curl', muscleGroup: 'Arms', equipment: 'Barbell' },
  { name: 'Tricep Rope Pushdown', muscleGroup: 'Arms', equipment: 'Cable' },
  { name: 'Hanging Leg Raise', muscleGroup: 'Core', equipment: 'Bodyweight' },
];

export async function ensureDefaultExercises(prisma: PrismaClient): Promise<void> {
  for (const ex of DEFAULT_EXERCISES) {
    const existing = await prisma.exercise.findFirst({
      where: { userId: null, name: ex.name },
    });
    if (!existing) {
      await prisma.exercise.create({
        data: {
          userId: null,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          equipment: ex.equipment,
          isCustom: false,
        },
      });
    }
  }
}

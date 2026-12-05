import { PrismaClient } from '@prisma/client';
import { ensureDefaultExercises } from '../src/lib/seedExercises';

const prisma = new PrismaClient();

ensureDefaultExercises(prisma)
  .then(() => {
    console.log('Seeded default exercises');
    return prisma.$disconnect();
  })
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });

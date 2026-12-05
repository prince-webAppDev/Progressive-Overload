"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_EXERCISES = void 0;
exports.ensureDefaultExercises = ensureDefaultExercises;
const client_1 = require("@prisma/client");
exports.DEFAULT_EXERCISES = [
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
async function ensureDefaultExercises(prisma) {
    for (const ex of exports.DEFAULT_EXERCISES) {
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
if (require.main === module) {
    const prisma = new client_1.PrismaClient();
    ensureDefaultExercises(prisma)
        .then(() => {
        console.log('Seeded default exercises');
        return prisma.$disconnect();
    })
        .catch((err) => {
        console.error('Seed failed:', err);
        process.exit(1);
    });
}

# Progressive Overload Tracker (Gym & Runs)

Full-stack mobile application for tracking progressive overload across gym lifts and running sessions.

- **Mobile**: React Native (Expo + TypeScript) in `mobile/`
- **Backend**: Node.js + Express + TypeScript in `backend/`
- **Database & ORM**: PostgreSQL + Prisma (`backend/prisma/schema.prisma`)

## Setup

### 1. Backend
```bash
cd backend
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and JWT_SECRET
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

### 2. Mobile (React Native / Expo)
```bash
cd mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_URL (e.g. http://localhost:4000 or http://10.0.2.2:4000 for Android emulator)
npm start
```

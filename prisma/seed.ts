import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const passwordHash = await bcrypt.hash('Admin@1234', 12);

  // ── Admin user ─────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'User',
      role: Role.ADMIN,
    },
  });

  // ── Regular user ───────────────────────────────────────────────────
  const user = await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {},
    create: {
      email: 'user@example.com',
      passwordHash,
      firstName: 'John',
      lastName: 'Doe',
      role: Role.USER,
    },
  });

  // ── Sample board ───────────────────────────────────────────────────
  const board = await prisma.board.upsert({
    where: { id: 'seed-board-001' },
    update: {},
    create: {
      id: 'seed-board-001',
      title: 'My First Project',
      description: 'A sample project board created by seed',
      color: '#0079BF',
      ownerId: user.id,
    },
  });

  // ── Sample lists ───────────────────────────────────────────────────
  const backlog = await prisma.list.upsert({
    where: { id: 'seed-list-001' },
    update: {},
    create: {
      id: 'seed-list-001',
      title: 'Backlog',
      position: 1000,
      boardId: board.id,
    },
  });

  const inProgress = await prisma.list.upsert({
    where: { id: 'seed-list-002' },
    update: {},
    create: {
      id: 'seed-list-002',
      title: 'In Progress',
      position: 2000,
      boardId: board.id,
    },
  });

  await prisma.list.upsert({
    where: { id: 'seed-list-003' },
    update: {},
    create: {
      id: 'seed-list-003',
      title: 'Done',
      position: 3000,
      boardId: board.id,
    },
  });

  // ── Sample cards ───────────────────────────────────────────────────
  await prisma.card.upsert({
    where: { id: 'seed-card-001' },
    update: {},
    create: {
      id: 'seed-card-001',
      title: 'Setup project repository',
      description: 'Initialize git repo and configure CI/CD pipeline',
      position: 1000,
      listId: backlog.id,
    },
  });

  await prisma.card.upsert({
    where: { id: 'seed-card-002' },
    update: {},
    create: {
      id: 'seed-card-002',
      title: 'Design database schema',
      description: 'Create ERD and finalize Prisma schema',
      position: 1000,
      listId: inProgress.id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    },
  });

  console.log('✅ Seed complete!');
  console.log(`   Admin: admin@example.com / Admin@1234`);
  console.log(`   User:  user@example.com  / Admin@1234`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

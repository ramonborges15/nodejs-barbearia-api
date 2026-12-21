import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@example.com',
      passwordHash: await bcrypt.hash('admin123', 10),
      role: 'ADMIN',
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {},
    create: {
      name: 'Usuário de teste',
      email: 'user@example.com',
      passwordHash: await bcrypt.hash('user123', 10),
      role: 'USER',
    },
  });

  const existingTasks = await prisma.task.count({ where: { ownerId: user.id } });
  if (existingTasks === 0) {
    await prisma.task.createMany({
      data: [
        { title: 'Estudar o router feito à mão', ownerId: user.id },
        { title: 'Testar o login no Swagger', ownerId: user.id, done: true },
        { title: 'Criar meu primeiro módulo', ownerId: admin.id },
      ],
    });
  }

  console.log('Seed pronto:');
  console.log('  ADMIN  admin@example.com / admin123');
  console.log('  USER   user@example.com  / user123');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

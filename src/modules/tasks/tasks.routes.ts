import type { Prisma } from '@prisma/client';
import { notFound } from '../../http/errors.js';
import { auth } from '../../http/middlewares.js';
import { pageMeta, parseId } from '../../http/pagination.js';
import type { Router } from '../../http/router.js';
import { prisma } from '../../lib/prisma.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from './tasks.schemas.js';

/**
 * Recurso de exemplo completo. Copie este módulo para criar os seus.
 *
 * Regra de posse: USER só enxerga as próprias tarefas;
 * ADMIN enxerga todas. Tarefa de outro usuário responde 404,
 * para não confirmar que ela existe.
 */
export function registerTaskRoutes(router: Router): void {
  router.post('/tasks', auth, async (ctx) => {
    const data = createTaskSchema.parse(ctx.body);
    const task = await prisma.task.create({
      data: { ...data, ownerId: ctx.user!.id },
    });
    ctx.json(201, { task });
  });

  router.get('/tasks', auth, async (ctx) => {
    const query = listTasksQuerySchema.parse(Object.fromEntries(ctx.query));

    const where: Prisma.TaskWhereInput = {
      ...(ctx.user!.role === 'ADMIN' ? {} : { ownerId: ctx.user!.id }),
      ...(query.done !== undefined ? { done: query.done } : {}),
      ...(query.search ? { title: { contains: query.search } } : {}),
    };

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.task.count({ where }),
    ]);

    ctx.json(200, {
      data: tasks,
      meta: pageMeta(query.page, query.limit, total),
    });
  });

  router.get('/tasks/:id', auth, async (ctx) => {
    const task = await findVisibleTask(ctx.params.id, ctx.user!.id, ctx.user!.role);
    ctx.json(200, { task });
  });

  router.patch('/tasks/:id', auth, async (ctx) => {
    const task = await findVisibleTask(ctx.params.id, ctx.user!.id, ctx.user!.role);
    const data = updateTaskSchema.parse(ctx.body);
    const updated = await prisma.task.update({ where: { id: task.id }, data });
    ctx.json(200, { task: updated });
  });

  router.delete('/tasks/:id', auth, async (ctx) => {
    const task = await findVisibleTask(ctx.params.id, ctx.user!.id, ctx.user!.role);
    await prisma.task.delete({ where: { id: task.id } });
    ctx.noContent();
  });
}

async function findVisibleTask(idParam: string, userId: number, role: string) {
  const id = parseId(idParam);
  if (!id) throw notFound('Tarefa não encontrada');

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task || (role !== 'ADMIN' && task.ownerId !== userId)) {
    throw notFound('Tarefa não encontrada');
  }
  return task;
}

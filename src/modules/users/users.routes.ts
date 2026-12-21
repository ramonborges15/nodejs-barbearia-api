import { badRequest, forbidden, notFound } from '../../http/errors.js';
import { auth, requireRole } from '../../http/middlewares.js';
import { pageMeta, paginationSchema, parseId } from '../../http/pagination.js';
import type { Router } from '../../http/router.js';
import { prisma } from '../../lib/prisma.js';
import { publicUser, updateRoleSchema } from './users.schemas.js';

export function registerUserRoutes(router: Router): void {
  // Só ADMIN lista usuários.
  router.get('/users', auth, requireRole('ADMIN'), async (ctx) => {
    const { page, limit } = paginationSchema.parse(Object.fromEntries(ctx.query));

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count(),
    ]);

    ctx.json(200, { data: users.map(publicUser), meta: pageMeta(page, limit, total) });
  });

  // ADMIN vê qualquer um; USER só vê a si mesmo.
  router.get('/users/:id', auth, async (ctx) => {
    const id = parseId(ctx.params.id);
    if (!id) throw notFound('Usuário não encontrado');
    if (ctx.user!.role !== 'ADMIN' && ctx.user!.id !== id) throw forbidden();

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw notFound('Usuário não encontrado');

    ctx.json(200, { user: publicUser(user) });
  });

  // Só ADMIN muda perfil de alguém.
  router.patch('/users/:id/role', auth, requireRole('ADMIN'), async (ctx) => {
    const id = parseId(ctx.params.id);
    if (!id) throw notFound('Usuário não encontrado');
    const { role } = updateRoleSchema.parse(ctx.body);

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw notFound('Usuário não encontrado');

    const updated = await prisma.user.update({ where: { id }, data: { role } });
    ctx.json(200, { user: publicUser(updated) });
  });

  // Só ADMIN exclui, e não pode excluir a si mesmo.
  router.delete('/users/:id', auth, requireRole('ADMIN'), async (ctx) => {
    const id = parseId(ctx.params.id);
    if (!id) throw notFound('Usuário não encontrado');
    if (ctx.user!.id === id) throw badRequest('Você não pode excluir a si mesmo');

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw notFound('Usuário não encontrado');

    await prisma.user.delete({ where: { id } });
    ctx.noContent();
  });
}

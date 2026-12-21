import type { Router } from '../../http/router.js';
import { auth, rateLimit } from '../../http/middlewares.js';
import { conflict, unauthorized } from '../../http/errors.js';
import { signToken } from '../../lib/jwt.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import type { Role } from '../../lib/roles.js';
import { publicUser } from '../users/users.schemas.js';
import { loginSchema, registerSchema } from './auth.schemas.js';

const authRateLimit = rateLimit(30, 15 * 60 * 1000);

export function registerAuthRoutes(router: Router): void {
  router.post('/auth/register', authRateLimit, async (ctx) => {
    const data = registerSchema.parse(ctx.body);
    const email = data.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw conflict('Este e-mail já está cadastrado');

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email,
        passwordHash: await hashPassword(data.password),
        // Todo cadastro nasce USER. Promover a ADMIN é ação de um ADMIN
        // (PATCH /users/:id/role) ou do seed — nunca do próprio cadastro.
        role: 'USER',
      },
    });

    const token = await signToken({ userId: user.id, role: user.role as Role });
    ctx.json(201, { user: publicUser(user), token });
  });

  router.post('/auth/login', authRateLimit, async (ctx) => {
    const data = loginSchema.parse(ctx.body);
    const email = data.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    // Mesma mensagem para e-mail inexistente e senha errada:
    // não entregamos qual dos dois falhou.
    if (!user || !(await verifyPassword(data.password, user.passwordHash))) {
      throw unauthorized('E-mail ou senha inválidos');
    }

    const token = await signToken({ userId: user.id, role: user.role as Role });
    ctx.json(200, { user: publicUser(user), token });
  });

  router.get('/auth/me', auth, async (ctx) => {
    ctx.json(200, { user: ctx.user });
  });
}

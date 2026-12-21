import { env } from '../config/env.js';
import { verifyToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { isRole, type Role } from '../lib/roles.js';
import type { Handler } from './context.js';
import { AppError, forbidden, unauthorized } from './errors.js';

export const cors: Handler = async (ctx, next) => {
  ctx.res.setHeader('access-control-allow-origin', env.CORS_ORIGIN);
  ctx.res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  ctx.res.setHeader('access-control-allow-headers', 'content-type, authorization');

  if (ctx.req.method === 'OPTIONS') {
    ctx.res.writeHead(204);
    ctx.res.end();
    return;
  }

  await next();
};

export const securityHeaders: Handler = async (ctx, next) => {
  ctx.res.setHeader('x-content-type-options', 'nosniff');
  ctx.res.setHeader('x-frame-options', 'DENY');
  ctx.res.setHeader('referrer-policy', 'no-referrer');
  await next();
};

/**
 * Autenticação: exige "Authorization: Bearer <token>".
 * Além de validar o JWT, busca o usuário no banco — assim, se o usuário
 * for excluído ou mudar de perfil, o token antigo reflete isso na hora.
 */
export const auth: Handler = async (ctx, next) => {
  const header = ctx.req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw unauthorized('Token não informado');
  }

  let userId: number;
  try {
    const payload = await verifyToken(header.slice('Bearer '.length));
    userId = payload.userId;
  } catch {
    throw unauthorized('Token inválido ou expirado');
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !isRole(user.role)) {
    throw unauthorized('Usuário do token não existe mais');
  }

  ctx.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  await next();
};

/**
 * Autorização por perfil. Use depois do `auth`:
 *   router.get('/users', auth, requireRole('ADMIN'), handler)
 */
export function requireRole(...roles: Role[]): Handler {
  return async (ctx, next) => {
    if (!ctx.user) throw unauthorized();
    if (!roles.includes(ctx.user.role)) throw forbidden();
    await next();
  };
}

/**
 * Rate limit simples em memória, para rotas sensíveis como login.
 * Em produção com várias instâncias, isso iria para o Redis.
 */
export function rateLimit(maxRequests: number, windowMs: number): Handler {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return async (ctx, next) => {
    const ip = ctx.req.socket.remoteAddress ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(ip);

    if (!entry || entry.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
    } else {
      entry.count += 1;
      if (entry.count > maxRequests) {
        throw new AppError(429, 'TOO_MANY_REQUESTS', 'Muitas tentativas. Tente de novo mais tarde.');
      }
    }

    await next();
  };
}

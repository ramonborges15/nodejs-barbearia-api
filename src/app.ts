import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { env } from './config/env.js';
import { registerDocsRoutes } from './docs/swagger.js';
import { sendJson, type Context } from './http/context.js';
import { AppError } from './http/errors.js';
import { cors, securityHeaders } from './http/middlewares.js';
import { Router } from './http/router.js';
import { prisma } from './lib/prisma.js';
import { registerAuthRoutes } from './modules/auth/auth.routes.js';
import { registerTaskRoutes } from './modules/tasks/tasks.routes.js';
import { registerUserRoutes } from './modules/users/users.routes.js';

const MAX_BODY_BYTES = 100 * 1024; // 100 KB

export function createApp(): Server {
  const router = new Router();

  router.get('/health', async (ctx) => {
    ctx.json(200, { status: 'ok' });
  });

  router.get('/ready', async (ctx) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      ctx.json(200, { status: 'ready' });
    } catch {
      throw new AppError(503, 'NOT_READY', 'Banco de dados indisponível');
    }
  });

  registerDocsRoutes(router);
  registerAuthRoutes(router);
  registerUserRoutes(router);
  registerTaskRoutes(router);
  // Módulo novo? Registre as rotas dele aqui.

  return createServer(async (req, res) => {
    const startedAt = Date.now();
    const requestId = randomUUID();
    const url = new URL(req.url ?? '/', 'http://localhost');

    const ctx: Context = {
      req,
      res,
      requestId,
      params: {},
      query: url.searchParams,
      body: undefined,
      json: (statusCode, data) => sendJson(res, statusCode, data),
      noContent: () => {
        res.writeHead(204);
        res.end();
      },
    };

    res.setHeader('x-request-id', requestId);

    try {
      // Middlewares globais rodam antes de qualquer rota.
      await cors(ctx, async () => {
        await securityHeaders(ctx, async () => {
          ctx.body = await readJsonBody(req);
          await router.handle(ctx, url.pathname);
        });
      });
    } catch (error) {
      handleError(error, ctx);
    } finally {
      if (env.NODE_ENV !== 'test') {
        console.log(
          `[${requestId.slice(0, 8)}] ${req.method} ${url.pathname} ${res.statusCode} ${Date.now() - startedAt}ms`,
        );
      }
    }
  });
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method ?? '')) return undefined;

  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) {
      throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Corpo da requisição muito grande');
    }
    chunks.push(chunk as Buffer);
  }

  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'JSON inválido no corpo da requisição');
  }
}

function handleError(error: unknown, ctx: Context): void {
  if (ctx.res.headersSent) return;

  if (error instanceof AppError) {
    ctx.json(error.statusCode, {
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  if (error instanceof z.ZodError) {
    ctx.json(422, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos',
        details: z.flattenError(error).fieldErrors,
      },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      ctx.json(409, { error: { code: 'CONFLICT', message: 'Registro já existe' } });
      return;
    }
    if (error.code === 'P2025') {
      ctx.json(404, { error: { code: 'NOT_FOUND', message: 'Recurso não encontrado' } });
      return;
    }
  }

  console.error(`[${ctx.requestId}] Erro inesperado:`, error);
  ctx.json(500, {
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor' },
  });
}

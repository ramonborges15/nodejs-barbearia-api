import type { Context, Handler } from './context.js';
import { AppError, notFound } from './errors.js';

interface Route {
  method: string;
  segments: string[];
  handlers: Handler[];
}

/**
 * Router mínimo, feito à mão para você ver como um framework funciona
 * por dentro: casa método + caminho, extrai :params e roda os handlers
 * em cadeia (middlewares primeiro, handler final por último).
 */
export class Router {
  private routes: Route[] = [];

  private add(method: string, path: string, handlers: Handler[]): void {
    this.routes.push({ method, segments: splitPath(path), handlers });
  }

  get(path: string, ...handlers: Handler[]): void {
    this.add('GET', path, handlers);
  }

  post(path: string, ...handlers: Handler[]): void {
    this.add('POST', path, handlers);
  }

  patch(path: string, ...handlers: Handler[]): void {
    this.add('PATCH', path, handlers);
  }

  put(path: string, ...handlers: Handler[]): void {
    this.add('PUT', path, handlers);
  }

  delete(path: string, ...handlers: Handler[]): void {
    this.add('DELETE', path, handlers);
  }

  async handle(ctx: Context, pathname: string): Promise<void> {
    const segments = splitPath(pathname);
    const allowedMethods: string[] = [];

    for (const route of this.routes) {
      const params = matchSegments(route.segments, segments);
      if (!params) continue;

      if (route.method !== ctx.req.method) {
        allowedMethods.push(route.method);
        continue;
      }

      ctx.params = params;
      await runHandlers(route.handlers, ctx);
      return;
    }

    if (allowedMethods.length > 0) {
      ctx.res.setHeader('allow', [...new Set(allowedMethods)].join(', '));
      throw new AppError(405, 'METHOD_NOT_ALLOWED', 'Método não permitido para esta rota');
    }

    throw notFound('Rota não encontrada');
  }
}

function splitPath(path: string): string[] {
  return path.split('/').filter(Boolean);
}

function matchSegments(
  pattern: string[],
  segments: string[],
): Record<string, string> | null {
  if (pattern.length !== segments.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < pattern.length; i++) {
    const expected = pattern[i];
    const actual = segments[i];
    if (expected.startsWith(':')) {
      params[expected.slice(1)] = decodeURIComponent(actual);
    } else if (expected !== actual) {
      return null;
    }
  }
  return params;
}

async function runHandlers(handlers: Handler[], ctx: Context): Promise<void> {
  let index = -1;

  const dispatch = async (i: number): Promise<void> => {
    if (i <= index) throw new Error('next() chamado mais de uma vez');
    index = i;
    const handler = handlers[i];
    if (!handler) return;
    await handler(ctx, () => dispatch(i + 1));
  };

  await dispatch(0);
}

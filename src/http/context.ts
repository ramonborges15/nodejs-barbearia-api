import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Role } from '../lib/roles.js';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

/**
 * Tudo o que um handler precisa saber sobre a requisição.
 * É o equivalente simples ao (req, res) de um framework.
 */
export interface Context {
  req: IncomingMessage;
  res: ServerResponse;
  requestId: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  user?: AuthUser;
  json: (statusCode: number, data: unknown) => void;
  noContent: () => void;
}

export type Next = () => Promise<void>;
export type Handler = (ctx: Context, next: Next) => Promise<void> | void;

export function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

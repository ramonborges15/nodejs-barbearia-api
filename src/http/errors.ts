export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message = 'Requisicao invalida') =>
  new AppError(400, 'BAD_REQUEST', message);

export const unauthorized = (message = 'Nao autenticado') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const forbidden = (message = 'Sem permissao para esta acao') =>
  new AppError(403, 'FORBIDDEN', message);

export const notFound = (message = 'Recurso nao encontrado') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (message = 'Recurso ja existe') =>
  new AppError(409, 'CONFLICT', message);

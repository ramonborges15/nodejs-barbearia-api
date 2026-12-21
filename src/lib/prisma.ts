import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

// Uma unica instancia do Prisma para a aplicacao inteira.
export const prisma = new PrismaClient({
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

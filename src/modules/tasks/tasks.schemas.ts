import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Informe o título').max(200),
  description: z.string().trim().max(1000).optional(),
  done: z.boolean().optional(),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe pelo menos um campo para atualizar',
  });

export const listTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  done: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

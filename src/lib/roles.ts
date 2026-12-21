import { z } from 'zod';

export const roleSchema = z.enum(['USER', 'ADMIN']);
export type Role = z.infer<typeof roleSchema>;

export function isRole(value: string): value is Role {
  return roleSchema.safeParse(value).success;
}

import { z } from 'zod';
import { roleSchema } from '../../lib/roles.js';

export const updateRoleSchema = z.object({
  role: roleSchema,
});

/** Remove o passwordHash antes de devolver um usuário na API. */
export function publicUser(user: {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

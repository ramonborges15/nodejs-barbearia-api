import { z } from 'zod';

// Sem .transform() aqui: o schema também vira JSON Schema no Swagger,
// e transformações não têm representação lá. A normalização para
// minúsculas é feita nas rotas de cadastro/login.
const email = z.email('E-mail inválido');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nome muito curto').max(100),
  email,
  password: z.string().min(6, 'Senha precisa ter pelo menos 6 caracteres').max(100),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Informe a senha'),
});

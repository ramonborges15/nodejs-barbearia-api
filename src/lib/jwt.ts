import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import type { Role } from './roles.js';

const secret = new TextEncoder().encode(env.JWT_SECRET);

export interface TokenPayload {
  userId: number;
  role: Role;
}

export async function signToken(payload: TokenPayload): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, secret);
  return {
    userId: Number(payload.sub),
    role: payload.role as Role,
  };
}

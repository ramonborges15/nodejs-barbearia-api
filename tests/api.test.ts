import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

let server: Server;
let baseUrl: string;

before(async () => {
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();

  server = createApp();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  server.close();
  await prisma.$disconnect();
});

async function api(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'content-type': 'application/json',
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = response.status === 204 ? null : await response.json();
  return { status: response.status, data };
}

async function register(name: string, email: string) {
  const { status, data } = await api('/auth/register', {
    method: 'POST',
    body: { name, email, password: 'senha123' },
  });
  assert.equal(status, 201);
  return data as { user: { id: number; role: string }; token: string };
}

test('health e openapi respondem', async () => {
  const health = await api('/health');
  assert.equal(health.status, 200);

  const openapi = await api('/openapi.json');
  assert.equal(openapi.status, 200);
  assert.ok(openapi.data.paths['/tasks']);
});

test('cadastro nasce USER, login funciona e /auth/me exige token', async () => {
  const { user, token } = await register('Ana', 'ana@example.com');
  assert.equal(user.role, 'USER');

  const duplicate = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Ana 2', email: 'ana@example.com', password: 'senha123' },
  });
  assert.equal(duplicate.status, 409);

  const wrongPassword = await api('/auth/login', {
    method: 'POST',
    body: { email: 'ana@example.com', password: 'errada' },
  });
  assert.equal(wrongPassword.status, 401);

  const meWithoutToken = await api('/auth/me');
  assert.equal(meWithoutToken.status, 401);

  const me = await api('/auth/me', { token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, 'ana@example.com');
});

test('validação devolve 422 com detalhes', async () => {
  const { status, data } = await api('/auth/register', {
    method: 'POST',
    body: { name: 'A', email: 'nao-e-email', password: '123' },
  });
  assert.equal(status, 422);
  assert.equal(data.error.code, 'VALIDATION_ERROR');
});

test('USER não lista usuários; ADMIN lista e muda perfil', async () => {
  const ana = await register('Ana Admin', 'ana.admin@example.com');
  const bob = await register('Bob', 'bob@example.com');

  const forbiddenList = await api('/users', { token: bob.token });
  assert.equal(forbiddenList.status, 403);

  // Promove a Ana direto no banco (como o seed faz com o admin inicial).
  await prisma.user.update({ where: { id: ana.user.id }, data: { role: 'ADMIN' } });

  const list = await api('/users', { token: ana.token });
  assert.equal(list.status, 200);
  assert.ok(list.data.meta.total >= 2);

  const promoted = await api(`/users/${bob.user.id}/role`, {
    method: 'PATCH',
    token: ana.token,
    body: { role: 'ADMIN' },
  });
  assert.equal(promoted.status, 200);
  assert.equal(promoted.data.user.role, 'ADMIN');

  const selfDelete = await api(`/users/${ana.user.id}`, {
    method: 'DELETE',
    token: ana.token,
  });
  assert.equal(selfDelete.status, 400);
});

test('tarefas respeitam a posse: dono vê, outro USER não, ADMIN vê', async () => {
  const owner = await register('Dona', 'dona@example.com');
  const stranger = await register('Estranho', 'estranho@example.com');
  const admin = await register('Chefe', 'chefe@example.com');
  await prisma.user.update({ where: { id: admin.user.id }, data: { role: 'ADMIN' } });

  const created = await api('/tasks', {
    method: 'POST',
    token: owner.token,
    body: { title: 'Minha tarefa' },
  });
  assert.equal(created.status, 201);
  const taskId = created.data.task.id;

  const strangerView = await api(`/tasks/${taskId}`, { token: stranger.token });
  assert.equal(strangerView.status, 404);

  const strangerList = await api('/tasks', { token: stranger.token });
  assert.equal(strangerList.data.meta.total, 0);

  const adminView = await api(`/tasks/${taskId}`, { token: admin.token });
  assert.equal(adminView.status, 200);

  const updated = await api(`/tasks/${taskId}`, {
    method: 'PATCH',
    token: owner.token,
    body: { done: true },
  });
  assert.equal(updated.data.task.done, true);

  const removed = await api(`/tasks/${taskId}`, {
    method: 'DELETE',
    token: owner.token,
  });
  assert.equal(removed.status, 204);
});

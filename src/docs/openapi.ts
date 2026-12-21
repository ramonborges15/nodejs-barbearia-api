import { z } from 'zod';
import { loginSchema, registerSchema } from '../modules/auth/auth.schemas.js';
import { createTaskSchema, updateTaskSchema } from '../modules/tasks/tasks.schemas.js';
import { updateRoleSchema } from '../modules/users/users.schemas.js';

/**
 * Documento OpenAPI servido em /openapi.json e exibido pelo Swagger UI em /docs.
 * Os corpos de requisição vêm dos mesmos schemas Zod que validam a API,
 * então a documentação não desatualiza em relação ao código.
 * Ao criar uma rota nova, adicione o caminho dela aqui.
 */

function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

const errorResponse = {
  description: 'Erro',
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
    },
  },
};

function jsonBody(schema: z.ZodType) {
  return {
    required: true,
    content: {
      'application/json': { schema: jsonSchema(schema) },
    },
  };
}

function ok(description: string, schema: Record<string, unknown>) {
  return {
    description,
    content: { 'application/json': { schema } },
  };
}

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'integer' },
};

const paginationParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
];

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Node API Template',
    version: '1.0.0',
    description:
      'API REST em Node.js puro (sem framework), TypeScript, Prisma e SQLite. ' +
      'Faça login em /auth/login, copie o token e clique em "Authorize" para testar as rotas protegidas.',
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Tasks' },
    { name: 'System' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'A API está no ar?',
        responses: { 200: ok('OK', { type: 'object', properties: { status: { type: 'string', example: 'ok' } } }) },
      },
    },
    '/ready': {
      get: {
        tags: ['System'],
        summary: 'A API e o banco estão prontos?',
        responses: {
          200: ok('Pronto', { type: 'object', properties: { status: { type: 'string', example: 'ready' } } }),
          503: errorResponse,
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Cadastrar usuário (nasce com perfil USER)',
        requestBody: jsonBody(registerSchema),
        responses: {
          201: ok('Usuário criado', { $ref: '#/components/schemas/AuthResponse' }),
          409: errorResponse,
          422: errorResponse,
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login e emissão do token JWT',
        requestBody: jsonBody(loginSchema),
        responses: {
          200: ok('Login feito', { $ref: '#/components/schemas/AuthResponse' }),
          401: errorResponse,
          422: errorResponse,
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Dados do usuário logado',
        security: [{ bearerAuth: [] }],
        responses: {
          200: ok('Usuário logado', {
            type: 'object',
            properties: { user: { $ref: '#/components/schemas/User' } },
          }),
          401: errorResponse,
        },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'Listar usuários (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: paginationParams,
        responses: {
          200: ok('Lista de usuários', {
            type: 'object',
            properties: {
              data: { type: 'array', items: { $ref: '#/components/schemas/User' } },
              meta: { $ref: '#/components/schemas/PageMeta' },
            },
          }),
          401: errorResponse,
          403: errorResponse,
        },
      },
    },
    '/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Buscar usuário (ADMIN ou o próprio)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: {
          200: ok('Usuário', {
            type: 'object',
            properties: { user: { $ref: '#/components/schemas/User' } },
          }),
          401: errorResponse,
          403: errorResponse,
          404: errorResponse,
        },
      },
      delete: {
        tags: ['Users'],
        summary: 'Excluir usuário (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: {
          204: { description: 'Excluído' },
          400: errorResponse,
          401: errorResponse,
          403: errorResponse,
          404: errorResponse,
        },
      },
    },
    '/users/{id}/role': {
      patch: {
        tags: ['Users'],
        summary: 'Alterar perfil do usuário (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: jsonBody(updateRoleSchema),
        responses: {
          200: ok('Perfil alterado', {
            type: 'object',
            properties: { user: { $ref: '#/components/schemas/User' } },
          }),
          401: errorResponse,
          403: errorResponse,
          404: errorResponse,
          422: errorResponse,
        },
      },
    },
    '/tasks': {
      post: {
        tags: ['Tasks'],
        summary: 'Criar tarefa',
        security: [{ bearerAuth: [] }],
        requestBody: jsonBody(createTaskSchema),
        responses: {
          201: ok('Tarefa criada', {
            type: 'object',
            properties: { task: { $ref: '#/components/schemas/Task' } },
          }),
          401: errorResponse,
          422: errorResponse,
        },
      },
      get: {
        tags: ['Tasks'],
        summary: 'Listar tarefas (USER: as próprias; ADMIN: todas)',
        security: [{ bearerAuth: [] }],
        parameters: [
          ...paginationParams,
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'done', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          200: ok('Lista de tarefas', {
            type: 'object',
            properties: {
              data: { type: 'array', items: { $ref: '#/components/schemas/Task' } },
              meta: { $ref: '#/components/schemas/PageMeta' },
            },
          }),
          401: errorResponse,
        },
      },
    },
    '/tasks/{id}': {
      get: {
        tags: ['Tasks'],
        summary: 'Buscar tarefa',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: {
          200: ok('Tarefa', {
            type: 'object',
            properties: { task: { $ref: '#/components/schemas/Task' } },
          }),
          401: errorResponse,
          404: errorResponse,
        },
      },
      patch: {
        tags: ['Tasks'],
        summary: 'Atualizar tarefa',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: jsonBody(updateTaskSchema),
        responses: {
          200: ok('Tarefa atualizada', {
            type: 'object',
            properties: { task: { $ref: '#/components/schemas/Task' } },
          }),
          401: errorResponse,
          404: errorResponse,
          422: errorResponse,
        },
      },
      delete: {
        tags: ['Tasks'],
        summary: 'Excluir tarefa',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: {
          204: { description: 'Excluída' },
          401: errorResponse,
          404: errorResponse,
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'Maria Silva' },
          email: { type: 'string', format: 'email', example: 'maria@example.com' },
          role: { type: 'string', enum: ['USER', 'ADMIN'], example: 'USER' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Task: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          title: { type: 'string', example: 'Estudar Prisma' },
          description: { type: 'string', nullable: true },
          done: { type: 'boolean', example: false },
          ownerId: { type: 'integer', example: 1 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          user: { $ref: '#/components/schemas/User' },
          token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' },
        },
      },
      PageMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 3 },
        },
      },
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Dados inválidos' },
              details: { type: 'object' },
            },
          },
        },
      },
    },
  },
};

# nodejs-barbearia-api

API de gestão de barbearias em Node puro — projeto de aprendizado e portfólio do Rômulo, com foco em fundamentos: TypeScript, Prisma, SQLite, JWT e testes.

**Por onde começar:** o quadro do projeto, com os cards na ordem certa, está em https://github.com/users/ramonborges15/projects/6 — pegue um card por vez, na ordem Ready → In Progress → Review → Done.

A base deste repositório é o template Node puro (sem framework) descrito abaixo. O CRUD de tarefas é o exemplo que você vai copiar para criar Serviços, Barbeiros e Agendamentos.

---

# Node API Template

Template de API REST para começar projetos de estudo sem reinventar a base:

- **Node.js puro, sem framework** — o router e os middlewares são código nosso, pequeno e legível, para você ver como um Express/Fastify funciona por dentro
- **TypeScript** em modo `strict`
- **Prisma + SQLite** — banco em um arquivo, zero instalação; migrations e seed prontos
- **Swagger/OpenAPI** em `/docs`, gerado a partir dos mesmos schemas que validam a API
- **Autenticação JWT simples** (sem refresh token, de propósito) e **autorização por perfil** (`USER` / `ADMIN`)
- Validação com **Zod**, senhas com **bcrypt**, erros padronizados, paginação, CORS, rate limit no login e testes de integração

## Como rodar

Pré-requisito: Node.js 22 ou mais novo.

```bash
npm install
cp .env.example .env   # no Windows: copy .env.example .env
npm run db:migrate     # cria o banco SQLite e aplica as migrations
npm run db:seed        # cria admin + usuário de teste
npm run dev            # sobe com recarregamento automático
```

Abra <http://localhost:3333/docs> e teste pelo Swagger:

1. `POST /auth/login` com `admin@example.com` / `admin123`
2. Copie o `token` da resposta
3. Clique em **Authorize**, cole o token e confirme
4. Agora as rotas protegidas funcionam pelo próprio Swagger

Usuários do seed (troque as senhas em qualquer uso real):

| Perfil | E-mail | Senha |
| --- | --- | --- |
| ADMIN | admin@example.com | admin123 |
| USER | user@example.com | user123 |

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Desenvolvimento com recarregamento automático |
| `npm run build` + `npm start` | Compila para `dist/` e roda o JavaScript |
| `npm test` | Testes de integração (banco `test.db` separado) |
| `npm run typecheck` | Confere os tipos sem gerar arquivos |
| `npm run db:migrate` | Cria/aplica migration depois de mudar o schema |
| `npm run db:seed` | Popula dados de teste |
| `npm run db:studio` | Abre o Prisma Studio para ver o banco |

## Estrutura

```
prisma/
  schema.prisma        # modelos do banco
  seed.ts              # dados iniciais
src/
  server.ts            # sobe o servidor
  app.ts               # monta tudo: middlewares globais, rotas, erros
  config/env.ts        # variáveis de ambiente validadas na subida
  http/
    router.ts          # router feito à mão (método + caminho + :params)
    context.ts         # o que cada handler recebe (params, query, body, user)
    middlewares.ts     # cors, auth, requireRole, rateLimit
    errors.ts          # erros com status HTTP
    pagination.ts      # paginação padrão das listagens
  lib/
    prisma.ts          # cliente do Prisma (instância única)
    jwt.ts             # assina e verifica o token
    password.ts        # hash e conferência de senha
    roles.ts           # perfis: USER | ADMIN
  modules/
    auth/              # cadastro, login, /auth/me
    users/             # gestão de usuários (ADMIN)
    tasks/             # CRUD de exemplo — copie para criar o seu
  docs/
    openapi.ts         # documento OpenAPI
    swagger.ts         # serve o Swagger UI em /docs
tests/
  api.test.ts          # testes de integração
```

## Rotas

| Método | Rota | Quem pode |
| --- | --- | --- |
| GET | `/health`, `/ready` | público |
| GET | `/docs`, `/openapi.json` | público |
| POST | `/auth/register` | público (nasce `USER`) |
| POST | `/auth/login` | público |
| GET | `/auth/me` | logado |
| GET | `/users` | ADMIN |
| GET | `/users/:id` | ADMIN ou o próprio |
| PATCH | `/users/:id/role` | ADMIN |
| DELETE | `/users/:id` | ADMIN |
| POST/GET | `/tasks` | logado (USER vê as próprias; ADMIN, todas) |
| GET/PATCH/DELETE | `/tasks/:id` | dono ou ADMIN |

Erros seguem sempre o mesmo formato:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos", "details": { "email": ["E-mail inválido"] } } }
```

Listagens respondem `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }` e aceitam `?page=` e `?limit=`.

## Como criar um módulo novo

Exemplo: um CRUD de `products`.

1. **Modelo** — adicione o `model Product` em `prisma/schema.prisma` e rode `npm run db:migrate`
2. **Schemas** — crie `src/modules/products/products.schemas.ts` com os schemas Zod de criação/edição (copie de `tasks.schemas.ts`)
3. **Rotas** — crie `src/modules/products/products.routes.ts` exportando `registerProductRoutes(router)` (copie de `tasks.routes.ts` e adapte). Proteja com `auth` e, se precisar, `requireRole('ADMIN')`
4. **Registro** — chame `registerProductRoutes(router)` em `src/app.ts`
5. **Documentação** — adicione os caminhos em `src/docs/openapi.ts`
6. **Teste** — cubra o caminho feliz e uma regra de permissão em `tests/`

## Decisões (e o que ficou de fora de propósito)

- **Sem refresh token.** O access token dura o tempo de `JWT_EXPIRES_IN` (padrão: 1 dia). Para estudo, isso basta; refresh token com rotação é um ótimo próximo passo quando o básico estiver dominado. Como o middleware `auth` confere o usuário no banco a cada requisição, excluir o usuário ou mudar o perfil dele vale imediatamente, mesmo com token válido.
- **Perfil é texto no banco** (`"USER"` / `"ADMIN"`), porque Prisma + SQLite não suporta enum. Os valores válidos são garantidos em `src/lib/roles.ts`. Para um perfil novo, adicione no enum do Zod ali.
- **Cadastro sempre nasce `USER`.** Promover a `ADMIN` é ação de um admin (`PATCH /users/:id/role`) ou do seed. Nunca aceite `role` no cadastro.
- **SQLite** é perfeito para estudar e prototipar. Para migrar a PostgreSQL depois: troque o `provider` no schema, ajuste a `DATABASE_URL` e gere novas migrations.
- **Versões fixadas** de Prisma (6.x) e TypeScript (5.x) para o template não quebrar com uma major nova sem você perceber. Atualize de propósito, lendo o changelog.
- Fora do template, por enquanto: upload de arquivos, envio de e-mail, filas, cache, websockets e login social. Cada um entra quando um projeto pedir — não antes.

## Começando um projeto novo a partir deste template

```bash
cp -r node-api-template meu-projeto
cd meu-projeto
rm -rf node_modules dist prisma/dev.db   # se existirem
# ajuste o "name" no package.json e o título em src/docs/openapi.ts
npm install
cp .env.example .env   # gere um JWT_SECRET novo!
npm run db:migrate
npm run db:seed
npm run dev
```
Setup feito por Rômulo em 30/12
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Router } from '../http/router.js';
import { notFound } from '../http/errors.js';
import { openApiDocument } from './openapi.js';

const require = createRequire(import.meta.url);
const swaggerUiDir = dirname(require.resolve('swagger-ui-dist/package.json'));

// Só estes arquivos do Swagger UI são servidos — nada de servir a pasta inteira.
const STATIC_FILES: Record<string, string> = {
  'swagger-ui.css': 'text/css; charset=utf-8',
  'swagger-ui-bundle.js': 'text/javascript; charset=utf-8',
  'swagger-ui-standalone-preset.js': 'text/javascript; charset=utf-8',
};

const docsHtml = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API Docs</title>
    <link rel="stylesheet" href="/docs/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/swagger-ui-bundle.js"></script>
    <script src="/docs/swagger-ui-standalone-preset.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout',
        persistAuthorization: true,
      });
    </script>
  </body>
</html>`;

export function registerDocsRoutes(router: Router): void {
  router.get('/openapi.json', async (ctx) => {
    ctx.json(200, openApiDocument);
  });

  router.get('/docs', async (ctx) => {
    ctx.res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    ctx.res.end(docsHtml);
  });

  router.get('/docs/:file', async (ctx) => {
    const contentType = STATIC_FILES[ctx.params.file];
    if (!contentType) throw notFound('Arquivo não encontrado');

    const content = await readFile(join(swaggerUiDir, ctx.params.file));
    ctx.res.writeHead(200, { 'content-type': contentType });
    ctx.res.end(content);
  });
}

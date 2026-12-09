import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApiRouter } from './server/api.ts';
import { resolveSessionSecret } from './server/auth.ts';
import { ScribeMatchDatabase } from './server/db.ts';

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  const dbPath =
    process.env.SCRIBEMATCH_DB_PATH || path.resolve(process.cwd(), 'data', 'scribematch.sqlite');
  const db = new ScribeMatchDatabase(dbPath);
  const sessionSecret = resolveSessionSecret();

  app.use('/api', createApiRouter(db, sessionSecret));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ScribeMatch server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ScribeMatch server:', err);
  process.exit(1);
});

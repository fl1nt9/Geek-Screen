import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './src/server/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 7000;
const IS_DEV_FLAG = process.argv.includes('--dev');
const IS_PROD =
  !IS_DEV_FLAG &&
  (process.env.NODE_ENV === 'production' ||
    fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')));

function isAddonOrApiPath(pathname: string): boolean {
  if (/\.json$/i.test(pathname)) return true;
  if (/^\/(?:api|health)(?:\/|$)/i.test(pathname)) return true;
  if (/^\/(?:[^/]+\/)?(?:catalog|meta|stream)(?:\/|$)/i.test(pathname)) return true;
  return false;
}

function isStaticAssetPrefix(pathname: string): boolean {
  return /^\/(?:assets|icons|font)\//i.test(pathname);
}

function sendJsonNotFound(res: Response): void {
  res
    .status(404)
    .set({
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    })
    .json({ error: 'Not found' });
}

async function startServer() {
  const app = createApp();

  // Frontend Vite dev middleware or production dist static serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (isAddonOrApiPath(req.path)) {
        sendJsonNotFound(res);
        return;
      }
      next();
    });
    app.use(vite.middlewares);

    // SPA fallback for Stremio /configure and /:config/configure routes in dev
    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      if (isAddonOrApiPath(req.path)) {
        sendJsonNotFound(res);
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      '/icons',
      express.static(path.join(distDir, 'icons'), {
        setHeaders: (res) => {
          res.setHeader('Access-Control-Allow-Origin', '*');
        },
      }),
    );
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (isAddonOrApiPath(req.path)) {
        sendJsonNotFound(res);
        return;
      }
      if (isStaticAssetPrefix(req.path)) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Geek Screen server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    const forceTimer = setTimeout(() => process.exit(0), 5000);
    forceTimer.unref();
    server.close(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start Geek Screen server:', err);
  process.exit(1);
});

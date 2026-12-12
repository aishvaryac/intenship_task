import http from 'http';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { connectDB } from './config/db.ts';
import { env } from './config/env.ts';
import { logger } from './config/logger.ts';
import { createExpressApp } from './app.ts';
import { initSocketServer } from './sockets/socketHandler.ts';

async function bootstrap() {
  const app = createExpressApp();
  const httpServer = http.createServer(app);

  initSocketServer(httpServer);

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(process.cwd(), 'vite.config.ts'),
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  await connectDB();

  httpServer.listen(env.port, '0.0.0.0', () => {
    logger.info(`PulseWorks AI backend listening on http://0.0.0.0:${env.port}`);
  });
}

bootstrap().catch((err) => {
  logger.error(`Fatal server startup error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});

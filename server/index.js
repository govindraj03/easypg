import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = createApp({ dataDir: process.env.DATA_DIR || join(root, 'data') });
const port = Number(process.env.PORT) || 3000;

if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  const dist = join(root, 'dist');
  if (!existsSync(join(dist, 'index.html'))) {
    console.error('The site isn’t built yet. Run "npm run build" first.');
    process.exit(1);
  }
  app.use('/assets', express.static(join(dist, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get('*', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(join(dist, 'index.html')));
}

app.listen(port, () => console.log(`Eazypg is running at http://localhost:${port}`));

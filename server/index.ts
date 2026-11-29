import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAssistantRouter } from './assistant';
import { loadServerEnvironment } from './environment';

const env = loadServerEnvironment();
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (!existsSync(new URL('../dist/index.html', import.meta.url))) {
  console.error('Execute npm run build antes de iniciar o servidor.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  next();
});
app.use(createAssistantRouter(env));
app.use('/api', (_req, res) => { res.status(404).json({ error: 'Rota não encontrada.' }); });
app.use(express.static(dist));

const host = env.HOST || '127.0.0.1';
const port = Number(env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Configure PORT com um número entre 1 e 65535.');
  process.exit(1);
}
app.listen(port, host, () => console.log(`ELEVA disponível em http://${host.includes(':') ? `[${host}]` : host}:${port}`));

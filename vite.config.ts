import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import express from 'express';
import { defineConfig } from 'vite';
import { createAssistantRouter } from './server/assistant.ts';
import { loadServerEnvironment } from './server/environment.ts';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'eleva-assistant-api',
      configureServer(server) {
        const api = express();
        api.disable('x-powered-by');
        api.use(createAssistantRouter(loadServerEnvironment()));
        server.middlewares.use((req, res, next) => {
          if (/^\/api(?:[/?]|$)/.test(req.url ?? '')) api(req, res);
          else next();
        });
      },
    },
  ],
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.aistudio/**', '**/server/**'],
    },
  },
});

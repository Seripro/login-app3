import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import './db.js';

const app = new Hono();

app.get('/api/health', (c) => {
  return c.json({ ok: true });
});

serve({
  fetch: app.fetch,
  hostname: '127.0.0.1',
  port: 3000,
}, (info) => {
  console.log(`API server: http://127.0.0.1:${info.port}`);
});

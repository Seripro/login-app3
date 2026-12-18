import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'drizzle-kit';

const dataDirectory = new URL('./data/', import.meta.url);
mkdirSync(dataDirectory, { recursive: true });

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/schema.ts',
  dbCredentials: {
    url: fileURLToPath(new URL('auth.sqlite', dataDirectory)),
  },
});

import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-sqlite';

const dataDirectory = new URL('../data/', import.meta.url);
mkdirSync(dataDirectory, { recursive: true });

const sqlite = new DatabaseSync(
  fileURLToPath(new URL('auth.sqlite', dataDirectory)),
);

export const db = drizzle({ client: sqlite });

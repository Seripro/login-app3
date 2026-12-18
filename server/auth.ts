import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import { validator } from 'hono/validator';
import { db } from './db.js';
import { hashPassword } from './password.js';
import { users } from './schema.js';
import { createSession } from './session.js';

export const auth = new Hono();

auth.post('/signup', validator('json', (value, c) => {
  const email = typeof value?.email === 'string' ? value.email.trim().toLowerCase() : '';
  const password = value?.password;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: 'メールアドレスを入力してください' }, 400);
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return c.json({ error: 'パスワードは8〜128文字で入力してください' }, 400);
  }

  return { email, password };
}), async (c) => {
  const { email, password } = c.req.valid('json');
  const passwordHash = await hashPassword(password);

  const user = db.insert(users).values({
    id: randomUUID(),
    email,
    passwordHash,
    createdAt: Date.now(),
  }).onConflictDoNothing({ target: users.email })
    .returning({ id: users.id, email: users.email })
    .get();

  if (!user) {
    return c.json({ error: 'このメールアドレスは登録済みです' }, 409);
  }

  const session = createSession(user.id);
  setCookie(c, 'session_token', session.token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(session.expiresAt),
  });

  return c.json({ user }, 201);
});

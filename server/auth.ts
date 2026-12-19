import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { validator } from "hono/validator";
import { db } from "./db.js";
import { hashPassword, verifyPassword } from "./password.js";
import { users } from "./schema.js";
import { createSession, deleteSession, getSessionUser } from "./session.js";

export const auth = new Hono();

const validateCredentials = validator("json", (value, c) => {
  const email =
    typeof value?.email === "string" ? value.email.trim().toLowerCase() : "";
  const password = value?.password;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: "メールアドレスを入力してください" }, 400);
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return c.json({ error: "パスワードは8〜128文字で入力してください" }, 400);
  }

  return { email, password };
});

auth.post("/signup", validateCredentials, async (c) => {
  const { email, password } = c.req.valid("json");
  const passwordHash = await hashPassword(password);

  const user = db
    .insert(users)
    .values({
      id: randomUUID(),
      email,
      passwordHash,
      createdAt: Date.now(),
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id, email: users.email })
    .get();

  if (!user) {
    return c.json({ error: "このメールアドレスは登録済みです" }, 409);
  }

  const session = createSession(user.id);
  setCookie(c, "session_token", session.token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(session.expiresAt),
  });

  return c.json({ user }, 201);
});

auth.post("/login", validateCredentials, async (c) => {
  const { email, password } = c.req.valid("json");
  const user = db.select().from(users).where(eq(users.email, email)).get();

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return c.json({ error: "メールアドレスまたはパスワードが違います" }, 401);
  }

  // DBにセッションを保存
  const session = createSession(user.id);

  // Cookieにトークンを保存
  setCookie(c, "session_token", session.token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(session.expiresAt),
  });

  return c.json({ user: { id: user.id, email: user.email } });
});

auth.get("/me", (c) => {
  c.header("Cache-Control", "no-store");

  const token = getCookie(c, "session_token");
  if (!token) {
    return c.json({ error: "ログインしてください" }, 401);
  }

  const user = getSessionUser(token);
  if (!user) {
    return c.json({ error: "ログインしてください" }, 401);
  }

  return c.json({ user });
});

auth.post("/logout", csrf(), (c) => {
  c.header("Cache-Control", "no-store");

  const token = getCookie(c, "session_token");
  if (token) {
    deleteSession(token);
  }

  deleteCookie(c, "session_token", {
    httpOnly: true,
    sameSite: "Lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  return c.body(null, 204);
});

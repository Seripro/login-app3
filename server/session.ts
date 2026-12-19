import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "./db.js";
import { sessions, users } from "./schema.js";

export function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = Date.now();
  const expiresAt = now + 7 * 24 * 60 * 60 * 1000; // 7日間

  db.insert(sessions)
    .values({
      id: randomUUID(),
      userId,
      tokenHash,
      expiresAt,
      createdAt: now,
    })
    .run();

  // トークン自体はDBに保存せず、Cookieに設定するために返す。
  return { token, expiresAt };
}

export function getSessionUser(token: string) {
  const tokenHash = createHash("sha256").update(token).digest("hex");

  return db
    .select({ id: users.id, email: users.email })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(
      eq(sessions.tokenHash, tokenHash),
      gt(sessions.expiresAt, Date.now()),
    ))
    .get();
}

export function deleteSession(token: string) {
  const tokenHash = createHash("sha256").update(token).digest("hex");

  db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
}

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { db } from "./db.js";
import { sessions } from "./schema.js";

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

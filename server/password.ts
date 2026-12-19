import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify<string, string, number, ScryptOptions, Buffer>(
  scrypt,
);
const scryptOptions: ScryptOptions = {
  N: 131072,
  r: 8,
  p: 1,
  maxmem: 256 * 1024 * 1024,
};

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, 64, scryptOptions);

  // ログイン時にも同じsaltで計算できるよう、一緒に保存する。
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, passwordHash: string) {
  const [salt, savedHash] = passwordHash.split(":");
  // 入力値のパスワードとsaltでhash化する
  const hash = await scryptAsync(password, salt, 64, scryptOptions);

  // 保存されているハッシュ値と入力値から作成したハッシュ値を比較
  // 元のパスワードが一致しているならハッシュも一致する
  return timingSafeEqual(Buffer.from(savedHash, "hex"), hash);
}

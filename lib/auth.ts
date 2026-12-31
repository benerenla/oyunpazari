import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { db } from "./db";
export type User = {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
  balance_cents: number;
};
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get("op_session")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !process.env.DB_NAME)
    return null;
  const [rows] = await db().execute<RowDataPacket[]>(
    "SELECT u.id,u.name,u.email,u.role,COALESCE(w.balance_cents,0) AS balance_cents FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN wallet_accounts w ON w.user_id=u.id WHERE s.token_hash=? AND s.expires_at>NOW()",
    [digest(token)],
  );
  return (rows[0] as User) || null;
}
export async function createSession(userId: number) {
  const previous = (await cookies()).get("op_session")?.value;
  if (previous)
    await db().execute("DELETE FROM sessions WHERE token_hash=?", [
      digest(previous),
    ]);
  const token = randomBytes(32).toString("hex");
  await db().execute(
    "INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 7 DAY))",
    [digest(token), userId],
  );
  (await cookies()).set("op_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 604800,
  });
}

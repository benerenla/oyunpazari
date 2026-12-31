import { isIP } from "node:net";
import { db } from "./db";
import { digest } from "./auth";
import { CommerceError } from "./commerce-error";
import type { RowDataPacket } from "mysql2";

export async function readBoundedJson(
  request: Request,
  limit = 20000,
): Promise<Record<string, unknown>> {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new CommerceError("İstek JSON biçiminde olmalı.", 415);
  if (Number(request.headers.get("content-length") || 0) > limit)
    throw new CommerceError("İstek çok büyük.", 413);
  if (!request.body) throw new CommerceError("İstek gövdesi boş.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new CommerceError("İstek çok büyük.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new CommerceError("Geçerli JSON gönderin.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new CommerceError("Geçerli bir işlem nesnesi gönderin.");
  return body as Record<string, unknown>;
}

export async function limitAuthByProxy(request: Request) {
  // Only enable behind the supplied loopback-only Nginx configuration, which
  // overwrites this header. Never trust caller-provided forwarding headers.
  if (process.env.TRUST_PROXY !== "1") return;
  const address = request.headers.get("x-real-ip") || "";
  if (!isIP(address))
    throw new CommerceError("İstek kaynağı doğrulanamadı.", 403);
  const key = digest("auth-ip:" + address);
  await db().execute(
    "INSERT INTO auth_attempts (attempt_key,attempts,window_start) VALUES (?,1,NOW()) ON DUPLICATE KEY UPDATE attempts=IF(window_start<DATE_SUB(NOW(),INTERVAL 15 MINUTE),1,attempts+1),window_start=IF(window_start<DATE_SUB(NOW(),INTERVAL 15 MINUTE),NOW(),window_start)",
    [key],
  );
  const [[row]] = await db().execute<RowDataPacket[]>(
    "SELECT attempts FROM auth_attempts WHERE attempt_key=?",
    [key],
  );
  if (Number(row.attempts) > 60)
    throw new CommerceError(
      "Çok fazla giriş veya kayıt denemesi. 15 dakika sonra tekrar deneyin.",
      429,
    );
}

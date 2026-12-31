import { z } from "zod";
import type { RowDataPacket } from "mysql2";
import type { User } from "./auth";
import type { IdentitySummary, IdentityDetails } from "./identity-types";
import { db } from "./db";
import { seal, unseal } from "./inventory";
import { CommerceError } from "./commerce-error";

const personalName = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[\p{L}\p{M}]+(?:[ '\-][\p{L}\p{M}]+)*$/u);
const submission = z.object({
  firstName: personalName,
  lastName: personalName,
  tckn: z.string().regex(/^[1-9]\d{10}$/),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value &&
        value >= "1900-01-01" &&
        value <= new Date().toISOString().slice(0, 10)
      );
    }),
  acknowledged: z.literal(true),
});
function summary(row: RowDataPacket): IdentitySummary {
  return {
    status: row.status,
    maskedTckn: `*******${row.tckn_last_four}`,
    version: row.version,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note,
  };
}
function admin(user: User) {
  if (user.role !== "admin")
    throw new CommerceError(
      "Kimlik incelemesi için yönetici yetkisi gerekli.",
      403,
    );
}
export async function identitySummary(userId: number) {
  const [rows] = await db().execute<RowDataPacket[]>(
    "SELECT status,tckn_last_four,version,submitted_at,reviewed_at,review_note FROM identity_checks WHERE user_id=?",
    [userId],
  );
  return rows[0] ? summary(rows[0]) : null;
}
export async function identityQueue(user: User) {
  admin(user);
  const [rows] = await db().query<RowDataPacket[]>(
    "SELECT i.user_id,i.status,i.tckn_last_four,i.version,i.submitted_at,i.reviewed_at,i.review_note,u.name,u.email FROM identity_checks i JOIN users u ON u.id=i.user_id ORDER BY (i.status='pending') DESC,i.submitted_at DESC LIMIT 200",
  );
  return rows.map((row) => ({
    ...summary(row),
    userId: row.user_id,
    name: row.name,
    email: row.email,
  }));
}
export async function identityDetails(
  user: User,
  userId: number,
): Promise<IdentityDetails> {
  admin(user);
  if (!Number.isSafeInteger(userId) || userId < 1)
    throw new CommerceError("Geçersiz başvuru.");
  const [rows] = await db().execute<RowDataPacket[]>(
    "SELECT payload,version FROM identity_checks WHERE user_id=?",
    [userId],
  );
  if (!rows[0]) throw new CommerceError("Kimlik başvurusu bulunamadı.", 404);
  // Full details are returned only on explicit admin access; payloads never enter logs.
  await db().execute(
    "INSERT INTO identity_audit (user_id,actor_id,event) VALUES (?,?,'admin_viewed')",
    [userId, user.id],
  );
  const content = JSON.parse(unseal(rows[0].payload));
  return {
    userId,
    version: rows[0].version,
    firstName: content.firstName,
    lastName: content.lastName,
    birthDate: content.birthDate,
    tckn: content.tckn,
  };
}
export async function identityAction(
  user: User,
  body: Record<string, unknown>,
) {
  if (body.action === "submit_identity") {
    const parsed = submission.safeParse(body);
    if (!parsed.success)
      throw new CommerceError(
        "Ad, soyad, 11 haneli TCKN, geçerli doğum tarihi ve bilgilendirme kutusunu kontrol et.",
      );
    const { acknowledged: _, ...details } = parsed.data;
    const payload = seal(JSON.stringify(details)).payload;
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute("SELECT id FROM users WHERE id=? FOR UPDATE", [
        user.id,
      ]);
      const [[recent]] = await connection.execute<RowDataPacket[]>(
        "SELECT COUNT(*) AS total FROM identity_audit WHERE user_id=? AND event='submitted' AND created_at>DATE_SUB(NOW(),INTERVAL 1 HOUR)",
        [user.id],
      );
      if (Number(recent.total) >= 5)
        throw new CommerceError(
          "Çok fazla başvuru güncellemesi. Bir saat sonra tekrar dene.",
          429,
        );
      await connection.execute(
        "INSERT INTO identity_checks (user_id,payload,tckn_last_four,status,submitted_at,consent_at) VALUES (?,?,?,'pending',NOW(),NOW()) ON DUPLICATE KEY UPDATE payload=VALUES(payload),tckn_last_four=VALUES(tckn_last_four),status='pending',version=version+1,submitted_at=NOW(),consent_at=NOW(),reviewed_at=NULL,reviewed_by=NULL,review_note=NULL",
        [user.id, payload, details.tckn.slice(-4)],
      );
      await connection.execute(
        "INSERT INTO identity_audit (user_id,actor_id,event) VALUES (?,?,'submitted')",
        [user.id, user.id],
      );
      await connection.commit();
      return {
        ok: true,
        message:
          "Kimlik bilgilerin inceleme için kaydedildi. Bu işlem resmî kimlik doğrulaması yapmaz.",
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  if (body.action === "review_identity") {
    admin(user);
    const parsed = z
      .object({
        userId: z.number().int().positive().safe(),
        version: z.number().int().positive(),
        decision: z.enum(["approved", "rejected"]),
        note: z.string().trim().max(300),
        manualReviewAcknowledged: z.literal(true),
      })
      .safeParse(body);
    if (!parsed.success)
      throw new CommerceError(
        "Başvuru, karar ve inceleme beyanını kontrol edin.",
      );
    const data = parsed.data;
    if (data.userId === user.id)
      throw new CommerceError("Kendi kimlik başvurunu onaylayamazsın.", 403);
    if (data.decision === "rejected" && data.note.length < 5)
      throw new CommerceError("İade nedeni en az 5 karakter olmalı.");
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute<RowDataPacket[]>(
        "SELECT version,status FROM identity_checks WHERE user_id=? FOR UPDATE",
        [data.userId],
      );
      if (!rows[0]) throw new CommerceError("Başvuru bulunamadı.", 404);
      if (rows[0].version !== data.version || rows[0].status !== "pending")
        throw new CommerceError(
          "Başvuru değişmiş veya daha önce incelenmiş. Listeyi yenileyin.",
          409,
        );
      await connection.execute(
        "UPDATE identity_checks SET status=?,review_note=?,reviewed_by=?,reviewed_at=NOW() WHERE user_id=?",
        [data.decision, data.note || null, user.id, data.userId],
      );
      await connection.execute(
        "INSERT INTO identity_audit (user_id,actor_id,event) VALUES (?,?,?)",
        [
          data.userId,
          user.id,
          data.decision === "approved" ? "admin_approved" : "admin_rejected",
        ],
      );
      await connection.commit();
      return {
        ok: true,
        message:
          "Yönetici incelemesi kaydedildi. Resmî kimlik eşleştirmesi yapılmadı.",
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  return null;
}

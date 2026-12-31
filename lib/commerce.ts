import { z } from "zod";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "./db";
import { seal } from "./inventory";
import type { User } from "./auth";
import { CommerceError } from "./commerce-error";
export { CommerceError } from "./commerce-error";
import { fulfillmentAction } from "./fulfillment";
const uuid = z.uuid();
function id(value: unknown) {
  const n = z.number().int().positive().safe().safeParse(value);
  if (!n.success) throw new CommerceError("Geçersiz kayıt.");
  return n.data;
}
function requestKey(value: unknown) {
  const parsed = uuid.safeParse(value);
  if (!parsed.success)
    throw new CommerceError("İşlem anahtarı eksik. Sayfayı yenileyin.");
  return parsed.data;
}
function admin(user: User) {
  if (user.role !== "admin")
    throw new CommerceError("Yönetici yetkisi gerekli.", 403);
}
export async function commerceAction(
  user: User,
  body: Record<string, unknown>,
) {
  if (body.action === "credit") {
    admin(user);
    const userId = id(body.userId);
    const key = requestKey(body.requestKey);
    const amount = z
      .string()
      .regex(/^\d{1,7}([.,]\d{1,2})?$/)
      .safeParse(body.amount);
    const reason = z.string().trim().min(5).max(240).safeParse(body.reason);
    if (!amount.success || !reason.success)
      throw new CommerceError(
        "Geçerli tutar ve en az 5 karakterli işlem açıklaması girin.",
      );
    const cents = Math.round(Number(amount.data.replace(",", ".")) * 100);
    if (cents < 1 || cents > 100000000)
      throw new CommerceError("Tutar 0,01–1.000.000 TL aralığında olmalı.");
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        "INSERT IGNORE INTO wallet_accounts (user_id) VALUES (?)",
        [userId],
      );
      const [wallets] = await connection.execute<RowDataPacket[]>(
        "SELECT balance_cents FROM wallet_accounts WHERE user_id=? FOR UPDATE",
        [userId],
      );
      const [previous] = await connection.execute<RowDataPacket[]>(
        "SELECT * FROM wallet_ledger WHERE request_key=?",
        [key],
      );
      if (previous.length) {
        if (
          previous[0].user_id !== userId ||
          Number(previous[0].delta_cents) !== cents
        )
          throw new CommerceError(
            "İşlem anahtarı başka bir işlemde kullanılmış.",
            409,
          );
        await connection.rollback();
        return { ok: true, message: "Bu bakiye işlemi daha önce tamamlandı." };
      }
      const balance = Number(wallets[0].balance_cents) + cents;
      if (!Number.isSafeInteger(balance) || balance > 10000000000)
        throw new CommerceError("Bakiye üst sınırı aşılıyor.");
      await connection.execute(
        "UPDATE wallet_accounts SET balance_cents=? WHERE user_id=?",
        [balance, userId],
      );
      await connection.execute(
        "INSERT INTO wallet_ledger (user_id,delta_cents,balance_after_cents,reason,actor_id,request_key) VALUES (?,?,?,?,?,?)",
        [userId, cents, balance, reason.data, user.id, key],
      );
      await connection.commit();
      return {
        ok: true,
        message: "Bakiye eklendi ve işlem geçmişine kaydedildi.",
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  if (body.action === "inventory") {
    admin(user);
    const listingId = id(body.id);
    const parsed = z.string().trim().min(1).max(15000).safeParse(body.codes);
    if (!parsed.success)
      throw new CommerceError("Her satırda bir teslimat içeriği girin.");
    const lines = parsed.data
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (
      lines.length > 100 ||
      lines.some((s) => s.length > 2000) ||
      new Set(lines).size !== lines.length
    )
      throw new CommerceError(
        "En fazla 100 benzersiz satır yükleyebilirsiniz.",
      );
    const sealed = lines.map(seal);
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      const [listings] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM listings WHERE id=? FOR UPDATE",
        [listingId],
      );
      if (!listings.length) throw new CommerceError("İlan bulunamadı.", 404);
      for (const content of sealed)
        await connection.execute(
          "INSERT INTO delivery_inventory (listing_id,payload,fingerprint,added_by) VALUES (?,?,?,?)",
          [listingId, content.payload, content.fingerprint, user.id],
        );
      const [counts] = await connection.execute<RowDataPacket[]>(
        "SELECT COUNT(*) AS available FROM delivery_inventory WHERE listing_id=? AND order_id IS NULL",
        [listingId],
      );
      await connection.execute(
        "UPDATE listings SET auto_delivery=1,stock=? WHERE id=?",
        [counts[0].available, listingId],
      );
      await connection.commit();
      return {
        ok: true,
        message: `${lines.length} teslimat içeriği şifrelenerek eklendi. Otomatik teslimat açık.`,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  if (body.action === "assign_draft") {
    admin(user);
    const draftId = id(body.id);
    const userId = id(body.userId);
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      const [drafts] = await connection.execute<RowDataPacket[]>(
        "SELECT * FROM prepared_listings WHERE id=? FOR UPDATE",
        [draftId],
      );
      const draft = drafts[0];
      if (!draft || draft.assigned_listing_id)
        throw new CommerceError(
          "Taslak bulunamadı veya zaten bir satıcıya bağlandı.",
          409,
        );
      const [users] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM users WHERE id=?",
        [userId],
      );
      if (!users.length)
        throw new CommerceError("Kayıtlı satıcı bulunamadı.", 404);
      const [result] = await connection.execute<ResultSetHeader>(
        "INSERT INTO listings (seller_id,title,game,kind,price,stock,description,theme,image,status) VALUES (?,?,?,?,?,?,?,?,?,'pending')",
        [
          userId,
          draft.title,
          draft.game,
          draft.kind,
          draft.price,
          draft.stock,
          draft.description,
          draft.theme,
          draft.image,
        ],
      );
      await connection.execute(
        "UPDATE prepared_listings SET assigned_listing_id=? WHERE id=?",
        [result.insertId, draftId],
      );
      await connection.commit();
      return {
        ok: true,
        message:
          "Taslak kayıtlı satıcıya bağlandı. Yayınlamak için İlanlar bölümünden onaylayın.",
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  return fulfillmentAction(user, body);
}

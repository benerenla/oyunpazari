import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "./db";
import { seal, unseal } from "./inventory";
import type { User } from "./auth";
import { CommerceError } from "./commerce-error";
const identifier = z.number().int().positive().safe();
function id(value: unknown) {
  const result = identifier.safeParse(value);
  if (!result.success) throw new CommerceError("Geçersiz kayıt.");
  return result.data;
}
function requireAdmin(user: User) {
  if (user.role !== "admin")
    throw new CommerceError("Yönetici yetkisi gerekli.", 403);
}
export function validTurkishIban(value: string) {
  const iban = value.replace(/\s/g, "").toUpperCase();
  if (!/^TR\d{24}$/.test(iban)) return false;
  const numeric = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) =>
    String(c.charCodeAt(0) - 55),
  );
  let remainder = 0;
  for (const digit of numeric)
    remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}
export async function fulfillmentAction(
  user: User,
  body: Record<string, unknown>,
) {
  if (body.action === "save_bank") {
    const parsed = z
      .object({
        iban: z.string().max(60),
        holder: z.string().trim().min(5).max(120),
      })
      .safeParse(body);
    if (!parsed.success || !validTurkishIban(parsed.data.iban))
      throw new CommerceError(
        "Geçerli bir TR IBAN ve hesap sahibi adı soyadı girin.",
      );
    const iban = parsed.data.iban.replace(/\s/g, "").toUpperCase();
    const payload = seal(iban).payload;
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      // Serialize seller confirmation and bank updates for this seller.
      await connection.execute("SELECT id FROM users WHERE id=? FOR UPDATE", [
        user.id,
      ]);
      await connection.execute(
        "INSERT INTO seller_bank_accounts (user_id,iban_payload,holder_name) VALUES (?,?,?) ON DUPLICATE KEY UPDATE iban_payload=VALUES(iban_payload),holder_name=VALUES(holder_name),updated_at=NOW()",
        [user.id, payload, parsed.data.holder],
      );
      const [candidates] = await connection.execute<RowDataPacket[]>(
        "SELECT order_id FROM seller_payouts WHERE seller_id=? AND status='awaiting_bank' ORDER BY order_id",
        [user.id],
      );
      let activated = 0;
      for (const candidate of candidates) {
        // Same lock order as confirmation, disputes and refunds: order first.
        await connection.execute(
          "SELECT id FROM orders WHERE id=? FOR UPDATE",
          [candidate.order_id],
        );
        const [fulfillments] = await connection.execute<RowDataPacket[]>(
          "SELECT stage FROM order_fulfillments WHERE order_id=? FOR UPDATE",
          [candidate.order_id],
        );
        const [payouts] = await connection.execute<RowDataPacket[]>(
          "SELECT status FROM seller_payouts WHERE order_id=? FOR UPDATE",
          [candidate.order_id],
        );
        const stage = fulfillments[0]?.stage;
        if (
          payouts[0]?.status !== "awaiting_bank" ||
          !["waiting_buyer", "confirmed"].includes(stage)
        )
          continue;
        await connection.execute(
          "UPDATE seller_payouts SET iban_payload=?,holder_name=?,status=?,deadline_at=DATE_ADD(NOW(),INTERVAL 16 HOUR) WHERE order_id=?",
          [
            payload,
            parsed.data.holder,
            stage === "confirmed" ? "queued" : "awaiting_buyer",
            candidate.order_id,
          ],
        );
        await connection.execute(
          "INSERT INTO order_events (order_id,actor_id,event) VALUES (?,?,'bank_details_added')",
          [candidate.order_id, user.id],
        );
        activated++;
      }
      await connection.commit();
      return {
        ok: true,
        message: `IBAN bilgilerin kaydedildi.${activated ? ` IBAN bekleyen ${activated} satış için 16 saatlik ödeme takibi başladı; ödeme için müşteri onayı da gerekli.` : ""} Daha önce banka bilgisi alınmış ödeme kayıtları değiştirilmedi.`,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  if (body.action === "seller_delivery_text") {
    const listingId = id(body.id);
    const parsed = z.string().trim().min(5).max(5000).safeParse(body.text);
    if (!parsed.success)
      throw new CommerceError("Teslimat metni 5–5000 karakter olmalı.");
    const payload = seal(parsed.data).payload;
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      const [listings] = await connection.execute<RowDataPacket[]>(
        "SELECT seller_id FROM listings WHERE id=? FOR UPDATE",
        [listingId],
      );
      if (!listings[0] || listings[0].seller_id !== user.id)
        throw new CommerceError(
          "Yalnızca kendi ilanının teslimat metnini düzenleyebilirsin.",
          403,
        );
      await connection.execute(
        "INSERT INTO listing_delivery_text (listing_id,payload) VALUES (?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),updated_at=NOW()",
        [listingId, payload],
      );
      await connection.execute(
        "UPDATE listings SET auto_delivery=1 WHERE id=?",
        [listingId],
      );
      await connection.commit();
      return {
        ok: true,
        message:
          "Teslimat metni şifrelenerek kaydedildi. Yalnızca satın alan müşteriye gösterilir. Her satışta aynı metin gönderilir; tekil kodlar için ayrı stok kullanın.",
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  if (body.action === "buy") {
    const listingId = id(body.id);
    const parsedKey = z.uuid().safeParse(body.requestKey);
    if (!parsedKey.success)
      throw new CommerceError("İşlem anahtarı eksik. Sayfayı yenileyin.");
    if (body.videoAcknowledged !== true)
      throw new CommerceError(
        "Satın almadan önce video kaydını başlatıp “Kaydı başlattım” kutusunu işaretleyin.",
      );
    const key = parsedKey.data;
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      const [listings] = await connection.execute<RowDataPacket[]>(
        "SELECT * FROM listings WHERE id=? FOR UPDATE",
        [listingId],
      );
      const listing = listings[0];
      if (!listing) throw new CommerceError("İlan bulunamadı.", 404);
      await connection.execute(
        "INSERT IGNORE INTO purchase_requests (request_key,user_id,listing_id) VALUES (?,?,?)",
        [key, user.id, listingId],
      );
      const [requests] = await connection.execute<RowDataPacket[]>(
        "SELECT * FROM purchase_requests WHERE request_key=? FOR UPDATE",
        [key],
      );
      const previous = requests[0];
      if (previous.user_id !== user.id || previous.listing_id !== listingId)
        throw new CommerceError("Geçersiz işlem anahtarı.", 409);
      if (previous.order_id) {
        await connection.rollback();
        return {
          ok: true,
          id: previous.order_id,
          message: `#${previous.order_id} siparişi zaten oluşturulmuş. Hesabım bölümünden takip edebilirsin.`,
        };
      }
      if (listing.seller_id === user.id)
        throw new CommerceError("Kendi ilanını satın alamazsın.");
      if (
        listing.status !== "active" ||
        !listing.auto_delivery ||
        listing.stock < 1
      )
        throw new CommerceError("Bu ilan şu anda satın alınamıyor.", 409);
      const [templates] = await connection.execute<RowDataPacket[]>(
        "SELECT payload FROM listing_delivery_text WHERE listing_id=?",
        [listingId],
      );
      const [stock] = await connection.execute<RowDataPacket[]>(
        "SELECT id,payload FROM delivery_inventory WHERE listing_id=? AND order_id IS NULL ORDER BY id LIMIT 1 FOR UPDATE",
        [listingId],
      );
      const content = stock[0] || templates[0];
      if (!content)
        throw new CommerceError(
          "Satıcı teslimat metni veya teslim edilebilir stok eklemeli.",
          409,
        );
      unseal(content.payload);
      const cents = Math.round(Number(listing.price) * 100);
      if (!Number.isSafeInteger(cents) || cents <= 0)
        throw new CommerceError("Geçersiz ürün fiyatı.");
      await connection.execute(
        "INSERT IGNORE INTO wallet_accounts (user_id) VALUES (?)",
        [user.id],
      );
      const [wallets] = await connection.execute<RowDataPacket[]>(
        "SELECT balance_cents FROM wallet_accounts WHERE user_id=? FOR UPDATE",
        [user.id],
      );
      const balance = Number(wallets[0].balance_cents) - cents;
      if (balance < 0) throw new CommerceError("Bakiyen yetersiz.", 409);
      const [result] = await connection.execute<ResultSetHeader>(
        "INSERT INTO orders (buyer_id,listing_id,total,status) VALUES (?,?,?,'paid')",
        [user.id, listingId, listing.price],
      );
      await connection.execute(
        "INSERT INTO order_fulfillments (order_id,seller_id,amount_cents,delivery_payload,video_ack_at,stage) VALUES (?,?,?,?,NOW(),'waiting_seller')",
        [result.insertId, listing.seller_id, cents, content.payload],
      );
      await connection.execute(
        "INSERT INTO order_events (order_id,actor_id,event) VALUES (?,?,'purchased_with_video_ack')",
        [result.insertId, user.id],
      );
      await connection.execute(
        "UPDATE wallet_accounts SET balance_cents=? WHERE user_id=?",
        [balance, user.id],
      );
      await connection.execute(
        "INSERT INTO wallet_ledger (user_id,delta_cents,balance_after_cents,reason,actor_id,order_id,request_key) VALUES (?,?,?,?,?,?,?)",
        [
          user.id,
          -cents,
          balance,
          "Satın alma · tutar teslimat onayı için beklemede",
          user.id,
          result.insertId,
          key,
        ],
      );
      if (stock[0])
        await connection.execute(
          "UPDATE delivery_inventory SET order_id=?,delivered_at=NOW() WHERE id=?",
          [result.insertId, stock[0].id],
        );
      await connection.execute("UPDATE listings SET stock=stock-1 WHERE id=?", [
        listingId,
      ]);
      await connection.execute(
        "UPDATE purchase_requests SET order_id=? WHERE request_key=?",
        [result.insertId, key],
      );
      await connection.commit();
      return {
        ok: true,
        id: result.insertId,
        message: `#${result.insertId} siparişi oluşturuldu. Satıcının teslimat metni hesabında. Satıcının teslim onayından sonra ürünü kontrol edip onayla; satış tutarı o zamana kadar beklemede kalır.`,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  if (
    [
      "seller_confirm",
      "buyer_confirm",
      "report_issue",
      "refund_order",
      "payout_paid",
    ].includes(String(body.action))
  ) {
    const orderId = id(body.id);
    const action = String(body.action);
    const connection = await db().getConnection();
    try {
      await connection.beginTransaction();
      if (action === "seller_confirm")
        await connection.execute("SELECT id FROM users WHERE id=? FOR UPDATE", [
          user.id,
        ]);
      const [orders] = await connection.execute<RowDataPacket[]>(
        "SELECT o.*,f.seller_id,f.stage,f.amount_cents FROM orders o JOIN order_fulfillments f ON f.order_id=o.id WHERE o.id=? FOR UPDATE",
        [orderId],
      );
      const order = orders[0];
      if (!order) throw new CommerceError("Sipariş bulunamadı.", 404);
      if (action === "seller_confirm") {
        if (order.seller_id !== user.id)
          throw new CommerceError("Bu siparişin satıcısı değilsin.", 403);
        if (["waiting_buyer", "confirmed", "paid"].includes(order.stage)) {
          await connection.rollback();
          return { ok: true, message: "Teslimat onayın daha önce kaydedildi." };
        }
        if (order.stage !== "waiting_seller")
          throw new CommerceError(
            "Bu sipariş teslim edildi olarak işaretlenemez.",
            409,
          );
        const [banks] = await connection.execute<RowDataPacket[]>(
          "SELECT * FROM seller_bank_accounts WHERE user_id=?",
          [user.id],
        );
        await connection.execute(
          "UPDATE order_fulfillments SET stage='waiting_buyer',seller_confirmed_at=NOW() WHERE order_id=?",
          [orderId],
        );
        await connection.execute(
          "INSERT INTO seller_payouts (order_id,seller_id,amount_cents,iban_payload,holder_name,status,deadline_at) VALUES (?,?,?,?,?,?,IF(?=1,DATE_ADD(NOW(),INTERVAL 16 HOUR),NULL))",
          [
            orderId,
            user.id,
            order.amount_cents,
            banks[0]?.iban_payload || null,
            banks[0]?.holder_name || null,
            banks[0] ? "awaiting_buyer" : "awaiting_bank",
            banks[0] ? 1 : 0,
          ],
        );
        await connection.execute(
          "INSERT INTO order_events (order_id,actor_id,event) VALUES (?,?,'seller_confirmed')",
          [orderId, user.id],
        );
        await connection.commit();
        return {
          ok: true,
          message: banks[0]
            ? "Teslimat onayın kaydedildi. 16 saatlik ödeme takibi başladı; ödeme için müşteri onayı bekleniyor."
            : "Teslimat onayın kaydedildi. Satış tutarı güvende bekliyor. IBAN bilgilerini eklediğinde 16 saatlik ödeme takibi başlayacak; ödeme için müşteri onayı da gerekli.",
        };
      }
      if (action === "buyer_confirm") {
        if (order.buyer_id !== user.id)
          throw new CommerceError("Bu siparişin alıcısı değilsin.", 403);
        if (["confirmed", "paid"].includes(order.stage)) {
          await connection.rollback();
          return { ok: true, message: "Teslimat onayın zaten kaydedilmiş." };
        }
        if (order.stage !== "waiting_buyer")
          throw new CommerceError(
            "Önce satıcının teslimat onayı gerekli.",
            409,
          );
        const [payouts] = await connection.execute<RowDataPacket[]>(
          "SELECT status FROM seller_payouts WHERE order_id=? FOR UPDATE",
          [orderId],
        );
        await connection.execute(
          "UPDATE order_fulfillments SET stage='confirmed',buyer_confirmed_at=NOW() WHERE order_id=?",
          [orderId],
        );
        await connection.execute(
          "UPDATE orders SET status='delivered' WHERE id=?",
          [orderId],
        );
        await connection.execute(
          "UPDATE seller_payouts SET status='queued' WHERE order_id=? AND status='awaiting_buyer'",
          [orderId],
        );
        await connection.execute(
          "INSERT INTO order_events (order_id,actor_id,event) VALUES (?,?,'buyer_confirmed')",
          [orderId, user.id],
        );
        await connection.commit();
        return {
          ok: true,
          message:
            payouts[0]?.status === "awaiting_bank"
              ? "Teslimatı onayladın. Satış tutarı satıcının IBAN bilgilerini eklemesini bekliyor."
              : "Teslimatı onayladın. Satıcının IBAN ödeme kaydı kuyruğa açıldı.",
        };
      }
      if (action === "report_issue") {
        if (order.buyer_id !== user.id)
          throw new CommerceError("Bu siparişin alıcısı değilsin.", 403);
        if (!["waiting_seller", "waiting_buyer"].includes(order.stage))
          throw new CommerceError("Bu sipariş için sorun kaydı açılamaz.", 409);
        const reason = z
          .string()
          .trim()
          .min(10)
          .max(1000)
          .safeParse(body.reason);
        if (!reason.success)
          throw new CommerceError("Sorunu en az 10 karakterle açıkla.");
        await connection.execute(
          "UPDATE order_fulfillments SET stage='disputed',dispute_reason=? WHERE order_id=?",
          [reason.data, orderId],
        );
        await connection.execute(
          "UPDATE seller_payouts SET status='blocked' WHERE order_id=?",
          [orderId],
        );
        await connection.execute(
          "INSERT INTO order_events (order_id,actor_id,event,detail) VALUES (?,?,'disputed',?)",
          [orderId, user.id, reason.data],
        );
        await connection.commit();
        return {
          ok: true,
          message:
            "Sorun bildirimin alındı. Satıcı ödemesi durduruldu; yönetici incelemesi bekleniyor.",
        };
      }
      if (action === "refund_order") {
        requireAdmin(user);
        const reason = z
          .string()
          .trim()
          .min(10)
          .max(1000)
          .safeParse(body.reason);
        if (!reason.success)
          throw new CommerceError("İade gerekçesi en az 10 karakter olmalı.");
        if (order.stage === "refunded") {
          await connection.rollback();
          return { ok: true, message: "Bu siparişin iadesi zaten tamamlandı." };
        }
        if (
          ![
            "waiting_seller",
            "waiting_buyer",
            "disputed",
            "confirmed",
          ].includes(order.stage)
        )
          throw new CommerceError("Ödenmiş sipariş iade edilemez.", 409);
        const [payouts] = await connection.execute<RowDataPacket[]>(
          "SELECT status FROM seller_payouts WHERE order_id=? FOR UPDATE",
          [orderId],
        );
        if (payouts[0]?.status === "paid")
          throw new CommerceError(
            "Banka ödemesi kaydedilmiş sipariş iade edilemez.",
            409,
          );
        await connection.execute(
          "INSERT IGNORE INTO wallet_accounts (user_id) VALUES (?)",
          [order.buyer_id],
        );
        const [wallets] = await connection.execute<RowDataPacket[]>(
          "SELECT balance_cents FROM wallet_accounts WHERE user_id=? FOR UPDATE",
          [order.buyer_id],
        );
        const balance =
          Number(wallets[0].balance_cents) + Number(order.amount_cents);
        if (!Number.isSafeInteger(balance))
          throw new CommerceError("Geçersiz bakiye.");
        await connection.execute(
          "UPDATE wallet_accounts SET balance_cents=? WHERE user_id=?",
          [balance, order.buyer_id],
        );
        await connection.execute(
          "INSERT INTO wallet_ledger (user_id,delta_cents,balance_after_cents,reason,actor_id,order_id,request_key) VALUES (?,?,?,?,?,?,?)",
          [
            order.buyer_id,
            order.amount_cents,
            balance,
            "Sipariş iadesi · " + reason.data.slice(0, 210),
            user.id,
            orderId,
            randomUUID(),
          ],
        );
        await connection.execute(
          "UPDATE order_fulfillments SET stage='refunded' WHERE order_id=?",
          [orderId],
        );
        await connection.execute(
          "UPDATE orders SET status='cancelled' WHERE id=?",
          [orderId],
        );
        await connection.execute(
          "UPDATE seller_payouts SET status='cancelled' WHERE order_id=?",
          [orderId],
        );
        await connection.execute(
          "INSERT INTO order_events (order_id,actor_id,event,detail) VALUES (?,?,'refunded',?)",
          [orderId, user.id, reason.data],
        );
        await connection.commit();
        return {
          ok: true,
          message:
            "Tutar alıcının platform bakiyesine iade edildi. Daha önce açığa çıkan teslimat bilgisi yeniden stoğa alınmadı.",
        };
      }
      if (action === "payout_paid") {
        requireAdmin(user);
        const reference = z
          .string()
          .trim()
          .min(6)
          .max(120)
          .safeParse(body.reference);
        if (!reference.success || body.transferConfirmed !== true)
          throw new CommerceError(
            "Banka transferini tamamladığını onayla ve gerçek banka işlem referansını gir.",
          );
        const [payouts] = await connection.execute<RowDataPacket[]>(
          "SELECT * FROM seller_payouts WHERE order_id=? FOR UPDATE",
          [orderId],
        );
        const payout = payouts[0];
        if (!payout) throw new CommerceError("Ödeme kaydı bulunamadı.", 404);
        if (payout.status === "paid") {
          if (payout.bank_reference !== reference.data)
            throw new CommerceError(
              "Ödeme farklı referansla zaten kaydedilmiş.",
              409,
            );
          await connection.rollback();
          return { ok: true, message: "Bu banka transferi zaten kaydedilmiş." };
        }
        if (order.stage !== "confirmed" || payout.status !== "queued")
          throw new CommerceError(
            "Müşteri onayı olmadan veya sorunlu sipariş için ödeme kaydı tamamlanamaz.",
            409,
          );
        if (!payout.iban_payload || !payout.holder_name || !payout.deadline_at)
          throw new CommerceError(
            "Satıcının IBAN bilgileri tamamlanmadan ödeme kaydı tamamlanamaz.",
            409,
          );
        await connection.execute(
          "UPDATE seller_payouts SET status='paid',bank_reference=?,paid_by=?,paid_at=NOW() WHERE order_id=?",
          [reference.data, user.id, orderId],
        );
        await connection.execute(
          "UPDATE order_fulfillments SET stage='paid' WHERE order_id=?",
          [orderId],
        );
        await connection.execute(
          "INSERT INTO order_events (order_id,actor_id,event,detail) VALUES (?,?,'bank_transfer_recorded',?)",
          [orderId, user.id, reference.data],
        );
        await connection.commit();
        return {
          ok: true,
          message:
            "Haricen tamamlanan banka transferi referansıyla kaydedildi. Bu işlem bankaya para göndermez.",
        };
      }
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  return null;
}

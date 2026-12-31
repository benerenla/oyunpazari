import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { compare, hash } from "bcryptjs";
import { z } from "zod";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { db } from "@/lib/db";
import { currentUser, createSession, digest } from "@/lib/auth";
import { games, kinds, themeFor } from "@/lib/catalog";
import { commerceAction, CommerceError } from "@/lib/commerce";
import { seal, unseal } from "@/lib/inventory";
import {
  identityAction,
  identityDetails,
  identityQueue,
  identitySummary,
} from "@/lib/identity";
import { readBoundedJson, limitAuthByProxy } from "@/lib/request-security";
export const dynamic = "force-dynamic";
const credentials = z.object({
  email: z
    .email()
    .max(190)
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(10)
    .max(72)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  name: z.string().trim().min(2).max(60).optional(),
});
const listingSchema = z.object({
  title: z.string().trim().min(8).max(120),
  game: z.enum(games as [string, ...string[]]),
  kind: z.enum(kinds as [string, ...string[]]),
  price: z.coerce.number().min(1).max(1000000),
  stock: z.coerce.number().int().min(1).max(10000),
  description: z.string().trim().min(20).max(5000),
  deliveryText: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .refine(
      (value) => !value || value.length >= 5,
      "Teslimat metni en az 5 karakter olmalı.",
    ),
});
function fail(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function GET(req: NextRequest) {
  try {
    const user = await currentUser();
    const view = req.nextUrl.searchParams.get("view");
    if (!user)
      return view === "identity" || view === "identity-detail"
        ? fail("Devam etmek için giriş yapın.", 401)
        : NextResponse.json({ user: null });
    if (view === "identity" || view === "identity-detail") {
      if (user.role !== "admin")
        return fail("Kimlik incelemesi için yönetici yetkisi gerekli.", 403);
      const result =
        view === "identity"
          ? { identities: await identityQueue(user) }
          : {
              identity: await identityDetails(
                user,
                Number(req.nextUrl.searchParams.get("id")),
              ),
            };
      return NextResponse.json(result, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    if (view === "admin") {
      if (user.role !== "admin")
        return fail("Bu işlem için yönetici yetkisi gerekli.", 403);
      const [listings] = await db().query(
        "SELECT l.*,u.name AS seller,(SELECT COUNT(*) FROM delivery_inventory i WHERE i.listing_id=l.id AND i.order_id IS NULL) AS available_codes FROM listings l JOIN users u ON u.id=l.seller_id ORDER BY l.id DESC LIMIT 200",
      );
      const [users] = await db().query(
        "SELECT u.id,u.name,u.email,u.role,COALESCE(w.balance_cents,0) AS balance_cents FROM users u LEFT JOIN wallet_accounts w ON w.user_id=u.id ORDER BY u.id DESC LIMIT 500",
      );
      const [ledger] = await db().query(
        "SELECT w.*,u.name,u.email,a.name AS actor FROM wallet_ledger w JOIN users u ON u.id=w.user_id JOIN users a ON a.id=w.actor_id ORDER BY w.id DESC LIMIT 200",
      );
      const [drafts] = await db().query(
        "SELECT * FROM prepared_listings WHERE assigned_listing_id IS NULL ORDER BY id",
      );
      const [rawPayouts] = await db().query<RowDataPacket[]>(
        "SELECT p.*,u.name AS seller,l.title,f.stage FROM seller_payouts p JOIN users u ON u.id=p.seller_id JOIN orders o ON o.id=p.order_id JOIN listings l ON l.id=o.listing_id JOIN order_fulfillments f ON f.order_id=p.order_id ORDER BY p.deadline_at DESC LIMIT 300",
      );
      const payouts = rawPayouts.map(({ iban_payload, ...p }) => ({
        ...p,
        iban: iban_payload ? unseal(iban_payload) : null,
      }));
      const [sales] = await db().query(
        "SELECT o.id,o.total,o.created_at,l.title,u.name AS seller,b.name AS buyer,f.stage,f.video_ack_at,f.seller_confirmed_at,f.buyer_confirmed_at,f.dispute_reason FROM order_fulfillments f JOIN orders o ON o.id=f.order_id JOIN listings l ON l.id=o.listing_id JOIN users u ON u.id=f.seller_id JOIN users b ON b.id=o.buyer_id ORDER BY o.id DESC LIMIT 300",
      );
      return NextResponse.json(
        { user, listings, users, ledger, drafts, payouts, sales },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const [listings] = await db().execute(
      "SELECT l.*,EXISTS(SELECT 1 FROM listing_delivery_text t WHERE t.listing_id=l.id) AS has_delivery_text FROM listings l WHERE seller_id=? ORDER BY l.id DESC",
      [user.id],
    );
    const [orders] = await db().execute<RowDataPacket[]>(
      "SELECT o.id,o.total,o.status,o.created_at,l.title,COALESCE(f.delivery_payload,i.payload) AS payload,f.stage,f.video_ack_at,f.seller_confirmed_at,f.buyer_confirmed_at,f.dispute_reason,p.deadline_at,p.status AS payout_status FROM orders o JOIN listings l ON l.id=o.listing_id LEFT JOIN delivery_inventory i ON i.order_id=o.id LEFT JOIN order_fulfillments f ON f.order_id=o.id LEFT JOIN seller_payouts p ON p.order_id=o.id WHERE o.buyer_id=? ORDER BY o.id DESC",
      [user.id],
    );
    const [ledger] = await db().execute(
      "SELECT id,delta_cents,balance_after_cents,reason,created_at FROM wallet_ledger WHERE user_id=? ORDER BY id DESC LIMIT 100",
      [user.id],
    );
    const [sales] = await db().execute(
      "SELECT o.id,o.total,o.created_at,l.title,b.name AS buyer,f.stage,f.video_ack_at,f.seller_confirmed_at,f.buyer_confirmed_at,f.dispute_reason,p.deadline_at,p.status AS payout_status,p.bank_reference FROM order_fulfillments f JOIN orders o ON o.id=f.order_id JOIN listings l ON l.id=o.listing_id JOIN users b ON b.id=o.buyer_id LEFT JOIN seller_payouts p ON p.order_id=o.id WHERE f.seller_id=? ORDER BY o.id DESC",
      [user.id],
    );
    const [banks] = await db().execute<RowDataPacket[]>(
      "SELECT iban_payload,holder_name FROM seller_bank_accounts WHERE user_id=?",
      [user.id],
    );
    const bank = banks[0]
      ? { iban: unseal(banks[0].iban_payload), holder: banks[0].holder_name }
      : null;
    return NextResponse.json(
      {
        user,
        listings,
        ledger,
        sales,
        bank,
        identity: await identitySummary(user.id),
        orders: orders.map(({ payload, ...order }) => ({
          ...order,
          delivery: payload ? unseal(payload) : null,
        })),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof CommerceError)
      return fail(error.message, error.status);
    return fail(
      "MySQL bağlantısı kurulamadı. Kurulum yönergesini kontrol edin.",
      503,
    );
  }
}
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const expectedOrigin =
    process.env.APP_URL ||
    `${req.nextUrl.protocol}//${req.headers.get("host")}`;
  if (!origin || origin !== expectedOrigin)
    return fail("Geçersiz istek kaynağı.", 403);
  if (Number(req.headers.get("content-length") || 0) > 20000)
    return fail("İstek çok büyük.", 413);
  try {
    const body = await readBoundedJson(req);
    const action = body.action;
    if (action === "logout") {
      const token = (await cookies()).get("op_session")?.value;
      if (token)
        await db().execute("DELETE FROM sessions WHERE token_hash=?", [
          digest(token),
        ]);
      (await cookies()).delete("op_session");
      return NextResponse.json({ ok: true });
    }
    if (action === "register" || action === "login") {
      await limitAuthByProxy(req);
      const parsed = credentials.safeParse(body);
      if (!parsed.success)
        return fail(
          "Geçerli e-posta ve en az 10 karakterli, UTF-8 biçiminde en fazla 72 baytlık parola girin.",
        );
      const { email, password, name } = parsed.data;
      const key = digest(email.toLowerCase());
      await db().execute(
        "INSERT INTO auth_attempts (attempt_key,attempts,window_start) VALUES (?,1,NOW()) ON DUPLICATE KEY UPDATE attempts=IF(window_start<DATE_SUB(NOW(),INTERVAL 15 MINUTE),1,attempts+1),window_start=IF(window_start<DATE_SUB(NOW(),INTERVAL 15 MINUTE),NOW(),window_start)",
        [key],
      );
      const [limits] = await db().execute<RowDataPacket[]>(
        "SELECT attempts FROM auth_attempts WHERE attempt_key=?",
        [key],
      );
      if (limits[0].attempts > 15)
        return fail("Çok fazla deneme. 15 dakika sonra tekrar deneyin.", 429);
      const [rows] = await db().execute<RowDataPacket[]>(
        "SELECT * FROM users WHERE email=?",
        [email],
      );
      if (action === "register") {
        if (!name) return fail("Adınızı girin.");
        if (rows.length) return fail("Bu e-posta zaten kayıtlı.", 409);
        const [result] = await db().execute<ResultSetHeader>(
          "INSERT INTO users (name,email,password_hash) VALUES (?,?,?)",
          [name, email, await hash(password, 12)],
        );
        await createSession(result.insertId);
      } else {
        if (!rows[0] || !(await compare(password, rows[0].password_hash)))
          return fail("E-posta veya parola hatalı.", 401);
        await createSession(rows[0].id);
      }
      await db().execute("DELETE FROM auth_attempts WHERE attempt_key=?", [
        key,
      ]);
      return NextResponse.json({ ok: true, user: await currentUser() });
    }
    const user = await currentUser();
    if (!user) return fail("Devam etmek için giriş yapın.", 401);
    const identityResult = await identityAction(user, body);
    if (identityResult)
      return NextResponse.json(identityResult, {
        headers: { "Cache-Control": "private, no-store" },
      });
    const commerce = await commerceAction(user, body);
    if (commerce)
      return NextResponse.json(commerce, {
        headers: { "Cache-Control": "private, no-store" },
      });
    if (action === "listing") {
      const data = listingSchema.safeParse(body);
      if (!data.success)
        return fail(
          "İlan alanlarını kontrol edin. Açıklama en az 20 karakter olmalı.",
        );
      const l = data.data;
      const connection = await db().getConnection();
      try {
        await connection.beginTransaction();
        const [result] = await connection.execute<ResultSetHeader>(
          "INSERT INTO listings (seller_id,title,game,kind,price,stock,description,theme,status,auto_delivery) VALUES (?,?,?,?,?,?,?,?,?,?)",
          [
            user.id,
            l.title,
            l.game,
            l.kind,
            l.price,
            l.stock,
            l.description,
            themeFor(l.game),
            "pending",
            l.deliveryText ? 1 : 0,
          ],
        );
        if (l.deliveryText)
          await connection.execute(
            "INSERT INTO listing_delivery_text (listing_id,payload) VALUES (?,?)",
            [result.insertId, seal(l.deliveryText).payload],
          );
        await connection.commit();
        return NextResponse.json({
          ok: true,
          id: result.insertId,
          message: "İlanınız yönetici onayına gönderildi.",
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
    if (action === "moderate") {
      if (user.role !== "admin") return fail("Yetkiniz yok.", 403);
      if (
        typeof body.status !== "string" ||
        !["active", "rejected"].includes(body.status) ||
        typeof body.id !== "number" ||
        !Number.isSafeInteger(body.id)
      )
        return fail("Geçersiz işlem.");
      await db().execute("UPDATE listings SET status=? WHERE id=?", [
        body.status,
        body.id,
      ]);
      return NextResponse.json({ ok: true });
    }
    if (action === "order") {
      if (typeof body.id !== "number" || !Number.isSafeInteger(body.id))
        return fail("Geçersiz ilan.");
      const connection = await db().getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute<RowDataPacket[]>(
          "SELECT * FROM listings WHERE id=? AND status='active' FOR UPDATE",
          [body.id],
        );
        const l = rows[0];
        if (!l || l.stock < 1) {
          await connection.rollback();
          return fail("Bu ilan şu anda satışta değil.", 409);
        }
        if (l.seller_id === user.id) {
          await connection.rollback();
          return fail("Kendi ilanınızı satın alamazsınız.");
        }
        // A request does not take payment, reserve stock or reveal digital goods.
        const [existing] = await connection.execute<RowDataPacket[]>(
          "SELECT id FROM orders WHERE buyer_id=? AND listing_id=? AND status='payment_pending'",
          [user.id, body.id],
        );
        if (existing.length) {
          await connection.rollback();
          return fail("Bu ilan için bekleyen talebiniz zaten var.", 409);
        }
        const [result] = await connection.execute<ResultSetHeader>(
          "INSERT INTO orders (buyer_id,listing_id,total,status) VALUES (?,?,?,?)",
          [user.id, l.id, l.price, "payment_pending"],
        );
        await connection.commit();
        return NextResponse.json({
          ok: true,
          message: `#${result.insertId} sipariş talebi oluşturuldu. Ödeme alınmadı; ürün ayrılmadı.`,
          id: result.insertId,
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
    return fail("Bilinmeyen işlem.");
  } catch (error) {
    if (error instanceof CommerceError)
      return fail(error.message, error.status);
    if ((error as { code?: string }).code === "ER_DUP_ENTRY")
      return fail("Bu kayıt zaten mevcut.", 409);
    return fail(
      "İşlem tamamlanamadı. Veritabanı bağlantısını ve kurulumunu kontrol edin.",
      503,
    );
  }
}

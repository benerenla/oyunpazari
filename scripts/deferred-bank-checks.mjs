import assert from "node:assert/strict";
import { randomUUID, randomInt } from "node:crypto";
import { request } from "@playwright/test";
function testIban() {
  const bban = Array.from({ length: 22 }, () => randomInt(10)).join("");
  const checksum = 98 - Number(BigInt(bban + "292700") % 97n);
  return "TR" + String(checksum).padStart(2, "0") + bban;
}
export async function verifyDeferredBank({
  base,
  admin,
  post,
  password,
  suffix,
}) {
  const seller = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  });
  const buyer = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  });
  try {
    assert.equal(
      (
        await post(seller, {
          action: "register",
          email: `deferred-seller-${suffix}@example.test`,
          name: "IBAN Bekleyen Satıcı",
          password,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await post(buyer, {
          action: "register",
          email: `deferred-buyer-${suffix}@example.test`,
          name: "IBAN Bağımsız Alıcı",
          password,
        })
      ).status,
      200,
    );
    const buyerUser = (await (await buyer.get("/api/market")).json()).user;
    assert.equal(
      (
        await post(admin, {
          action: "credit",
          userId: buyerUser.id,
          amount: "1000.00",
          reason: "Deferred bank integration test",
          requestKey: randomUUID(),
        })
      ).status,
      200,
    );
    const delivery = `TEST-DELIVERY-${randomUUID()}`;
    const listing = await post(seller, {
      action: "listing",
      title: `IBAN bağımsız teslimat ${suffix}`,
      game: "Valorant",
      kind: "Oyun Hesabı",
      price: 10,
      stock: 4,
      description: "IBAN bilgisi olmadan satın alma ve teslimat senaryosu.",
      deliveryText: delivery,
    });
    assert.equal(listing.status, 200);
    assert.equal(
      (
        await post(admin, {
          action: "moderate",
          id: listing.body.id,
          status: "active",
        })
      ).status,
      200,
    );
    const ids = [];
    for (let i = 0; i < 4; i++) {
      const requestKey = randomUUID();
      const data = {
        action: "buy",
        id: listing.body.id,
        requestKey,
        videoAcknowledged: true,
      };
      const purchase = await post(buyer, data);
      assert.equal(
        purchase.status,
        200,
        "Missing seller IBAN must not block purchase",
      );
      if (i === 0)
        assert.equal(
          (await post(buyer, data)).body.id,
          purchase.body.id,
          "Retry cannot double-charge",
        );
      ids.push(purchase.body.id);
    }
    let buyerState = await (await buyer.get("/api/market")).json();
    assert.equal(Number(buyerState.user.balance_cents), 96000);
    for (const id of ids)
      assert.equal(
        buyerState.orders.find((o) => o.id === id).delivery,
        delivery,
        "Delivery content must be available before IBAN exists",
      );
    for (const id of ids.slice(0, 3))
      assert.equal(
        (await post(seller, { action: "seller_confirm", id })).status,
        200,
        "Seller delivery confirmation must not require IBAN",
      );
    const payouts = async () =>
      (await (await admin.get("/api/market?view=admin")).json()).payouts;
    let state = await payouts();
    for (const id of ids.slice(0, 3)) {
      const payout = state.find((p) => p.order_id === id);
      assert.equal(payout.status, "awaiting_bank");
      assert.equal(payout.deadline_at, null);
      assert.equal(payout.iban, null);
    }
    assert.equal(
      (await post(buyer, { action: "buyer_confirm", id: ids[0] })).status,
      200,
      "Buyer can finish delivery while IBAN is missing",
    );
    assert.equal(
      (
        await post(admin, {
          action: "payout_paid",
          id: ids[0],
          reference: `TEST-${randomUUID()}`,
          transferConfirmed: true,
        })
      ).status,
      409,
      "No bank transfer recording until IBAN exists",
    );
    assert.equal(
      (
        await post(buyer, {
          action: "report_issue",
          id: ids[2],
          reason: "Test teslimat sorunu bildirimi.",
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await post(admin, {
          action: "refund_order",
          id: ids[2],
          reason: "IBAN eklenmeden test iadesi.",
        })
      ).status,
      200,
    );
    const originalIban = testIban();
    const [bank, confirmation] = await Promise.all([
      post(seller, {
        action: "save_bank",
        iban: originalIban,
        holder: "Deferred Test Seller",
      }),
      post(seller, { action: "seller_confirm", id: ids[3] }),
    ]);
    assert.equal(bank.status, 200);
    assert.equal(
      confirmation.status,
      200,
      "Bank entry racing confirmation must not leave a stuck payout",
    );
    state = await payouts();
    assert.equal(state.find((p) => p.order_id === ids[0]).status, "queued");
    assert.equal(
      state.find((p) => p.order_id === ids[1]).status,
      "awaiting_buyer",
    );
    assert.equal(
      state.find((p) => p.order_id === ids[3]).status,
      "awaiting_buyer",
    );
    const refunded = state.find((p) => p.order_id === ids[2]);
    assert.equal(refunded.status, "cancelled");
    assert.equal(refunded.iban, null);
    assert.equal(refunded.deadline_at, null);
    for (const id of [ids[0], ids[1], ids[3]]) {
      const payout = state.find((p) => p.order_id === id);
      assert.equal(payout.iban, originalIban);
      const remaining = new Date(payout.deadline_at).getTime() - Date.now();
      assert(remaining > 15.9 * 3600000 && remaining <= 16 * 3600000);
    }
    const deadlines = new Map(
      state
        .filter((p) => ids.includes(p.order_id))
        .map((p) => [p.order_id, p.deadline_at]),
    );
    assert.equal(
      (await post(buyer, { action: "buyer_confirm", id: ids[1] })).status,
      200,
    );
    assert.equal(
      (
        await post(seller, {
          action: "save_bank",
          iban: testIban(),
          holder: "Updated Deferred Seller",
        })
      ).status,
      200,
    );
    assert.equal(
      (await post(seller, { action: "seller_confirm", id: ids[0] })).status,
      200,
    );
    state = await payouts();
    assert.equal(state.find((p) => p.order_id === ids[1]).status, "queued");
    for (const id of [ids[0], ids[1], ids[3]]) {
      const payout = state.find((p) => p.order_id === id);
      assert.equal(payout.deadline_at, deadlines.get(id));
      assert.equal(payout.iban, originalIban);
    }
    buyerState = await (await buyer.get("/api/market")).json();
    assert.equal(
      buyerState.orders.find((o) => o.id === ids[0]).status,
      "delivered",
    );
    console.log(
      "PASS: purchase and delivery without seller IBAN, confirmations without IBAN, deferred settlement, late bank activation, buyer-approval gating, concurrent bank/confirmation, refund preservation, immutable bank/deadline snapshots.",
    );
  } finally {
    await seller.dispose();
    await buyer.dispose();
  }
}

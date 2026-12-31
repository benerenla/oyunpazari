import assert from "node:assert/strict";
import { randomUUID, randomInt } from "node:crypto";
import { request } from "@playwright/test";
import mysql from "mysql2/promise";
function testIban() {
  const bban = Array.from({ length: 22 }, () => randomInt(10)).join("");
  const checksum = 98 - Number(BigInt(bban + "292700") % 97n);
  return "TR" + String(checksum).padStart(2, "0") + bban;
}
export async function verifyCommerce({
  seller,
  buyer,
  admin,
  post,
  id,
  base,
  suffix,
  password,
}) {
  const buyerUser = (await (await buyer.get("/api/market")).json()).user;
  const sellerUser = (await (await seller.get("/api/market")).json()).user;
  const buy = (client, listingId, requestKey = randomUUID()) =>
    post(client, {
      action: "buy",
      id: listingId,
      requestKey,
      videoAcknowledged: true,
    });
  const codeOne = `TEST-${randomUUID()}`,
    codeTwo = `TEST-${randomUUID()}`;
  assert.equal(
    (
      await post(buyer, {
        action: "credit",
        userId: buyerUser.id,
        amount: "500",
        reason: "Unauthorized test",
        requestKey: randomUUID(),
      })
    ).status,
    403,
  );
  assert.equal(
    (await post(buyer, { action: "inventory", id, codes: codeOne })).status,
    403,
  );
  assert.equal(
    (
      await post(admin, {
        action: "credit",
        userId: buyerUser.id,
        amount: "-10",
        reason: "Invalid value test",
        requestKey: randomUUID(),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await post(admin, {
        action: "inventory",
        id,
        codes: `${codeOne}\n${codeTwo}`,
      })
    ).status,
    200,
  );
  assert.equal(
    (await buy(buyer, id)).status,
    409,
    "An unfunded buyer still cannot purchase, independently of seller IBAN",
  );
  assert.equal(
    (
      await post(seller, {
        action: "save_bank",
        iban: "TR00000000000000000000000000",
        holder: "Test Seller",
      })
    ).status,
    400,
  );
  const originalIban = testIban();
  assert.equal(
    (
      await post(seller, {
        action: "save_bank",
        iban: originalIban,
        holder: "Test Seller",
      })
    ).status,
    200,
  );
  assert.equal(
    (await post(buyer, { action: "buy", id, requestKey: randomUUID() })).status,
    400,
    "Video recording acknowledgment is required",
  );
  assert.equal(
    (await buy(buyer, id)).status,
    409,
    "Insufficient balance must not deliver",
  );
  const credit = {
    action: "credit",
    userId: buyerUser.id,
    amount: "500.00",
    reason: "Integration test balance",
    requestKey: randomUUID(),
  };
  assert.equal((await post(admin, credit)).status, 200);
  assert.equal((await post(admin, credit)).status, 200);
  let state = await (await buyer.get("/api/market")).json();
  assert.equal(
    Number(state.user.balance_cents),
    50000,
    "Credit retry must not credit twice",
  );
  const purchaseKey = randomUUID();
  const bought = await buy(buyer, id, purchaseKey);
  assert.equal(bought.status, 200);
  assert.equal((await buy(buyer, id, purchaseKey)).body.id, bought.body.id);
  state = await (await buyer.get("/api/market")).json();
  assert.equal(Number(state.user.balance_cents), 28010);
  let order = state.orders.find((o) => o.id === bought.body.id);
  assert.equal(order.delivery, codeOne);
  assert.equal(order.stage, "waiting_seller");
  assert.equal(order.status, "paid");
  assert(order.video_ack_at);
  let sellerState = await (await seller.get("/api/market")).json();
  assert.equal(
    Number(sellerState.user.balance_cents),
    0,
    "Sale proceeds must stay in escrow, not seller spending balance",
  );
  assert(
    !JSON.stringify(sellerState).includes(codeOne),
    "Seller sales API must not expose buyer code",
  );
  assert.equal(
    (await post(buyer, { action: "buyer_confirm", id: order.id })).status,
    409,
    "Buyer must not confirm before seller",
  );
  assert.equal(
    (await post(buyer, { action: "seller_confirm", id: order.id })).status,
    403,
  );
  assert.equal(
    (await post(seller, { action: "buyer_confirm", id: order.id })).status,
    403,
  );
  assert.equal(
    (await post(seller, { action: "seller_confirm", id: order.id })).status,
    200,
  );
  let adminState = await (await admin.get("/api/market?view=admin")).json();
  let payout = adminState.payouts.find((p) => p.order_id === order.id);
  assert.equal(payout.status, "awaiting_buyer");
  state = await (await buyer.get("/api/market")).json();
  order = state.orders.find((o) => o.id === order.id);
  assert.equal(
    new Date(payout.deadline_at) - new Date(order.seller_confirmed_at),
    16 * 3600000,
    "Deadline must start on seller confirmation, not purchase or buyer confirmation",
  );
  const deadline = payout.deadline_at;
  assert.equal(
    (await post(seller, { action: "seller_confirm", id: order.id })).status,
    200,
  );
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: order.id,
        reference: "TEST-" + randomUUID(),
        transferConfirmed: true,
      })
    ).status,
    409,
    "No bank settlement record before buyer approval",
  );
  assert.equal(
    (
      await post(seller, {
        action: "save_bank",
        iban: testIban(),
        holder: "Updated Test Seller",
      })
    ).status,
    200,
  );
  assert.equal(
    (await post(buyer, { action: "buyer_confirm", id: order.id })).status,
    200,
  );
  assert.equal(
    (await post(buyer, { action: "buyer_confirm", id: order.id })).status,
    200,
  );
  adminState = await (await admin.get("/api/market?view=admin")).json();
  payout = adminState.payouts.find((p) => p.order_id === order.id);
  assert.equal(
    payout.deadline_at,
    deadline,
    "Repeat or buyer confirmation must not reset deadline",
  );
  assert.equal(payout.iban, originalIban, "Bank details must be snapshotted");
  assert.equal(payout.status, "queued");
  const reference = "TEST-" + randomUUID();
  assert.equal(
    (
      await post(seller, {
        action: "payout_paid",
        id: order.id,
        reference,
        transferConfirmed: true,
      })
    ).status,
    403,
  );
  assert.equal(
    (await post(admin, { action: "payout_paid", id: order.id, reference }))
      .status,
    400,
  );
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: order.id,
        reference,
        transferConfirmed: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: order.id,
        reference,
        transferConfirmed: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: order.id,
        reference: "TEST-" + randomUUID(),
        transferConfirmed: true,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await post(admin, {
        action: "refund_order",
        id: order.id,
        reason: "Should not refund a paid bank transfer",
      })
    ).status,
    409,
  );
  const other = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  });
  await post(other, {
    action: "register",
    name: "Parallel buyer",
    email: `parallel-${suffix}@example.test`,
    password,
  });
  const otherUser = (await (await other.get("/api/market")).json()).user;
  await post(admin, {
    action: "credit",
    userId: otherUser.id,
    amount: "500",
    reason: "Concurrent purchase test",
    requestKey: randomUUID(),
  });
  const race = await Promise.all([buy(buyer, id), buy(other, id)]);
  assert.deepEqual(
    race.map((r) => r.status).sort(),
    [200, 409],
    "Only one buyer can claim final code",
  );
  const buyerAfter = await (await buyer.get("/api/market")).json(),
    otherAfter = await (await other.get("/api/market")).json();
  const payloads = [...buyerAfter.orders, ...otherAfter.orders]
    .filter((o) => o.delivery)
    .map((o) => o.delivery);
  assert.deepEqual(new Set(payloads), new Set([codeOne, codeTwo]));
  assert(!JSON.stringify(otherAfter).includes(codeOne));
  assert.equal(
    (await post(admin, { action: "inventory", id, codes: codeOne })).status,
    409,
    "Already used code cannot be reloaded",
  );
  const raceWinner = race[0].status === 200 ? buyer : other;
  const raceOrder = race.find((r) => r.status === 200).body.id;
  assert.equal(
    (await post(seller, { action: "seller_confirm", id: raceOrder })).status,
    200,
  );
  assert.equal(
    (
      await post(raceWinner, {
        action: "report_issue",
        id: raceOrder,
        reason: "Test dispute: product access could not be verified",
      })
    ).status,
    200,
  );
  assert.equal(
    (await post(raceWinner, { action: "buyer_confirm", id: raceOrder })).status,
    409,
  );
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: raceOrder,
        reference: "TEST-" + randomUUID(),
        transferConfirmed: true,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await post(raceWinner, {
        action: "refund_order",
        id: raceOrder,
        reason: "Unauthorized refund test",
      })
    ).status,
    403,
  );
  const winnerBefore = (await (await raceWinner.get("/api/market")).json()).user
    .balance_cents;
  assert.equal(
    (
      await post(admin, {
        action: "refund_order",
        id: raceOrder,
        reason: "Test dispute investigated; refund approved",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await post(admin, {
        action: "refund_order",
        id: raceOrder,
        reason: "Duplicate refund retry must not add money twice",
      })
    ).status,
    200,
  );
  assert.equal(
    Number(
      (await (await raceWinner.get("/api/market")).json()).user.balance_cents,
    ),
    Number(winnerBefore) + 21990,
  );
  const templateText = "TEST PRIVATE SELLER TEXT " + randomUUID();
  const templateListing = await post(seller, {
    action: "listing",
    title: `Template delivery ${suffix}`,
    game: "Valorant",
    kind: "Oyun Hesabı",
    price: 10,
    stock: 2,
    description: "Public test description without access credentials.",
    deliveryText: templateText,
  });
  assert.equal(templateListing.status, 200);
  const templateId = templateListing.body.id;
  assert.equal(
    (
      await post(buyer, {
        action: "seller_delivery_text",
        id: templateId,
        text: "Must not overwrite another seller template",
      })
    ).status,
    403,
  );
  await post(admin, { action: "moderate", id: templateId, status: "active" });
  assert(
    !(await (await fetch(base)).text()).includes(templateText),
    "Private delivery text must not be in public HTML",
  );
  const templatePurchase = await buy(buyer, templateId);
  assert.equal(templatePurchase.status, 200);
  await post(seller, {
    action: "seller_delivery_text",
    id: templateId,
    text: "Changed future template " + randomUUID(),
  });
  const templateOrder = (
    await (await buyer.get("/api/market")).json()
  ).orders.find((o) => o.id === templatePurchase.body.id);
  assert.equal(
    templateOrder.delivery,
    templateText,
    "Existing purchase must retain original delivery text",
  );
  await post(seller, { action: "seller_confirm", id: templateOrder.id });
  adminState = await (await admin.get("/api/market?view=admin")).json();
  assert(!JSON.stringify(adminState).includes(codeOne));
  assert(!JSON.stringify(adminState).includes(templateText));
  assert.equal(Number(adminState.listings.find((l) => l.id === id).stock), 0);
  sellerState = await (await seller.get("/api/market")).json();
  assert.equal(Number(sellerState.user.balance_cents), 0);
  const draft = adminState.drafts[0];
  if (draft) {
    assert.equal(
      (
        await post(buyer, {
          action: "assign_draft",
          id: draft.id,
          userId: sellerUser.id,
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await post(admin, {
          action: "assign_draft",
          id: draft.id,
          userId: sellerUser.id,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await post(admin, {
          action: "assign_draft",
          id: draft.id,
          userId: sellerUser.id,
        })
      ).status,
      409,
    );
  }
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  try {
    const [rows] = await connection.execute(
      "SELECT payload,order_id FROM delivery_inventory WHERE listing_id=?",
      [id],
    );
    assert.equal(rows.length, 2);
    assert(
      rows.every(
        (r) =>
          r.order_id &&
          !r.payload.includes(codeOne) &&
          !r.payload.includes(codeTwo),
      ),
      "Inventory must be encrypted at rest",
    );
    const [snapshots] = await connection.execute(
      "SELECT delivery_payload FROM order_fulfillments WHERE order_id=?",
      [templateOrder.id],
    );
    assert(!snapshots[0].delivery_payload.includes(templateText));
    const [events] = await connection.execute(
      "SELECT event FROM order_events WHERE order_id=?",
      [order.id],
    );
    assert(
      events.some((e) => e.event === "seller_confirmed") &&
        events.some((e) => e.event === "buyer_confirmed") &&
        events.some((e) => e.event === "bank_transfer_recorded"),
    );
    // Simulate an elapsed deadline only in the isolated test database.
    await connection.execute(
      "UPDATE seller_payouts SET deadline_at=DATE_SUB(NOW(),INTERVAL 1 MINUTE) WHERE order_id=?",
      [templateOrder.id],
    );
  } finally {
    await connection.end();
  }
  const overdueState = await (await admin.get("/api/market?view=admin")).json();
  const overdue = overdueState.payouts.find(
    (p) => p.order_id === templateOrder.id,
  );
  assert.equal(
    overdue.status,
    "awaiting_buyer",
    "Expired time must not replace customer approval",
  );
  assert(new Date(overdue.deadline_at).getTime() < Date.now());
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: templateOrder.id,
        reference: "TEST-" + randomUUID(),
        transferConfirmed: true,
      })
    ).status,
    409,
    "Even an overdue payout needs buyer approval",
  );
  await other.dispose();
  console.log(
    "PASS: video acknowledgment, seller text snapshots, escrow, two-party confirmations, 16-hour deadline, IBAN snapshots, payout permission/idempotency, dispute freeze/refund, encryption and concurrent last-stock purchase.",
  );
  return {
    pendingOrderId: templateOrder.id,
    pendingTitle: `Template delivery ${suffix}`,
    existingBankReference: reference,
  };
}

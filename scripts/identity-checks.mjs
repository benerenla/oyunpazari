import assert from "node:assert/strict";
import mysql from "mysql2/promise";
export async function verifyIdentity({ buyer, seller, admin, post }) {
  // Synthetic fixture data, used only against .local/test.env.
  const details = {
    firstName: "Deneme",
    lastName: "Kullanıcı",
    tckn: "99999999999",
    birthDate: "1996-04-12",
    acknowledged: true,
  };
  const before = await (await buyer.get("/api/market")).json();
  const target = before.user.id;
  assert.equal(
    (
      await post(buyer, {
        ...details,
        action: "submit_identity",
        acknowledged: false,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await post(buyer, {
        ...details,
        action: "submit_identity",
        birthDate: "2024-02-31",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await post(buyer, {
        ...details,
        action: "submit_identity",
        birthDate: "2999-01-01",
      })
    ).status,
    400,
  );
  assert.equal(
    (await post(buyer, { ...details, action: "submit_identity", tckn: "123" }))
      .status,
    400,
  );
  const other = (await (await seller.get("/api/market")).json()).user.id;
  assert.equal(
    (
      await post(buyer, {
        ...details,
        action: "submit_identity",
        status: "approved",
        userId: other,
      })
    ).status,
    200,
  );
  const own = await (await buyer.get("/api/market")).json();
  assert.equal(own.identity.status, "pending");
  assert.equal(own.identity.maskedTckn, "*******9999");
  assert.equal(own.identity.version, 1);
  assert(!JSON.stringify(own).includes(details.tckn));
  assert(!JSON.stringify(own.identity).includes(details.birthDate));
  assert.equal(
    (await (await seller.get("/api/market")).json()).identity,
    null,
    "A caller cannot submit on another member's behalf",
  );
  assert.equal(
    (await buyer.get(`/api/market?view=identity-detail&id=${other}`)).status(),
    403,
  );
  assert.equal(
    (
      await seller.get(`/api/market?view=identity-detail&id=${target}`)
    ).status(),
    403,
  );
  assert.equal((await buyer.get("/api/market?view=identity")).status(), 403);
  const queue = await (await admin.get("/api/market?view=identity")).json();
  assert(!JSON.stringify(queue).includes(details.tckn));
  const read = await admin.get(`/api/market?view=identity-detail&id=${target}`);
  assert.equal(read.headers()["cache-control"], "private, no-store");
  const opened = (await read.json()).identity;
  assert.equal(opened.tckn, details.tckn);
  assert.equal(opened.birthDate, details.birthDate);
  const review = {
    action: "review_identity",
    userId: target,
    version: 1,
    decision: "approved",
    note: "",
    manualReviewAcknowledged: true,
  };
  assert.equal((await post(buyer, review)).status, 403);
  assert.equal(
    (await post(admin, { ...review, manualReviewAcknowledged: false })).status,
    400,
  );
  assert.equal((await post(admin, { ...review, version: 99 })).status, 409);
  assert.equal((await post(admin, review)).status, 200);
  assert.equal(
    (await (await buyer.get("/api/market")).json()).identity.status,
    "approved",
  );
  assert.equal((await post(admin, review)).status, 409);
  assert.equal(
    (await post(buyer, { ...details, action: "submit_identity" })).status,
    200,
  );
  assert.equal(
    (await (await buyer.get("/api/market")).json()).identity.status,
    "pending",
  );
  assert.equal(
    (await post(admin, review)).status,
    409,
    "Old-version review cannot approve changed information",
  );
  assert.equal(
    (
      await post(admin, {
        ...review,
        version: 2,
        decision: "rejected",
        note: "Bilgilerini kontrol ederek yeniden gönder.",
      })
    ).status,
    200,
  );
  assert.equal(
    (await (await buyer.get("/api/market")).json()).identity.status,
    "rejected",
  );
  assert.equal(
    (await post(buyer, { ...details, action: "submit_identity" })).status,
    200,
  );
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME,
  });
  try {
    const [[row]] = await connection.execute(
      "SELECT * FROM identity_checks WHERE user_id=?",
      [target],
    );
    assert.equal(row.status, "pending");
    assert.equal(row.version, 3);
    assert.equal(row.review_note, null);
    assert.equal(row.reviewed_by, null);
    for (const value of [
      details.tckn,
      details.firstName,
      details.lastName,
      details.birthDate,
    ])
      assert(
        !row.payload.includes(value),
        "Identity fields must be encrypted at rest",
      );
    const [audit] = await connection.execute(
      "SELECT event FROM identity_audit WHERE user_id=?",
      [target],
    );
    for (const event of [
      "submitted",
      "admin_viewed",
      "admin_approved",
      "admin_rejected",
    ])
      assert(audit.some((row) => row.event === event));
  } finally {
    await connection.end();
  }
  console.log(
    "PASS: identity field/date/consent validation, encrypted storage, masked responses, admin-only access and audit, manual review, stale-review rejection, resubmission resets approval.",
  );
}

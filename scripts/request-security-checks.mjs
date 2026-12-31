import assert from "node:assert/strict";
import http from "node:http";
export async function verifyRequestSecurity({ base, buyer, post }) {
  const oversized = await new Promise((resolve, reject) => {
    const req = http.request(
      base + "/api/market",
      {
        method: "POST",
        headers: { Origin: base, "Content-Type": "application/json" },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            body: Buffer.concat(chunks).toString(),
          }),
        );
      },
    );
    req.on("error", reject);
    req.write('{"action":"login","padding":"');
    req.write("x".repeat(24000));
    req.end('"}');
  });
  assert.equal(
    oversized.status,
    413,
    "Chunked request body must not bypass size limit",
  );
  for (const data of ["{", "[]", "null"]) {
    const response = await buyer.post("/api/market", {
      headers: { "Content-Type": "application/json" },
      data,
    });
    assert.equal(response.status(), 400);
  }
  const unsupported = await buyer.post("/api/market", {
    headers: { "Content-Type": "text/plain" },
    data: "action=login",
  });
  assert.equal(unsupported.status(), 415);
  assert.equal(
    (
      await post(buyer, {
        action: "register",
        email: "oversize-password@example.test",
        name: "Byte Test",
        password: "ı".repeat(40),
      })
    ).status,
    400,
    "bcrypt must never silently truncate an over-72-byte password",
  );
  const home = await buyer.get("/");
  assert.equal(home.headers()["x-content-type-options"], "nosniff");
  assert.equal(home.headers()["x-frame-options"], "DENY");
  assert(
    home
      .headers()
      ["content-security-policy"].includes("frame-ancestors 'none'"),
  );
  assert(
    (await buyer.get("/api/market"))
      .headers()
      ["cache-control"].includes("no-store"),
  );
  assert.equal((await buyer.get("/api/health")).status(), 200);
  console.log(
    "PASS: chunked-body size limit, malformed JSON handling, content type, bcrypt byte limit, security headers and no-store account responses.",
  );
}

import { chromium, request } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { verifyCommerce } from "./fulfillment-checks.mjs";
import { verifyCatalog } from "./catalog-checks.mjs";
import { verifyAuthTheme } from "./auth-theme-checks.mjs";
import { verifyIdentity } from "./identity-checks.mjs";
import { verifyDeferredBank } from "./deferred-bank-checks.mjs";
import { verifyRequestSecurity } from "./request-security-checks.mjs";
// Requires the isolated database configured in .local/test.env. Never uses .env.local.
const base = "http://127.0.0.1:3100";
const server = spawn(
  process.execPath,
  [
    "--env-file=.local/test.env",
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3100",
  ],
  { stdio: "pipe", windowsHide: true },
);
let browser;
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  assert(ready, "Test server did not start");
  process.loadEnvFile(".local/test.env");
  const seller = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  });
  const buyer = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  });
  const admin = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  });
  const password = randomBytes(18).toString("hex");
  const suffix = Date.now();
  const title = `Test Valorant 1000 VP ${suffix}`;
  const post = async (client, data) => {
    const response = await client.post("/api/market", { data });
    return { status: response.status(), body: await response.json() };
  };
  assert.equal(
    (
      await post(seller, {
        action: "register",
        name: "Test Satıcısı",
        email: `seller-${suffix}@example.test`,
        password,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await post(buyer, {
        action: "register",
        name: "Test Alıcısı",
        email: `buyer-${suffix}@example.test`,
        password,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await post(admin, {
        action: "login",
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await post(seller, {
        action: "listing",
        title,
        game: "Valorant",
        kind: "E-Pin",
        price: 219.9,
        stock: 10,
        description:
          "Test amaçlı oluşturulan ürün açıklaması. Gerçek satışa kapalıdır.",
      })
    ).status,
    200,
  );
  let data = await (await seller.get("/api/market")).json();
  const id = data.listings[0].id;
  assert.equal(data.listings[0].status, "pending");
  assert.equal(
    (await post(buyer, { action: "order", id })).status,
    409,
    "Pending listing must not be orderable",
  );
  assert.equal(
    (await post(buyer, { action: "moderate", id, status: "active" })).status,
    403,
  );
  assert.equal(
    (await post(admin, { action: "moderate", id, status: "active" })).status,
    200,
  );
  assert.equal((await post(seller, { action: "order", id })).status, 400);
  assert.equal((await post(buyer, { action: "order", id })).status, 200);
  assert.equal((await post(buyer, { action: "order", id })).status, 409);
  data = await (await buyer.get("/api/market")).json();
  assert.equal(data.orders.length, 1);
  assert.equal(Number(data.orders[0].total), 219.9);
  assert.equal(
    (await post(buyer, { action: "listing", title: "x" })).status,
    400,
  );
  const foreign = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: "https://other.example" },
  });
  assert.equal((await post(foreign, { action: "logout" })).status, 403);
  await foreign.dispose();
  const fulfillmentState = await verifyCommerce({
    seller,
    buyer,
    admin,
    post,
    id,
    base,
    suffix,
    password,
  });
  await verifyIdentity({ buyer, seller, admin, post });
  await verifyRequestSecurity({ base, buyer, post });
  await verifyDeferredBank({ base, admin, post, password, suffix });
  assert.equal((await post(buyer, { action: "logout" })).status, 200);
  assert.equal((await (await buyer.get("/api/market")).json()).user, null);
  console.log(
    "PASS: registration, login, moderation permissions, order validation, duplicate protection, logout, Origin check.",
  );
  const newestTitle = `Yeni eklenen ilan ${suffix}`;
  const newest = await post(seller, {
    action: "listing",
    title: newestTitle,
    game: "Valorant",
    kind: "Oyun Hesabı",
    price: 199.9,
    stock: 1,
    description:
      "Yeni oluşturulan ilanın vitrinin en üstünde görünmesi kontrolü.",
  });
  assert.equal(newest.status, 200);
  assert.equal(
    (
      await post(admin, {
        action: "moderate",
        id: newest.body.id,
        status: "active",
      })
    ).status,
    200,
  );
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1100 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.getByRole("heading", { name: "Vitrin ilanları" }).waitFor();
  assert.equal(
    await page.locator(".listing-title").first().innerText(),
    newestTitle,
    "A newly created and approved listing must lead the storefront",
  );
  assert.equal(
    await page.getByRole("combobox", { name: "İlanları sırala" }).inputValue(),
    "newest",
  );
  assert.equal(
    await page
      .locator(".listing-grid")
      .evaluate(
        (grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length,
      ),
    6,
    "Desktop marketplace should display six columns",
  );
  await page.getByRole("button", { name: "Açık temaya geç" }).click();
  await page.waitForFunction(() =>
    document
      .querySelector(".marketplace-shell")
      ?.classList.contains("marketplace-light"),
  );
  await page.reload();
  await page.waitForFunction(() =>
    document
      .querySelector(".marketplace-shell")
      ?.classList.contains("marketplace-light"),
  );
  await page.screenshot({
    path: "test-results/market-light.png",
    fullPage: false,
  });
  await page.getByRole("button", { name: "Koyu temaya geç" }).click();
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".marketplace-shell")
        ?.classList.contains("marketplace-light"),
  );
  await page.getByRole("button", { name: "Kategoriler", exact: true }).click();
  await page
    .locator("#market-categories")
    .getByRole("button")
    .filter({ hasText: "Valorant" })
    .click();
  assert(
    (await page.locator(".listing-info>small").allTextContents()).every(
      (label) => label === "Valorant",
    ),
  );
  await page
    .getByRole("button", { name: "Tüm ilanları gör", exact: true })
    .click();
  await page.getByRole("button", { name: "Giriş yap veya üye ol" }).click();
  await page.getByRole("dialog").waitFor();
  await verifyAuthTheme({ page, suffix, password });
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.getByRole("button", { name: title, exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("heading", { name: title })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Stok tükendi", exact: true })
      .isDisabled(),
    true,
  );
  assert.equal(
    await page.getByText("Satın al · Önizleme", { exact: true }).count(),
    0,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Favorilere ekle" }).first().click();
  await page.reload();
  await page
    .getByRole("button", { name: "Favorilerden çıkar" })
    .first()
    .waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Favorilerden çıkar" }).count(),
    1,
  );
  await page
    .getByRole("textbox", { name: "İlanlarda ara" })
    .fill("bulunamayan-urun");
  await page
    .getByRole("heading", { name: "Aradığın ilanı bulamadık" })
    .waitFor();
  await page.getByRole("textbox", { name: "İlanlarda ara" }).fill("");
  await mkdir("test-results", { recursive: true });
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Tüm kategoriler", exact: true })
    .click();
  await page.locator("#market-categories").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#market-categories").count(), 0);
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
    false,
    "Mobile overflow",
  );
  assert.deepEqual(errors, [], "Browser runtime errors");
  await post(buyer, {
    action: "login",
    email: `buyer-${suffix}@example.test`,
    password,
  });
  await verifyCatalog({ browser, buyer, post, base });
  const buyerContext = await browser.newContext({
    storageState: await buyer.storageState(),
    viewport: { width: 1280, height: 1000 },
  });
  const buyerPage = await buyerContext.newPage();
  buyerPage.on("pageerror", (e) => errors.push(e.message));
  await buyerPage.goto(base);
  await buyerPage
    .locator(".login-button")
    .filter({ hasText: "Test Alıcısı" })
    .click();
  await buyerPage
    .getByRole("tab", { name: "Siparişlerim", exact: true })
    .waitFor();
  const pendingCard = buyerPage
    .locator(".fulfillment-card")
    .filter({ hasText: fulfillmentState.pendingTitle });
  await pendingCard
    .getByRole("button", { name: "Teslimatı onayla", exact: true })
    .click();
  await buyerPage
    .getByRole("status")
    .filter({ hasText: "Teslimatı onayladın" })
    .waitFor();
  assert.equal(
    (
      await post(admin, {
        action: "payout_paid",
        id: fulfillmentState.pendingOrderId,
        reference: fulfillmentState.existingBankReference,
        transferConfirmed: true,
      })
    ).status,
    409,
    "A bank reference cannot be applied to a second payout",
  );
  await buyerPage
    .getByRole("dialog")
    .screenshot({ path: "test-results/buyer-confirmation.png" });
  await buyerPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await buyerPage.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    "Buyer account mobile overflow",
  );
  await buyerPage
    .getByRole("tab", { name: "IBAN bilgilerim", exact: true })
    .click();
  await buyerPage
    .getByRole("heading", { name: "Satıcı IBAN bilgilerim" })
    .waitFor();
  await buyerPage
    .getByRole("dialog")
    .screenshot({ path: "test-results/bank-account-mobile.png" });
  await buyerContext.close();
  const adminContext = await browser.newContext({
    storageState: await admin.storageState(),
    viewport: { width: 1440, height: 1000 },
  });
  const panel = await adminContext.newPage();
  await panel.goto(base + "/admin");
  await panel.getByRole("heading", { name: "Kullanıcılar & bakiye" }).waitFor();
  await panel
    .getByRole("button", { name: "Otomatik teslimat", exact: true })
    .click();
  await panel
    .getByRole("heading", { name: "Otomatik teslimat stoğu" })
    .waitFor();
  await panel.screenshot({
    path: "test-results/admin-desktop.png",
    fullPage: true,
  });
  await panel.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await panel.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    "Admin mobile overflow",
  );
  await panel.screenshot({
    path: "test-results/admin-mobile.png",
    fullPage: true,
  });
  await panel
    .getByRole("button", { name: "IBAN ödemeleri", exact: true })
    .click();
  await panel.getByRole("heading", { name: "IBAN ödeme kuyruğu" }).waitFor();
  await panel
    .getByRole("combobox", { name: "Ödeme durumuna göre filtrele" })
    .selectOption("queued");
  await panel.screenshot({
    path: "test-results/payouts-mobile.png",
    fullPage: true,
  });
  assert.equal(
    await panel.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    "Payouts mobile overflow",
  );
  await panel.setViewportSize({ width: 1440, height: 1000 });
  await panel.screenshot({
    path: "test-results/payouts-desktop.png",
    fullPage: true,
  });
  await panel
    .getByRole("button", { name: "Kimlik başvuruları", exact: true })
    .click();
  await panel
    .getByRole("heading", { name: "Kimlik başvuruları", exact: true, level: 2 })
    .waitFor();
  await panel
    .locator(".admin-listing-row")
    .filter({ hasText: `buyer-${suffix}@example.test` })
    .getByRole("button", { name: "Başvuruyu incele", exact: true })
    .click();
  await panel
    .locator(".identity-admin-review")
    .getByText("Deneme", { exact: true })
    .waitFor();
  await panel.screenshot({
    path: "test-results/identity-admin.png",
    fullPage: true,
  });
  await panel
    .getByRole("button", { name: "Bilgileri gizle", exact: true })
    .click();
  assert.equal(await panel.locator(".identity-admin-review").count(), 0);
  assert.deepEqual(errors, [], "Buyer account browser errors");
  await adminContext.close();
  console.log(
    "PASS: desktop/mobile rendering, dialog keyboard access, search, persistent favorites; no browser errors or mobile overflow.",
  );
  await seller.dispose();
  await buyer.dispose();
  await admin.dispose();
} finally {
  await browser?.close();
  server.kill();
}

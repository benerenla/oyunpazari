import assert from "node:assert/strict";
export async function verifyCatalog({ browser, buyer, post, base }) {
  const context = await browser.newContext({
    storageState: await buyer.storageState(),
    viewport: { width: 1440, height: 1000 },
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    assert.equal(await page.locator(".listing-card").count(), 24);
    await page.getByRole("button", { name: "Daha fazla ilan göster" }).click();
    assert.equal(await page.locator(".listing-card").count(), 48);
    await page.getByRole("textbox", { name: "İlanlarda ara" }).fill("zeushoop");
    await page.locator(".seller-avatar img").first().waitFor();
    await page.locator(".listing-title").first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("heading", { name: /2016 Discord/ }).waitFor();
    assert.equal(await dialog.locator(".store-avatar img").count(), 1);
    assert.equal(
      await dialog
        .locator(".store-avatar")
        .evaluate((el) => getComputedStyle(el).width),
      "44px",
    );
    await dialog.getByRole("tab", { name: "Değerlendirme (5)" }).click();
    assert.equal(await dialog.locator(".product-review").count(), 5);
    await dialog.getByText(/gerçek müşteri veya doğrulanmış/).waitFor();
    await dialog.getByRole("tab", { name: "Güvenli Alışveriş" }).click();
    await dialog
      .getByRole("heading", { name: "OyunPazarı ile adım adım alışveriş" })
      .waitFor();
    await dialog.getByRole("tab", { name: "Soru & Cevap" }).click();
    await dialog.locator("summary").first().click();
    assert.equal(await dialog.locator("details[open]").count(), 1);
    await dialog.getByRole("tab", { name: "Açıklama", exact: true }).click();
    await dialog.screenshot({
      path: "test-results/product-detail-desktop.png",
    });
    await dialog
      .getByRole("button", { name: "Sepete Ekle", exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "Sepete eklendi", exact: true })
      .click();
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("op-cart")).length,
      ),
      1,
    );
    await page.keyboard.press("Escape");
    await page.reload();
    await page.getByRole("button", { name: "Sepetim", exact: true }).click();
    assert.equal(await dialog.locator(".cart-row").count(), 1);
    await dialog.getByRole("button", { name: "Satın al", exact: true }).click();
    await dialog.getByRole("heading", { name: "Siparişini tamamla" }).waitFor();
    const before = await (await buyer.get("/api/market")).json();
    await dialog
      .getByRole("button", { name: "Siparişi oluştur", exact: true })
      .click();
    await dialog
      .getByRole("heading", { name: "Siparişin oluşturuldu" })
      .waitFor();
    const after = await (await buyer.get("/api/market")).json();
    assert.equal(after.orders.length, before.orders.length + 1);
    assert.equal(
      Number(after.user.balance_cents),
      Number(before.user.balance_cents),
    );
    const order = after.orders.find((o) => o.title.includes("2016 Discord"));
    assert.equal(order.status, "payment_pending");
    assert.equal(Number(order.total), 399.9);
    await dialog.screenshot({
      path: "test-results/product-checkout-desktop.png",
    });
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("textbox", { name: "İlanlarda ara" }).fill("zeushoop");
    await page.locator(".listing-title").first().click();
    await dialog.getByRole("heading", { name: /2016 Discord/ }).waitFor();
    assert.equal(
      await dialog.evaluate((el) => el.scrollWidth > el.clientWidth),
      false,
      "Mobile product detail must fit",
    );
    await dialog.screenshot({ path: "test-results/product-detail-mobile.png" });
    await dialog
      .getByRole("button", { name: "Hemen Satın Al", exact: true })
      .click();
    await dialog.getByRole("heading", { name: "Siparişini tamamla" }).waitFor();
    assert.equal(
      await dialog.evaluate((el) => el.scrollWidth > el.clientWidth),
      false,
    );
    await dialog.screenshot({
      path: "test-results/product-checkout-mobile.png",
    });
    await page.keyboard.press("Escape");
    await page
      .getByRole("textbox", { name: "İlanlarda ara" })
      .fill("FlexyService");
    await page.locator(".listing-title").first().click();
    await dialog.getByRole("tab", { name: "Değerlendirme (3)" }).click();
    assert.equal(await dialog.locator(".product-review").count(), 3);
    assert.deepEqual(errors, []);
    assert.equal(
      (
        await post(buyer, {
          action: "buy",
          id: -1,
          requestKey: crypto.randomUUID(),
          videoAcknowledged: true,
        })
      ).status,
      400,
    );
    console.log(
      "PASS: catalog, tabs, 3/5 sample reviews, persistent cart, real pending order, unchanged balance, desktop/mobile details and checkout.",
    );
  } finally {
    await context.close();
  }
}

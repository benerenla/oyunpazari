import assert from "node:assert/strict";
export async function verifyAuthTheme({ page, suffix, password }) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Tekrar hoş geldin." }).waitFor();
  await dialog
    .getByLabel("E-posta", { exact: true })
    .fill(`buyer-${suffix}@example.test`);
  await dialog.getByLabel("Parola", { exact: true }).fill(password);
  await dialog
    .getByRole("button", { name: "Parolayı göster", exact: true })
    .click();
  assert.equal(
    await dialog.locator('[name="password"]').getAttribute("type"),
    "text",
  );
  await dialog
    .getByRole("button", { name: "Parolayı gizle", exact: true })
    .click();
  assert.equal(
    await dialog.locator('[name="password"]').getAttribute("type"),
    "password",
  );
  await dialog.screenshot({ path: "test-results/login-themed-desktop.png" });
  await dialog.getByRole("button", { name: "Kayıt ol", exact: true }).click();
  await dialog.getByRole("heading", { name: "Aramıza katıl." }).waitFor();
  await dialog
    .getByLabel("Görünen adın", { exact: true })
    .fill("Tema test oyuncusu");
  await dialog.locator("summary").click();
  await dialog.getByText(/parolanın güvenli özeti saklanır/).waitFor();
  assert.equal(
    await dialog.locator('input[type="checkbox"]').getAttribute("required"),
    "",
  );
  await dialog.screenshot({ path: "test-results/register-themed-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await dialog.evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
  );
  await dialog.screenshot({ path: "test-results/register-themed-mobile.png" });
  await dialog
    .getByRole("group", { name: "Hesap işlemi" })
    .getByRole("button", { name: "Giriş yap", exact: true })
    .click();
  await dialog
    .getByLabel("E-posta", { exact: true })
    .fill(`buyer-${suffix}@example.test`);
  await dialog.getByLabel("Parola", { exact: true }).fill(password);
  await dialog.screenshot({ path: "test-results/login-themed-mobile.png" });
  await dialog
    .getByRole("button", { name: "Hesabıma giriş yap", exact: true })
    .click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator(".login-button").click();
  await dialog
    .getByRole("tab", { name: "IBAN bilgilerim", exact: true })
    .click();
  await dialog
    .getByRole("heading", { name: "Banka bilgilerinin gizliliği" })
    .waitFor();
  await dialog
    .getByText("Kimler erişebilir, nasıl kullanılır?", { exact: true })
    .click();
  await dialog
    .getByText(/yetkili yöneticiler, ilgili ödeme kaydındaki/)
    .waitFor();
  assert.equal(
    await dialog.evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
  );
  await dialog.screenshot({ path: "test-results/bank-privacy-mobile.png" });
  await dialog
    .getByRole("tab", { name: "Kimlik doğrulama", exact: true })
    .click();
  await dialog
    .getByRole("heading", {
      name: "Kimlik bilgileri ve doğrulama",
      exact: true,
    })
    .waitFor();
  await dialog
    .getByRole("button", { name: "Kimlik bilgilerimi güncelle", exact: true })
    .click();
  await dialog
    .getByRole("textbox", { name: "T.C. kimlik numarası", exact: true })
    .waitFor();
  assert.equal(await dialog.locator('input[type="tel"]').count(), 0);
  assert.equal(
    await dialog.locator('input[autocomplete="one-time-code"]').count(),
    0,
  );
  assert.equal(
    await dialog.evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
  );
  await dialog.screenshot({ path: "test-results/identity-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await dialog.screenshot({ path: "test-results/identity-desktop.png" });
  await dialog.getByRole("button", { name: "Çıkış yap", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page
    .getByRole("button", { name: "Açık temaya geç", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Giriş yap veya üye ol", exact: true })
    .click();
  await dialog.getByRole("heading", { name: "Tekrar hoş geldin." }).waitFor();
  const lightBackground = await dialog.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  assert.equal(lightBackground, "rgb(255, 255, 255)");
  await dialog.screenshot({ path: "test-results/login-themed-light.png" });
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Koyu temaya geç", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Giriş yap veya üye ol", exact: true })
    .click();
  await dialog.getByRole("heading", { name: "Tekrar hoş geldin." }).waitFor();
  console.log(
    "PASS: themed login/register, password visibility, real login/logout, dark/light/mobile rendering, IBAN privacy disclosure.",
  );
}

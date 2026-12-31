import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const path = new URL("database/prepared-listings.json", root);
const listings = JSON.parse(await readFile(path, "utf8"));
const sources = JSON.parse(
  await readFile(new URL("public/images/listings/sources.json", root), "utf8"),
);
const names = {
  4: "SentinusStore",
  7: "BIGSHOP",
  8: "NemesissCO",
  15: "FLOR00",
  19: "FFstore",
  28: "GamesBazar",
  29: "MTOStore",
  33: "YAGZZ29",
  34: "dijiso",
  38: "FlexyService",
  51: "Anisus",
  52: "Anisus",
  53: "Anisus",
  55: "Anisus",
  56: "MTOStore",
  59: "NemesissCO",
  60: "NemesissCO",
};
const prices = {
  1: 219.9,
  2: 149.9,
  3: 1599.9,
  4: 119.9,
  5: 289.9,
  6: 89.9,
  7: 124.9,
  8: 79.9,
  9: 2499.9,
  10: 1299.9,
  11: 699.9,
  12: 1199.9,
  13: 1499.9,
  14: 1899.9,
  15: 49.9,
  16: 2499.9,
  17: 1199.9,
  18: 999.9,
  19: 699.9,
  20: 399.9,
  21: 7999.9,
  22: 9999.9,
  23: 1499.9,
  24: 799.9,
  25: 2499.9,
  26: 2799.9,
  27: 149.9,
  28: 79.9,
  29: 129.9,
  30: 99.9,
  31: 89.9,
  32: 179.9,
  33: 19.9,
  34: 49.9,
  35: 39.9,
  36: 59.9,
  37: 39.9,
  38: 24.9,
  39: 249.9,
  40: 249.9,
  41: 3499.9,
  42: 2499.9,
  43: 1999.9,
  44: 1799.9,
  45: 1299.9,
  46: 149.9,
  47: 99.9,
  48: 99.9,
  49: 199.9,
  50: 149.9,
  51: 24.9,
  52: 74.9,
  53: 99.9,
  54: 59.9,
  55: 124.9,
  56: 349.9,
  57: 299.9,
  58: 299.9,
  59: 299.9,
  60: 499.9,
  61: 299.9,
  62: 799.9,
};
const overrides = {
  4: "Steam • İstediğiniz 4 oyun paketi",
  7: "Roblox • 500 Robux",
  8: "WoW Forever • 50 Gold",
  46: "Metin2 • Barbaros 50 level savaşçı",
  47: "Metin2 • Ezel 30 level ninja, 5 karakter",
  48: "Metin2 • Barbaros 30 level ninja, 5 karakter",
  49: "Metin2 • Ezel 60 level savaşçı",
  50: "Metin2 • Ezel 50 level savaşçı",
};
for (const listing of listings) {
  const source = sources.find(
    (s) => s.file === (listing.originalImage || listing.image),
  );
  listing.title =
    overrides[listing.id] ||
    source?.sourceTitle
      ?.trim()
      .replace(/[⭐️⚡✅★]/gu, "")
      .trim()
      .slice(0, 120) ||
    listing.title;
  listing.seller = names[listing.id] || listing.seller;
  listing.price = prices[listing.id] ?? listing.price;
  listing.draft = false;
  listing.managed = true;
  listing.reviewCount = listing.id % 2 ? 5 : 3;
  listing.features = [
    { label: "Oyun / platform", value: listing.game },
    { label: "Ürün türü", value: listing.kind },
    { label: "Mağaza", value: listing.seller },
    { label: "Teslimat", value: "Sipariş sonrası mağaza desteği" },
  ];
  listing.description = `${listing.title}\n\n${listing.game} kategorisindeki bu ürün ${listing.seller} mağazası tarafından sunulur. Paket içeriği ve ürün bilgilerini yukarıdaki özelliklerden inceleyebilirsin.\n\nNasıl satın alırım?\n1. Sipariş özetindeki ürün ve fiyatı kontrol et.\n2. Siparişini oluştur; ödeme ve teslimat durumunu Hesabım bölümünden takip et.\n3. Ürünü teslim aldıktan sonra bilgileri kontrol ederek teslimatı onayla.\n\nTeslimat ve destek\nHesap ürünlerinde giriş bilgileri, dijital kodlarda ürün anahtarı, oyun parası ürünlerinde ise aktarım bilgileri sipariş üzerinden paylaşılır. Teslimat tamamlanmadan siparişini onaylama. Sorun yaşarsan sipariş üzerinden destek talebi oluştur. Ödeme gerektiren işlemlerde tutar onay ekranında ayrıca gösterilir.`;
}
if (!listings.some((l) => l.id === 63))
  listings.push({
    id: 63,
    title: "2016 Discord hesabı • E-posta ve şifre değiştirilebilir",
    game: "Discord",
    kind: "Oyun Hesabı",
    price: 399.9,
    seller: "zeushoop",
    stock: 1,
    theme: "discord",
    draft: false,
    managed: true,
    reviewCount: 5,
    description:
      "2016 yılında oluşturulmuş Discord hesabı.\n\nE-posta ve şifre değişikliği ile hesabını kişiselleştirebilirsin. Sipariş sonrasında giriş ve devir bilgileri mağaza desteğiyle paylaşılır.\n\nTeslim aldıktan sonra giriş bilgilerini kontrol et, e-posta ve parolanı değiştir ve iki adımlı doğrulamayı etkinleştir. Kontrolünü tamamladıktan sonra teslimatı onayla.\n\nSipariş ve teslimat desteği OyunPazarı üzerinden takip edilir.",
    features: [
      { label: "Oluşturulma yılı", value: "2016" },
      { label: "E-posta", value: "Değiştirilebilir" },
      { label: "Şifre", value: "Değiştirilebilir" },
      { label: "Mağaza", value: "zeushoop" },
    ],
  });
await writeFile(path, JSON.stringify(listings, null, 2) + "\n");
console.log(`${listings.length} mağaza ilanı güncellendi.`);

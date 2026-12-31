import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const root = new URL("../", import.meta.url);
const catalogPath = new URL("database/prepared-listings.json", root);
const sourcePath = new URL("public/images/listings/sources.json", root);
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const sources = JSON.parse(await readFile(sourcePath, "utf8"));
const seen = new Set(sources.map((s) => s.source.split("?")[0]));
const categories = [
  {
    theme: "valorant",
    game: "Valorant",
    path: "/ilanlar/valorant-hesap-satisi.html",
    kind: "Oyun Hesabı",
    titles: [
      "Koleksiyon hesabı",
      "TR sunucu hesabı",
      "Skinli oyuncu hesabı",
      "Rekabetçi oyun hesabı",
      "Özel envanterli hesap",
      "Oyun başlangıç paketi",
    ],
    base: 450,
  },
  {
    theme: "lol",
    game: "League of Legends",
    path: "/ilanlar/lol-hesap-satisi.html",
    kind: "Oyun Hesabı",
    titles: [
      "Şampiyon koleksiyonu",
      "Kostümlü oyuncu hesabı",
      "TR sunucu hesabı",
      "Dereceli oyun hesabı",
      "Envanterli hesap",
      "Oyuncu başlangıç paketi",
    ],
    base: 200,
  },
  {
    theme: "pubg",
    game: "PUBG Mobile",
    path: "/ilanlar/pubg-mobile-hesap-satisi.html",
    kind: "Oyun Hesabı",
    titles: [
      "Koleksiyon hesabı",
      "Kostümlü oyuncu hesabı",
      "Envanterli hesap",
      "Sezonluk oyuncu hesabı",
      "Silah koleksiyonu",
      "Mobil oyun hesabı",
    ],
    base: 750,
  },
  {
    theme: "steam",
    game: "Steam",
    path: "/ilanlar/steam-hesap-satisi.html",
    kind: "Oyun Hesabı",
    titles: [
      "Oyun kütüphanesi",
      "PC oyun paketi",
      "Oyuncu koleksiyonu",
      "Oyun arşivi",
      "Kütüphane hesabı",
      "Dijital oyun paketi",
    ],
    base: 150,
  },
  {
    theme: "steam",
    game: "Steam",
    path: "/ilanlar/steam-random-key.html",
    kind: "E-Pin",
    titles: [
      "Dijital oyun anahtarı",
      "PC oyun kodu",
      "Dijital kod paketi",
      "Oyun anahtarı paketi",
      "Kütüphane kodu",
      "Oyuncu kod paketi",
    ],
    base: 39,
  },
  {
    theme: "knight",
    game: "Knight Online",
    path: "/ilanlar/knight-online-gb.html",
    kind: "Oyun Hesabı",
    titles: [
      "Sunucu hesabı",
      "Karakter paketi",
      "Oyuncu koleksiyonu",
      "Sunucu başlangıç paketi",
      "Karakter hesabı",
      "Oyun hesabı",
    ],
    base: 350,
  },
  {
    theme: "metin",
    game: "Metin2",
    path: "/ilanlar/metin2-hesap-satisi.html",
    kind: "Oyun Hesabı",
    titles: [
      "Karakter hesabı",
      "Kostümlü oyuncu hesabı",
      "Sunucu başlangıç hesabı",
      "Karakter koleksiyonu",
      "Oyun hesabı",
      "Sunucu hesabı",
    ],
    base: 250,
  },
  {
    theme: "roblox",
    game: "Roblox",
    path: "/ilanlar/roblox-hesap-satisi.html",
    kind: "Oyun Parası",
    titles: [
      "Robux paketi",
      "Oyuncu paketi",
      "Robux seçeneği",
      "Oyun parası paketi",
      "Robux fırsatı",
      "Oyuncu koleksiyonu",
    ],
    base: 89,
  },
  {
    theme: "wow",
    game: "World of Warcraft",
    path: "/ilanlar/wow-hesap-satisi.html",
    kind: "Oyun Parası",
    titles: [
      "Gold paketi",
      "Sunucu gold paketi",
      "Oyuncu paketi",
      "Oyun parası paketi",
      "Gold seçeneği",
      "Sunucu paketi",
    ],
    base: 150,
  },
];
function attribute(tag, name) {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"))?.[1] || "";
}
function decode(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}
const prefixes = [
  "Kozmik",
  "Gece",
  "Lunar",
  "Piksel",
  "Nova",
  "Bulut",
  "Kuzey",
  "Gumus",
  "Neon",
  "Kirmizi",
  "Atlas",
  "Mavi",
];
const suffixes = [
  "Tilki",
  "Oyuncu",
  "Kaptan",
  "Baykus",
  "Gezgin",
  "Ejder",
  "Nexus",
  "Panda",
  "Kartal",
  "Aslan",
  "Marti",
];
function alias(n) {
  return (
    prefixes[n % prefixes.length] +
    suffixes[Math.floor(n / prefixes.length) % suffixes.length] +
    String(10 + ((n * 17) % 90))
  );
}
await mkdir(new URL("public/images/listings/imported/", root), {
  recursive: true,
});
let nextId = Math.max(...catalog.map((l) => l.id), 0) + 1;
let added = 0;
for (const category of categories) {
  const page = "https://www.itemsatis.com" + category.path;
  const response = await fetch(page, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    console.log(category.game, "category unavailable", response.status);
    continue;
  }
  const html = await response.text();
  const candidates = [...html.matchAll(/<img\b[^>]*>/gi)]
    .filter((match) =>
      attribute(match[0], "class").includes("post-card-v2__img"),
    )
    .map((match) => ({ tag: match[0], index: match.index }));
  let count = 0;
  for (const candidate of candidates) {
    if (count >= 6) break;
    const image = decode(attribute(candidate.tag, "src")).split("?")[0];
    if (
      !image.startsWith("https://cdn.itemsatis.com/uploads/post_images/") ||
      seen.has(image)
    )
      continue;
    const imageResponse = await fetch(image + "?width=700", {
      signal: AbortSignal.timeout(20000),
    });
    if (
      !imageResponse.ok ||
      !imageResponse.headers.get("content-type")?.startsWith("image/")
    )
      continue;
    const buffer = Buffer.from(await imageResponse.arrayBuffer());
    if (buffer.length > 5000000) continue;
    const hash = createHash("sha256").update(image).digest("hex").slice(0, 16);
    const extension = imageResponse.headers.get("content-type").includes("webp")
      ? "webp"
      : imageResponse.headers.get("content-type").includes("jpeg")
        ? "jpg"
        : "png";
    const file = `/images/listings/imported/${category.theme}-${hash}.${extension}`;
    await writeFile(new URL("public" + file, root), buffer);
    const prefix = html.slice(
      Math.max(0, candidate.index - 4000),
      candidate.index,
    );
    const anchors = [...prefix.matchAll(/href="([^"]+\.html)"/g)];
    const relative = anchors.at(-1)?.[1];
    let sourcePage = page;
    if (relative) {
      const url = new URL(decode(relative), "https://www.itemsatis.com");
      if (
        url.hostname === "www.itemsatis.com" &&
        !url.pathname.includes("/profil/") &&
        !url.pathname.includes("/ilanlar/")
      )
        sourcePage = url.href;
    }
    const entry = {
      id: nextId++,
      title: `${category.game} • ${category.titles[count]}`,
      game: category.game,
      kind: category.kind,
      price: category.base + count * 125 + 0.9,
      seller: alias(nextId),
      stock: 1,
      description:
        "Satıcı kaydı için hazırlanan fotoğraflı ilan. Görsel, fiyat ve ürün bilgileri satışa açılmadan önce satıcı tarafından doğrulanacak. Satın alma önizlemesi ücret almaz ve sipariş oluşturmaz.",
      theme: category.theme,
      image: file,
      sourcePage,
      draft: true,
    };
    catalog.push(entry);
    sources.push({
      game: category.theme,
      file,
      source: image,
      page: sourcePage,
      sourceTitle: decode(attribute(candidate.tag, "alt")),
      importedAt: new Date().toISOString(),
    });
    seen.add(image);
    count++;
    added++;
  }
  console.log(category.game, category.kind, ":", count, "ilan eklendi");
}
await writeFile(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
await writeFile(sourcePath, JSON.stringify(sources, null, 2) + "\n");
console.log(JSON.stringify({ added, total: catalog.length }));

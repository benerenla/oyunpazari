import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const root = new URL("../", import.meta.url);
const catalog = JSON.parse(
  await readFile(new URL("database/prepared-listings.json", root), "utf8"),
);
const names = [...new Set(catalog.map((listing) => listing.seller))];
const profiles = JSON.parse(
  await readFile(new URL("database/seller-profiles.json", root), "utf8"),
);
const unmatched = [];
await mkdir(new URL("public/images/avatars/", root), { recursive: true });
function attribute(tag, name) {
  return tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"))?.[1] || "";
}
function decode(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"');
}
async function collect(name) {
  if (profiles[name.toLowerCase()]) return;
  let tag, finalUrl;
  for (const page of [
    `https://www.itemsatis.com/profil/${encodeURIComponent(name)}.html`,
    `https://www.itemsatis.com/p/${encodeURIComponent(name)}`,
  ]) {
    const response = await fetch(page, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) continue;
    const url = new URL(response.url);
    if (
      url.hostname !== "www.itemsatis.com" ||
      !/^\/(p|profil)\//.test(url.pathname)
    )
      continue;
    const html = await response.text();
    const candidates = [...html.matchAll(/<img\b[^>]*>/gi)]
      .map((m) => m[0])
      .filter(
        (tag) =>
          decode(attribute(tag, "alt")).toLowerCase() === name.toLowerCase() &&
          /\/avatar\/(user|global)\//.test(attribute(tag, "src")),
      );
    tag =
      candidates.find((tag) => attribute(tag, "id") === "userAvatarImg") ||
      candidates[0];
    if (tag) {
      finalUrl = url;
      break;
    }
  }
  // Header avatar only: never use other people's images from ads or comments.
  if (
    !tag ||
    decode(attribute(tag, "alt")).toLowerCase() !== name.toLowerCase()
  ) {
    unmatched.push(name);
    return;
  }
  const src = decode(attribute(tag, "src"));
  const imageUrl = new URL(src, finalUrl);
  if (
    imageUrl.protocol !== "https:" ||
    imageUrl.hostname !== "cdn.itemsatis.com" ||
    !/^\/avatar\/(user|global)\//.test(imageUrl.pathname)
  ) {
    unmatched.push(name);
    return;
  }
  imageUrl.searchParams.set("height", "128");
  const image = await fetch(imageUrl, { signal: AbortSignal.timeout(20000) });
  if (!image.ok) {
    unmatched.push(name);
    return;
  }
  const mime = image.headers.get("content-type")?.split(";")[0];
  const extensions = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const extension = extensions[mime];
  if (
    !extension ||
    Number(image.headers.get("content-length") || 0) > 2000000
  ) {
    unmatched.push(name);
    return;
  }
  const reader = image.body.getReader();
  const parts = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 2000000) {
      await reader.cancel();
      unmatched.push(name);
      return;
    }
    parts.push(value);
  }
  const data = Buffer.concat(parts);
  const signature =
    (extension === "png" && data.subarray(1, 4).toString() === "PNG") ||
    (extension === "jpg" && data[0] === 255 && data[1] === 216) ||
    (extension === "gif" && data.subarray(0, 3).toString() === "GIF") ||
    (extension === "webp" &&
      data.subarray(0, 4).toString() === "RIFF" &&
      data.subarray(8, 12).toString() === "WEBP");
  if (data.length > 2000000 || !signature) {
    unmatched.push(name);
    return;
  }
  const file = `/images/avatars/${createHash("sha256").update(name.toLowerCase()).digest("hex").slice(0, 20)}.${extension}`;
  await writeFile(new URL("public" + file, root), data);
  profiles[name.toLowerCase()] = {
    avatar: file,
    profile: finalUrl.href,
    source: src,
    importedAt: new Date().toISOString(),
  };
  console.log(`Avatar imported: ${name}`);
}
for (let index = 0; index < names.length; index += 4)
  await Promise.all(names.slice(index, index + 4).map(collect));
await writeFile(
  new URL("database/seller-profiles.json", root),
  JSON.stringify(profiles, null, 2) + "\n",
);
await writeFile(
  new URL("docs/avatar-import.json", root),
  JSON.stringify(
    {
      matched: Object.keys(profiles).length,
      unmatched,
      method:
        "Public profile header avatar with exact case-insensitive username match; missing matches keep initials.",
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Matched ${Object.keys(profiles).length} seller profiles; ${unmatched.length} profiles unavailable or unmatched.`,
);

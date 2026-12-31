import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
const listings = JSON.parse(
  await readFile(
    new URL("../database/prepared-listings.json", import.meta.url),
    "utf8",
  ),
);
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME,
});
try {
  await connection.beginTransaction();
  for (const listing of listings) {
    // Internal store identities have no usable password and never need to register.
    const email = `store-${Buffer.from(listing.seller).toString("hex")}@managed.oyunpazari.invalid`;
    await connection.execute(
      "INSERT INTO users (name,email,password_hash) VALUES (?,?,'!managed-store-no-login') ON DUPLICATE KEY UPDATE name=VALUES(name)",
      [listing.seller, email],
    );
    const [[seller]] = await connection.execute(
      "SELECT id FROM users WHERE email=?",
      [email],
    );
    await connection.execute(
      "INSERT INTO prepared_listings (id,title,game,kind,price,stock,description,seller_alias,theme,image,source_page) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE title=VALUES(title),price=VALUES(price),description=VALUES(description),seller_alias=VALUES(seller_alias),image=VALUES(image)",
      [
        listing.id,
        listing.title,
        listing.game,
        listing.kind,
        listing.price,
        listing.stock,
        listing.description,
        listing.seller,
        listing.theme,
        listing.image || null,
        listing.sourcePage || null,
      ],
    );
    const [[draft]] = await connection.execute(
      "SELECT assigned_listing_id FROM prepared_listings WHERE id=? FOR UPDATE",
      [listing.id],
    );
    if (!draft.assigned_listing_id) {
      const [result] = await connection.execute(
        "INSERT INTO listings (seller_id,title,game,kind,price,stock,description,theme,image,status,auto_delivery) VALUES (?,?,?,?,?,?,?,?,?,'active',0)",
        [
          seller.id,
          listing.title,
          listing.game,
          listing.kind,
          listing.price,
          listing.stock,
          listing.description,
          listing.theme,
          listing.image || null,
        ],
      );
      await connection.execute(
        "UPDATE prepared_listings SET assigned_listing_id=? WHERE id=?",
        [result.insertId, listing.id],
      );
    } else {
      // Preserve stock, status and delivery configuration on repeated runs.
      // Only update internal stores, never listings already assigned to a real member.
      await connection.execute(
        "UPDATE listings l JOIN users u ON u.id=l.seller_id SET l.title=?,l.price=?,l.description=?,l.image=?,l.seller_id=? WHERE l.id=? AND u.email LIKE '%@managed.oyunpazari.invalid'",
        [
          listing.title,
          listing.price,
          listing.description,
          listing.image || null,
          seller.id,
          draft.assigned_listing_id,
        ],
      );
    }
  }
  await connection.commit();
  console.log(
    `${listings.length} ilan mağaza üyeliği gerektirmeden siparişe açıldı. Otomatik teslimat ve ödeme ayarları değiştirilmedi.`,
  );
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}

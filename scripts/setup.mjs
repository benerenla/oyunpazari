import mysql from "mysql2/promise";
import { hash } from "bcryptjs";
import { readFile } from "node:fs/promises";
const name = process.env.DB_NAME || "oyunpazari";
if (!/^[a-f0-9]{64}$/i.test(process.env.INVENTORY_KEY || ""))
  throw new Error(
    "INVENTORY_KEY için 64 karakterli hex anahtar üretin. README kurulum bölümüne bakın.",
  );
if (!/^[a-zA-Z0-9_]+$/.test(name))
  throw new Error("DB_NAME yalnızca harf, rakam ve alt çizgi içerebilir.");
if (
  !process.env.ADMIN_EMAIL ||
  !process.env.ADMIN_PASSWORD ||
  process.env.ADMIN_PASSWORD.length < 12 ||
  process.env.ADMIN_PASSWORD.includes("CHANGE_ME")
)
  throw new Error(
    "ADMIN_EMAIL ve en az 12 karakterli gerçek ADMIN_PASSWORD belirleyin.",
  );
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  multipleStatements: true,
});
try {
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await connection.query(`USE \`${name}\``);
  await connection.query(
    await readFile(new URL("../database/schema.sql", import.meta.url), "utf8"),
  );
  await connection.query(
    await readFile(
      new URL("../database/identity.sql", import.meta.url),
      "utf8",
    ),
  );
  await connection.query(
    await readFile(
      new URL("../database/payout-bank.sql", import.meta.url),
      "utf8",
    ),
  );
  const [columns] = await connection.execute(
    "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=?",
    [name, "listings"],
  );
  if (!columns.some((c) => c.COLUMN_NAME === "image"))
    await connection.query(
      "ALTER TABLE listings ADD COLUMN image VARCHAR(240) NULL",
    );
  if (!columns.some((c) => c.COLUMN_NAME === "auto_delivery"))
    await connection.query(
      "ALTER TABLE listings ADD COLUMN auto_delivery BOOLEAN NOT NULL DEFAULT 0",
    );
  const drafts = JSON.parse(
    await readFile(
      new URL("../database/prepared-listings.json", import.meta.url),
      "utf8",
    ),
  );
  for (const l of drafts)
    await connection.execute(
      "INSERT INTO prepared_listings (id,title,game,kind,price,stock,description,seller_alias,theme,image,source_page) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE seller_alias=IF(assigned_listing_id IS NULL,VALUES(seller_alias),seller_alias),image=IF(assigned_listing_id IS NULL,VALUES(image),image),source_page=IF(assigned_listing_id IS NULL,VALUES(source_page),source_page)",
      [
        l.id,
        l.title,
        l.game,
        l.kind,
        l.price,
        l.stock,
        l.description,
        l.seller,
        l.theme,
        l.image || null,
        l.sourcePage || null,
      ],
    );
  await connection.execute(
    "INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin') ON DUPLICATE KEY UPDATE email=VALUES(email)",
    [
      "Yönetici",
      process.env.ADMIN_EMAIL,
      await hash(process.env.ADMIN_PASSWORD, 12),
    ],
  );
  console.log(
    "Veritabanı ve tablolar hazır. Yönetici: " + process.env.ADMIN_EMAIL,
  );
  console.log("Mevcut kullanıcıların parolası veya rolü değiştirilmez.");
} finally {
  await connection.end();
}

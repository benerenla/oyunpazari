import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME,
  multipleStatements: true,
});
try {
  await connection.query(
    await readFile(
      new URL("../database/payout-bank.sql", import.meta.url),
      "utf8",
    ),
  );
  console.log("IBAN bekleyen satıcı ödemeleri için şema güncellendi.");
} finally {
  await connection.end();
}

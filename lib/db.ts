import mysql from "mysql2/promise";
const globalDb = globalThis as unknown as { db?: mysql.Pool };
export function db() {
  if (!process.env.DB_NAME)
    throw new Error(
      "Veritabanı yapılandırılmadı. .env.local dosyasını hazırlayın.",
    );
  return (globalDb.db ??= mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME,
    connectionLimit: 8,
    decimalNumbers: true,
    charset: "utf8mb4",
    connectTimeout: 10000,
    enableKeepAlive: true,
  }));
}

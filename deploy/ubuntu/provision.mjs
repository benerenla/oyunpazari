import mysql from "mysql2/promise";
import { hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { isIP } from "node:net";
const input = JSON.parse(await readFile(process.argv[2], "utf8"));
if (
  !isIP(input.host) &&
  !/^(?=.{1,253}$)[a-z0-9]+(?:[.-][a-z0-9]+)+$/i.test(input.host)
)
  throw Error("Invalid host.");
if (!/^[a-f0-9]{64}$/i.test(input.inventoryKey))
  throw Error(
    "A valid existing encryption key is required for an imported database.",
  );
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.adminEmail))
  throw Error("Invalid administrator email.");
const database = "oyunpazari";
const dbUser = "oyunpazari_app";
const dbPassword = randomBytes(32).toString("hex");
const adminPassword = randomBytes(24).toString("base64url");
const connection = await mysql.createConnection({
  socketPath: "/run/mysqld/mysqld.sock",
  user: "root",
  multipleStatements: true,
});
try {
  const [[existing]] = await connection.query(
    "SELECT COUNT(*) AS total FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?",
    [database],
  );
  if (existing.total)
    throw Error(
      "Database already exists. Refusing to replace existing data; use the update procedure.",
    );
  await connection.query(
    "CREATE DATABASE `oyunpazari` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
  );
  if (input.restoreFile) {
    if (input.restoreFile !== "/root/oyunpazari-import.sql")
      throw Error("Unexpected restore path.");
    const result = spawnSync("mariadb", [database], {
      input: await readFile(input.restoreFile),
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });
    if (result.status !== 0)
      throw Error("Database import failed; inspect the private import file.");
  } else {
    await connection.query("USE `oyunpazari`");
    await connection.query(
      await readFile(
        new URL("../../database/schema.sql", import.meta.url),
        "utf8",
      ),
    );
  }
  await connection.query("USE `oyunpazari`");
  for (const file of ["identity.sql", "payout-bank.sql"])
    await connection.query(
      await readFile(
        new URL(`../../database/${file}`, import.meta.url),
        "utf8",
      ),
    );
  await connection.query("CREATE USER ?@'127.0.0.1' IDENTIFIED BY ?", [
    dbUser,
    dbPassword,
  ]);
  await connection.query(
    "GRANT SELECT, INSERT, UPDATE, DELETE ON `oyunpazari`.* TO ?@'127.0.0.1'",
    [dbUser],
  );
  const [admins] = await connection.execute(
    "SELECT id,role FROM users WHERE email=?",
    [input.adminEmail],
  );
  if (admins[0] && admins[0].role !== "admin")
    throw Error("Configured administrator email belongs to an ordinary user.");
  if (admins[0]) {
    await connection.execute("UPDATE users SET password_hash=? WHERE id=?", [
      await hash(adminPassword, 12),
      admins[0].id,
    ]);
  } else {
    await connection.execute(
      "INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')",
      ["Yönetici", input.adminEmail, await hash(adminPassword, 12)],
    );
  }
  // A local development session must never become a production session.
  await connection.query("DELETE FROM sessions");
  await connection.query("DELETE FROM auth_attempts");
  await writeFile(
    "/etc/oyunpazari/runtime.env",
    [
      "NODE_ENV=production",
      "TZ=Europe/Istanbul",
      "NEXT_TELEMETRY_DISABLED=1",
      "HOSTNAME=127.0.0.1",
      "PORT=3000",
      "TRUST_PROXY=1",
      `APP_URL=https://${input.host}`,
      "DB_HOST=127.0.0.1",
      "DB_PORT=3306",
      `DB_NAME=${database}`,
      `DB_USER=${dbUser}`,
      `DB_PASSWORD=${dbPassword}`,
      `INVENTORY_KEY=${input.inventoryKey}`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  await writeFile(
    "/root/oyunpazari-admin.txt",
    `OyunPazarı VDS yönetici girişi\nAdres: https://${input.host}/admin\nE-posta: ${input.adminEmail}\nParola: ${adminPassword}\n\nBu dosya gizlidir. Yerel geliştirme parolası VDS’de değiştirilmiştir.\n`,
    { mode: 0o600 },
  );
  await writeFile("/etc/oyunpazari/host", input.host + "\n", { mode: 0o600 });
  console.log(
    "Database provisioned; private settings and new administrator credentials written to protected files.",
  );
} finally {
  await connection.end();
}

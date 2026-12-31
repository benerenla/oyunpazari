import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
await mkdir(new URL(".local/", root), { recursive: true });
const file = fileURLToPath(new URL(".local/vds-import.sql", root));
const binary =
  process.env.MYSQLDUMP_PATH ||
  (process.platform === "win32"
    ? "C:/xampp/mysql/bin/mysqldump.exe"
    : "mariadb-dump");
const result = spawnSync(
  binary,
  [
    "--host=" + process.env.DB_HOST,
    "--port=" + process.env.DB_PORT,
    "--user=" + process.env.DB_USER,
    "--single-transaction",
    "--quick",
    "--skip-comments",
    "--hex-blob",
    "--default-character-set=utf8mb4",
    "--result-file=" + file,
    process.env.DB_NAME,
  ],
  {
    env: { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || "" },
    encoding: "utf8",
  },
);
if (result.status !== 0) throw Error("Private database export failed.");
await writeFile(
  new URL(".local/vds-install-input.json", root),
  JSON.stringify({
    host: "185.247.136.180",
    inventoryKey: process.env.INVENTORY_KEY,
    adminEmail: process.env.ADMIN_EMAIL,
    restoreFile: "/root/oyunpazari-import.sql",
  }),
  { mode: 0o600 },
);
console.log(
  "Existing application data and encryption key exported to private .local files. No credentials printed.",
);

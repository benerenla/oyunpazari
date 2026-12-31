const required = [
  "DB_HOST",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
  "APP_URL",
  "INVENTORY_KEY",
];
for (const key of required)
  if (!process.env[key]) throw Error(`Missing production setting: ${key}`);
const origin = new URL(process.env.APP_URL);
if (origin.protocol !== "https:" || origin.origin !== process.env.APP_URL)
  throw Error("APP_URL must be an HTTPS origin without a trailing slash.");
if (process.env.DB_USER === "root" || process.env.DB_PASSWORD.length < 24)
  throw Error("Use the restricted application database account.");
if (!/^[a-f0-9]{64}$/i.test(process.env.INVENTORY_KEY))
  throw Error("Invalid INVENTORY_KEY.");
process.env.NODE_ENV = "production";
process.env.HOSTNAME = "127.0.0.1";
process.env.PORT = "3000";
process.env.TRUST_PROXY = "1";
process.env.NEXT_TELEMETRY_DISABLED = "1";
await import("./server.js");

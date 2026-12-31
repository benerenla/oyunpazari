import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
function inventoryKey() {
  const value = process.env.INVENTORY_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value))
    throw new Error("INVENTORY_KEY yapılandırılmadı.");
  return Buffer.from(value, "hex");
}
export function seal(payload: string) {
  const key = inventoryKey();
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const encrypted = Buffer.concat([
    cipher.update(payload, "utf8"),
    cipher.final(),
  ]);
  return {
    payload: [
      nonce.toString("base64"),
      cipher.getAuthTag().toString("base64"),
      encrypted.toString("base64"),
    ].join("."),
    fingerprint: createHmac("sha256", key).update(payload).digest("hex"),
  };
}
export function unseal(payload: string) {
  const [nonce, tag, encrypted] = payload.split(".");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    inventoryKey(),
    Buffer.from(nonce, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

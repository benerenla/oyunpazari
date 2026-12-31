import { mkdir, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const root = new URL("../", import.meta.url);
await mkdir(new URL("dist/", root), { recursive: true });
const { fileURLToPath } = await import("node:url");
const output = fileURLToPath(new URL("dist/oyunpazari-source.tar.gz", root));
const files = [
  "app",
  "components",
  "lib",
  "public",
  "database",
  "scripts",
  "deploy",
  "docs",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next-env.d.ts",
  "next.config.ts",
  "README.md",
  "AGENTS.md",
];
const result = spawnSync("tar", ["-czf", output, ...files], {
  cwd: root,
  stdio: "inherit",
});
if (result.status !== 0) throw Error("Source archive creation failed.");
console.log(
  `Ubuntu source archive: ${output} (${Math.round((await stat(output)).size / 1024 / 1024)} MiB). Local environment files, passwords, node_modules and test data are excluded.`,
);

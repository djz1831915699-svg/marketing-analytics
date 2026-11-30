import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const result = spawnSync(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "build", "--config", "vite.pages.config.ts"], { cwd: root, stdio: "inherit" });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
const output = path.join(root, "pages-dist");
const generatedAssets = path.join(root, "assets");
const currentAssets = new Set(fs.readdirSync(path.join(output, "assets")));
if (fs.existsSync(generatedAssets)) {
  for (const file of fs.readdirSync(generatedAssets)) {
    if (/\.(?:js|css)(?:\.map)?$/.test(file) && !currentAssets.has(file)) fs.rmSync(path.join(generatedAssets, file));
  }
}
for (const entry of fs.readdirSync(output)) fs.cpSync(path.join(output, entry), path.join(root, entry), { recursive: true });
console.log("GitHub Pages files updated in cafe-de-coral-survey. Commit the source and generated website together.");

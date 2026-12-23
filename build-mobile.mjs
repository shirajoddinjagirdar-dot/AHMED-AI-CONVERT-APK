import { existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const backup = mkdtempSync(join(tmpdir(), "ahmed-mobile-"));

const moved = [
  { from: "src/app/api", to: join(backup, "api") },
  { from: "proxy.ts", to: join(backup, "proxy.ts") },
].filter((item) => existsSync(join(root, item.from)));

function restore() {
  for (const item of moved) {
    const target = join(root, item.from);
    if (existsSync(item.to) && !existsSync(target)) {
      renameSync(item.to, target);
    }
  }
  rmSync(backup, { recursive: true, force: true });
}

console.log("Building static web bundle for the Android app…");

try {
  for (const item of moved) {
    renameSync(join(root, item.from), item.to);
    console.log(`Temporarily moved ${item.from} out of the build`);
  }

  execSync("node node_modules/next/dist/bin/next build", {
    stdio: "inherit",
    env: { ...process.env, MOBILE_BUILD: "1" },
  });

  console.log("Static build ready in ./out");
} finally {
  restore();
}

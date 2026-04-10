/**
 * Load the same secrets the Next app uses, so you do not have to `export` manually.
 * Order: apps/web/.env.local first, then apps/bridge/.env (overrides).
 */
import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const bridgeRoot = resolve(here, "..");
const webEnvLocal = resolve(bridgeRoot, "../web/.env.local");
const bridgeEnv = resolve(bridgeRoot, ".env");

if (existsSync(webEnvLocal)) {
  config({ path: webEnvLocal });
}
if (existsSync(bridgeEnv)) {
  config({ path: bridgeEnv, override: true });
}

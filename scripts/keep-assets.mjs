// GitHub Pages caches HTML for 10 minutes. Keep the previous build's hashed
// CSS/JS files in public/_astro so a cached old HTML still finds its assets.
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";

const SRC = "dist/_astro";
const DST = "public/_astro";
if (existsSync(SRC)) {
  mkdirSync(DST, { recursive: true });
  for (const f of readdirSync(SRC)) {
    if (/\.(css|js)$/.test(f)) cpSync(`${SRC}/${f}`, `${DST}/${f}`);
  }
}

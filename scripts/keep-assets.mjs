// GitHub Pages caches HTML for 10 minutes. Keep the previous build's hashed
// CSS/JS files in public/_astro so a cached old HTML still finds its assets.
// Runs after `astro build`; fails the build if any page references a missing asset.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = "dist/_astro";
const DST = "public/_astro";
if (existsSync(SRC)) {
  mkdirSync(DST, { recursive: true });
  for (const f of readdirSync(SRC)) {
    if (/\.(css|js)$/.test(f)) cpSync(`${SRC}/${f}`, `${DST}/${f}`);
  }
  if (existsSync(`${SRC}/fonts`)) cpSync(`${SRC}/fonts`, `${DST}/fonts`, { recursive: true });
}

function walk(dir) {
  let out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const missing = [];
for (const file of walk("dist")) {
  const html = readFileSync(file, "utf8");
  for (const m of html.matchAll(/(?:href|src)="\/?(_astro\/[^"]+\.(?:css|js))"/g)) {
    if (!existsSync(join("dist", m[1]))) missing.push(`${file} -> ${m[1]}`);
  }
}
if (missing.length) {
  console.error("Missing built assets referenced by HTML:\n" + missing.join("\n"));
  process.exit(1);
}

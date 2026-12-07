import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../site/", import.meta.url));
async function walk(dir) { const entries = await readdir(dir, { withFileTypes: true }); return (await Promise.all(entries.map(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : join(dir, entry.name)))).flat(); }
const files = await walk(root);
let links = 0;
for (const path of files.filter(file => /\.(html|css|js|xml|txt)$/.test(file))) {
  const source = await readFile(path, "utf8");
  if (/\b(?:[A-Z]:[\\/]|\.vsmanager[\\/]|api[_-]?key\s*[:=]|BEGIN (?:RSA |EC )?PRIVATE KEY)\b/i.test(source)) throw new Error(`Private path or key-like content in ${path}`);
  if (!/\.(html|css)$/.test(path)) continue;
  for (const [, html, css] of source.matchAll(/(?:href|src|srcset)="([^"]+)"|url\(([^)]+)\)/g)) {
    const value = (html || css).replaceAll('"', "").replaceAll("'", "");
    if (/^(?:https?:|data:|#|mailto:)/.test(value)) continue;
    const target = resolve(dirname(path), value.split(/[?#]/)[0]);
    const rel = relative(root, target);
    if (rel === ".." || rel.startsWith("../") || rel.startsWith("..\\") || isAbsolute(rel)) throw new Error(`Local link outside site: ${value}`);
    const info = await stat(target);
    if (info.isDirectory()) await stat(join(target, "index.html"));
    links++;
  }
}
for (const required of ["index.html", "privacy/index.html", "CNAME", "robots.txt", "sitemap.xml", "assets/boards-example.webp", "assets/boards-example-dark.webp", "assets/fonts/OFL.txt"]) await stat(join(root, required));
console.log(`Checked ${files.length} files and ${links} local links; site-only artifact present.`);

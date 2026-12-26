import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../site/", import.meta.url));
async function walk(dir) { const entries = await readdir(dir, { withFileTypes: true }); return (await Promise.all(entries.map(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : join(dir, entry.name)))).flat(); }
const files = await walk(root);
const demoRoot = resolve(root, "demo");
const demoFiles = files.filter(file => !isAbsolute(relative(demoRoot,file)) && relative(demoRoot,file) !== ".." && !/^\.\.[\\/]/.test(relative(demoRoot,file)));
async function checkNativeDemo() {
  if (!demoFiles.length) return;
  const read = async name => readFile(join(demoRoot,name),"utf8");
  const index = JSON.parse(await read("replay-index.json"));
  const snapshotSource = await read("snapshot.js");
  const prefix="window.__NIGHT_BLOOM_REPLAY__=";
  assert.ok(snapshotSource.startsWith(prefix)&&snapshotSource.trimEnd().endsWith(";"),"Native demo snapshot envelope");
  const snapshot=JSON.parse(snapshotSource.trimEnd().slice(prefix.length,-1)).snapshot.snapshot;
  assert.equal(snapshot.rooms.length,4);assert.ok(snapshot.rooms.every(room=>room.readOnly===true));
  assert.deepEqual(snapshot.secrets,[]);assert.deepEqual(snapshot.connections,[]);assert.deepEqual(snapshot.logins,[]);assert.deepEqual(snapshot.settings.agentLocations,{});
  assert.equal(snapshot.settings.humanName,"Silvi");
  const expected=new Set(["index.html","launch.js","route.js","sw.js","replay.js","demo-guard.css","snapshot.js","replay-index.json","window.html","public-demo-proof.json"]);
  const forbidden=/E:[\\/]+notebook|C:[\\/]+Users[\\/]+todor|E%3a(?:%5c|%2f)+notebook|C%3a(?:%5c|%2f)+Users(?:%5c|%2f)+todor|TodorPredator|\.vsmanager[\\/]|BEGIN (?:RSA |EC )?PRIVATE KEY/i;
  const scan=(name,text)=>{assert.ok(!forbidden.test(text),`Native demo private workstation data: ${name}`);assert.ok(!/# sourceMappingURL=|\/\*# sourceMappingURL=/i.test(text),`Native demo source map reference: ${name}`);};
  const accept=async(item,area)=>{assert.ok(item&&typeof item.file==="string"&&item.file.startsWith(area+"/"),"Native demo response/asset namespace");assert.match(item.file,/^[a-zA-Z0-9_.\/-]+$/);assert.ok(!item.file.split("/").includes("..")&&!/\.(?:map|sqlite|key|pem|env)$/i.test(item.file),"Native demo file boundary");expected.add(item.file);const bytes=await readFile(join(demoRoot,item.file));if(item.mime?.includes("json")||item.mime?.startsWith("text/")||/\.(js|css|svg|json)$/.test(item.file))scan(item.file,bytes.toString("utf8"));};
  const originProject=snapshot.rooms[0].scope;assert.ok(snapshot.rooms.every(room=>room.scope===originProject));const boardPrefix=`/api/ext/projects/${originProject}/boards`;
  const validApi=path=>{if(typeof path!=="string"||!path.startsWith("/api/"))return false;const u=new URL(path,"https://demo.invalid");return u.origin==="https://demo.invalid"&&(["/api/version","/api/ext/projects",`/api/ext/projects/${originProject}/workspace`,`/api/ext/projects/${originProject}/skills`,"/api/ext/skills-library","/api/model-services","/api/memory-local","/api/memory-setup-check/state","/api/vibelink","/api/window-close","/api/file","/api/resolve",boardPrefix].includes(u.pathname)||u.pathname.startsWith(boardPrefix+"/")||snapshot.rooms.some(room=>u.pathname===`/api/rooms/${room.id}`||u.pathname.startsWith(`/api/rooms/${room.id}/`)));};
  for(const [path,item] of Object.entries(index.api)){assert.ok(validApi(path),`Unexpected demo API read: ${path}`);await accept(item,"responses");}
  for(const [path,item] of Object.entries(index.assets)){assert.match(path,/^\/[a-zA-Z0-9_.\/-]+$/);assert.ok(!path.startsWith("/api/")&&!path.includes(".."));await accept(item,"runtime");}
  for(const [path,item] of Object.entries(index.uniqueApi)){assert.ok(validApi(path)&&!["/api/file","/api/resolve"].includes(path));await accept(item,"responses");}
  for(const item of Object.values(index.recordPages))await accept(item,"responses");
  assert.equal(index.timelinePath,boardPrefix+"/task-timeline-opening");await accept(index.timeline,"responses");
  assert.ok(index.assets["/product.js"]&&index.assets["/app.js"]);
  const page=await read("window.html");assert.ok(page.includes("connect-src 'self'")&&page.includes("./snapshot.js")&&page.includes("./replay.js")&&page.includes("Read only · no agents connected"));
  for(const [,href] of page.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(\/[^"?#]+)(?:[?#][^"]*)?"[^>]*>/g))assert.ok(index.assets[href],"Native demo shell dependency not exported: "+href);
  for(const name of ["index.html","launch.js","route.js","sw.js","replay.js","demo-guard.css","snapshot.js","replay-index.json","window.html","public-demo-proof.json"])scan(name,await read(name));
  const found=demoFiles.map(file=>relative(demoRoot,file).replaceAll('\\','/')).sort();assert.deepEqual(found,[...expected].sort(),"Only indexed native demo artifacts may publish (no profile, raw capture, server or source tree)");
  const proof=JSON.parse(await read("public-demo-proof.json"));assert.ok(proof.compiledClient===true&&proof.rawCapture===false&&proof.sourceMaps===false&&proof.serverCode===false);
  console.log(`Checked ${found.length} indexed, read-only native demo files.`);
}
await checkNativeDemo();
const demoSet=new Set(demoFiles);
let links = 0;
for (const path of files.filter(file => /\.(html|css|js|xml|txt)$/.test(file))) {
  if (demoSet.has(path)) continue; // the independent, stricter native artifact gate above checks these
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
for (const required of ["index.html", "privacy/index.html", "community/index.html", "features/index.html", "whats-new/index.html", "CNAME", "robots.txt", "sitemap.xml", "assets/boards-example.webp", "assets/boards-example-dark.webp", "assets/fonts/OFL.txt"]) await stat(join(root, required));
console.log(`Checked ${files.length} files and ${links} local links; site-only artifact present.`);

import { readdirSync, readFileSync } from "fs";
const files = readdirSync("src/weapons/arsenal").filter(f=>f.endsWith(".js"));
const fxkit = readFileSync("src/weapons/fxkit.js","utf8");
const exps = new Set();
for (const line of fxkit.split("\n")) {
  let mm = line.match(/export function (\w+)/); if(mm) exps.add(mm[1]);
  mm = line.match(/export const (\w+)/); if(mm) exps.add(mm[1]);
}
const expBlock = fxkit.match(/export \{[^}]*\}/g) || [];
for (const b of expBlock) { for (const name of b.replace(/export \{|\}/g,"").split(",")) { const n=name.trim(); if(n) exps.add(n.split(" as ").pop().trim()); } }
console.log("fxkit exports count", exps.size);
for (const f of files) {
  const src = readFileSync("src/weapons/arsenal/"+f,"utf8");
  const imp = src.match(/import \{([^}]*)\} from '\.\.\/fxkit\.js'/);
  if (!imp) { console.log(f, "NO IMPORT"); continue; }
  const names = imp[1].split(",").map(s=>s.trim()).filter(Boolean);
  const missing = names.filter(n=>!exps.has(n));
  if (missing.length) console.log(f, "MISSING:", missing.join(", "));
}

import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "metadata");
let changed = 0;

function rewrite(value) {
  if (typeof value === "string") {
    if (/^https?:\\/\\//i.test(value)) return value;
    return value.replace(/\\bNEXXORA\\b/g, "Nixoora").replace(/\\bNEXORA\\b/g, "Nixoora");
  }
  if (Array.isArray(value)) return value.map(rewrite);
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = rewrite(value[key]);
  }
  return value;
}

function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) visit(file);
    else if (entry.isFile() && entry.name.endsWith(".json")) {
      const original = fs.readFileSync(file, "utf8");
      const parsed = JSON.parse(original);
      const updated = JSON.stringify(rewrite(parsed), null, 2) + "\\n";
      if (updated !== original) {
        fs.writeFileSync(file, updated);
        changed++;
      }
    }
  }
}

visit(root);
console.log(`Updated Nixoora branding in ${changed} metadata JSON files.`);

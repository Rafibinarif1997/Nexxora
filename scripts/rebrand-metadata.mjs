import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "metadata");
let changed = 0;

function rewriteStrings(value) {
  if (typeof value === "string") {
    if (value.startsWith("https://") || value.startsWith("http://")) return value;
    return value.replace(/NEXXORA/gi, "Nixoora").replace(/NEXORA/gi, "Nixoora");
  }
  if (Array.isArray(value)) return value.map(rewriteStrings);
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = rewriteStrings(value[key]);
  }
  return value;
}

function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      visit(file);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;

    const original = fs.readFileSync(file, "utf8");
    const metadata = rewriteStrings(JSON.parse(original));
    const match = entry.name.match(/^(\\d{3})\\.json$/);
    if (match && typeof metadata === "object" && metadata !== null && "name" in metadata) {
      metadata.name = `Nixoora #${match[1]}`;
    }

    const updated = JSON.stringify(metadata, null, 2) + "\n";
    if (updated !== original) {
      fs.writeFileSync(file, updated);
      changed++;
    }
  }
}

visit(root);
console.log(`Updated ${changed} metadata files with Nixoora names and descriptions.`);

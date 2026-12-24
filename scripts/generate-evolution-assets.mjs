import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const metadataDir = path.join(root, "metadata");
const artworkDir = path.join(root, "assets", "nfts");
const levelNames = { 2: "Awakened", 3: "Ascended", 4: "Elite", 5: "Legendary" };
const palettes = {
  2: { primary: "#56e0d0", secondary: "#b8fff4", opacity: "0.34" },
  3: { primary: "#8b78ff", secondary: "#d7ceff", opacity: "0.42" },
  4: { primary: "#ff8b45", secondary: "#ffe0a8", opacity: "0.5" },
  5: { primary: "#ffe16a", secondary: "#ffffff", opacity: "0.62" }
};

function evolvedSvg(source, level, id) {
  const p = palettes[level];
  const overlay = `
<g pointer-events="none" opacity="${p.opacity}" fill="none" stroke="${p.primary}" stroke-width="3">
  <circle cx="256" cy="256" r="${190 - level * 5}" stroke-dasharray="${level * 2 + 4} 10"/>
  <circle cx="256" cy="256" r="${211 - level * 3}" stroke="${p.secondary}" stroke-opacity=".65" stroke-width="1.5"/>
  <path d="M256 18 L276 58 L256 76 L236 58 Z M256 494 L276 454 L256 436 L236 454 Z"/>
  <path d="M18 256 L58 236 L76 256 L58 276 Z M494 256 L454 236 L436 256 L454 276 Z"/>
</g>
<g pointer-events="none" fill="${p.secondary}" opacity="${0.16 + level * 0.035}">
  <circle cx="256" cy="36" r="${3 + level}"/>
  <circle cx="476" cy="256" r="${3 + level}"/>
  <circle cx="256" cy="476" r="${3 + level}"/>
  <circle cx="36" cy="256" r="${3 + level}"/>
</g>
<g pointer-events="none" fill="none" stroke="${p.primary}" stroke-width="${1 + level * .5}" opacity=".8">
  <path d="M82 92 L112 112 M430 92 L400 112 M82 420 L112 400 M430 420 L400 400"/>
</g>`;
  const defs = `<defs><filter id="evolution-glow-${id}-${level}"><feGaussianBlur stdDeviation="${level * 1.15}" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  return source.replace("<defs>", `${defs}<defs>`).replace("</svg>", `${overlay}</svg>`);
}

for (let id = 1; id <= 333; id++) {
  const serial = String(id).padStart(3, "0");
  const sourceMetadataPath = path.join(metadataDir, `${serial}.json`);
  const sourceArtworkPath = path.join(artworkDir, `${serial}.svg`);
  if (!fs.existsSync(sourceMetadataPath) || !fs.existsSync(sourceArtworkPath)) {
    throw new Error(`Missing source asset for token ${serial}`);
  }
  const baseMetadata = JSON.parse(fs.readFileSync(sourceMetadataPath, "utf8"));
  const sourceSvg = fs.readFileSync(sourceArtworkPath, "utf8");

  for (let level = 2; level <= 5; level++) {
    const folder = `level-${level}`;
    const metadataOutputDir = path.join(metadataDir, "evolution", folder);
    const artworkOutputDir = path.join(root, "assets", "evolution", folder);
    fs.mkdirSync(metadataOutputDir, { recursive: true });
    fs.mkdirSync(artworkOutputDir, { recursive: true });

    const metadata = {
      ...baseMetadata,
      name: `${baseMetadata.name} · ${levelNames[level]}`,
      description: `${baseMetadata.description} This Genesis NFT has evolved to Level ${level} — ${levelNames[level]}.`,
      image: `https://rafibinarif1997.github.io/Nexxora/assets/evolution/${folder}/${serial}.svg`,
      attributes: [
        ...baseMetadata.attributes.filter((trait) => trait.trait_type !== "Evolution Level" && trait.trait_type !== "Evolution"),
        { trait_type: "Evolution Level", value: level },
        { trait_type: "Evolution", value: levelNames[level] }
      ]
    };

    fs.writeFileSync(path.join(metadataOutputDir, `${serial}.json`), JSON.stringify(metadata, null, 2) + "\n");
    fs.writeFileSync(path.join(artworkOutputDir, `${serial}.svg`), evolvedSvg(sourceSvg, level, serial));
  }
}
console.log("Generated 1,332 evolution metadata files and 1,332 evolved SVG artworks.");

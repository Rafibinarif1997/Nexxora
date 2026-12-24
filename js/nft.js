const SUPPLY = 333;
const PAGE_SIZE = 12;
const grid = document.querySelector("#nft-grid");
const status = document.querySelector("#collection-status");
const empty = document.querySelector("#collection-empty");
const searchInput = document.querySelector("#nft-search");
const factionFilter = document.querySelector("#faction-filter");
const sortFilter = document.querySelector("#sort-filter");
const pagination = document.querySelector("#collection-pagination");
const dialog = document.querySelector("#nft-dialog");
let items = [];
let page = 1;

const byId = (id) => document.getElementById(id);
const safeText = (value, fallback = "") => typeof value === "string" ? value : fallback;
const tokenId = (item) => Number(item?.tokenId ?? item?.edition ?? item?.id);
const factionOf = (item) => safeText(item?.faction || item?.attributes?.find?.((a) => a.trait_type?.toLowerCase() === "faction")?.value).toUpperCase();

function validItem(item) {
  const id = tokenId(item);
  return Number.isInteger(id) && id >= 1 && id <= SUPPLY && typeof item?.name === "string" && item.name.trim();
}

function makeCard(item) {
  const card = document.createElement("article");
  card.className = "nft-card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `View ${item.name}`);

  const art = document.createElement("div");
  art.className = "nft-card-art";
  if (item.image) {
    const image = document.createElement("img");
    image.loading = "lazy";
    image.alt = item.name;
    image.src = item.image;
    image.onerror = () => { image.remove(); art.textContent = "N"; art.classList.add("nft-placeholder"); };
    art.append(image);
  } else {
    const placeholder = document.createElement("span");
    placeholder.className = "nft-placeholder";
    placeholder.textContent = "N";
    art.append(placeholder);
  }

  const meta = document.createElement("div");
  meta.className = "nft-card-meta";
  const label = document.createElement("small");
  label.textContent = `NEXORA / #${String(tokenId(item)).padStart(3, "0")}`;
  const title = document.createElement("h3");
  title.textContent = item.name;
  const detail = document.createElement("p");
  detail.textContent = factionOf(item) || "GENESIS";
  meta.append(label, title, detail);
  card.append(art, meta);
  card.addEventListener("click", () => openDetails(item));
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openDetails(item); }
  });
  return card;
}

function openDetails(item) {
  const id = tokenId(item);
  byId("dialog-name").textContent = item.name;
  byId("dialog-faction").textContent = `GENESIS #${String(id).padStart(3, "0")} / ${factionOf(item) || "UNASSIGNED"}`;
  byId("dialog-description").textContent = safeText(item.description, "An identity from the NEXORA Genesis universe.");
  const image = byId("dialog-image");
  image.hidden = !item.image;
  image.src = item.image || "";
  image.alt = item.name;
  byId("dialog-placeholder").hidden = Boolean(item.image);
  const traits = byId("dialog-traits");
  traits.replaceChildren();
  (Array.isArray(item.attributes) ? item.attributes : []).forEach((trait) => {
    if (!trait || trait.value == null) return;
    const chip = document.createElement("div");
    chip.className = "trait-chip";
    const type = document.createElement("span");
    type.textContent = safeText(trait.trait_type, "TRAIT");
    const value = document.createElement("b");
    value.textContent = String(trait.value);
    chip.append(type, value);
    traits.append(chip);
  });
  const external = byId("dialog-external");
  if (item.metadataUri) { external.href = item.metadataUri; external.hidden = false; }
  else external.hidden = true;
  if (typeof dialog.showModal === "function") dialog.showModal();
}

function render() {
  const query = searchInput.value.trim().toLowerCase();
  const faction = factionFilter.value;
  let filtered = items.filter((item) => {
    const matchesQuery = !query || item.name.toLowerCase().includes(query) || String(tokenId(item)).includes(query);
    const matchesFaction = faction === "all" || factionOf(item) === faction;
    return matchesQuery && matchesFaction;
  });
  if (sortFilter.value === "id-desc") filtered.sort((a,b) => tokenId(b)-tokenId(a));
  else if (sortFilter.value === "name-asc") filtered.sort((a,b) => a.name.localeCompare(b.name));
  else filtered.sort((a,b) => tokenId(a)-tokenId(b));

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const start = (page - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  grid.replaceChildren(...visible.map(makeCard));
  byId("shown-count").textContent = String(filtered.length);
  byId("page-label").textContent = `PAGE ${page} / ${pages}`;
  pagination.hidden = filtered.length <= PAGE_SIZE;
  empty.hidden = filtered.length !== 0;
  if (items.length === 0) {
    empty.querySelector("h2").textContent = "THE ARCHIVE IS PREPARING";
    empty.querySelector("p").textContent = "Official artwork and verified metadata have not been published yet. Check back as Genesis identities are revealed.";
  } else if (filtered.length === 0) {
    empty.querySelector("h2").textContent = "NO MATCHES FOUND";
    empty.querySelector("p").textContent = "Try another name, token ID or faction filter.";
  }
  status.textContent = items.length ? `Showing ${visible.length ? start + 1 : 0}–${start + visible.length} of ${filtered.length} published entries.` : "Collection manifest loaded. No official NFT metadata has been published yet.";
}

async function loadCollection() {
  try {
    const response = await fetch("../metadata/index.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Manifest request failed (${response.status})`);
    const manifest = await response.json();
    const entries = Array.isArray(manifest.items) ? manifest.items : [];
    const seen = new Set();
    items = entries.filter(validItem).filter((item) => {
      const id = tokenId(item);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }).map((item) => ({ ...item, tokenId: tokenId(item) }));
    byId("total-count").textContent = String(Number(manifest.supply) || SUPPLY);
    byId("loaded-count").textContent = String(items.length);
    render();
  } catch (error) {
    status.textContent = "Could not load collection metadata. Please refresh or try again later.";
    empty.hidden = false;
    empty.querySelector("h2").textContent = "ARCHIVE UNAVAILABLE";
    empty.querySelector("p").textContent = "The collection manifest could not be reached. Please try again later.";
    byId("loaded-count").textContent = "—";
    console.error("NEXORA collection:", error);
  }
}

[searchInput, factionFilter, sortFilter].forEach((control) => control.addEventListener("input", () => { page = 1; render(); }));
byId("prev-page").addEventListener("click", () => { page = Math.max(1, page - 1); render(); });
byId("next-page").addEventListener("click", () => { page += 1; render(); });
byId("dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
byId("year").textContent = String(new Date().getFullYear());
loadCollection();

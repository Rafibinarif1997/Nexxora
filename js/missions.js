// Mission completion is intentionally disabled until server-side validation is deployed.
// Never award XP or trust client-submitted completion claims.
export const MISSION_STATUS = "coming-soon";
export const MISSION_PATHS = Object.freeze([
  { id: "first-contact", category: "COMMUNITY / SOCIAL", title: "FIRST CONTACT" },
  { id: "lore-seeker", category: "EXPLORATION / LORE", title: "LORE SEEKER" },
  { id: "genesis-awakening", category: "GENESIS / HOLDER", title: "GENESIS AWAKENING" }
]);

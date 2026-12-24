# NEXORA Genesis metadata

The collection page reads `metadata/index.json`. The manifest is intentionally empty until official NFT artwork and approved traits are ready; do not add invented or placeholder NFTs as if they were minted.

## Publish an NFT entry

Add an object to the manifest's `items` array:

```json
{
  "tokenId": 1,
  "name": "NEXORA Genesis #001",
  "description": "Official description for this Genesis identity.",
  "image": "../assets/nfts/1.png",
  "faction": "SOLARIS",
  "metadataUri": "",
  "attributes": [
    { "trait_type": "Faction", "value": "SOLARIS" },
    { "trait_type": "Background", "value": "Official trait value" }
  ]
}
```

- Use unique integer token IDs from 1 to 333.
- Supported faction values: `SOLARIS`, `UMBRA`, `VORTEX`.
- `image` may be a relative path or a public HTTPS/IPFS gateway URL.
- `metadataUri` is optional and should point to the canonical metadata JSON when available.
- Keep trait names and values identical to the approved collection trait sheet.
- Add only artwork and metadata that are authorized for publication.

The gallery validates token IDs, ignores duplicate IDs and supports search, faction filtering, sorting, pagination and a detail view. Its displayed entries are metadata records, not proof of minting or ownership.

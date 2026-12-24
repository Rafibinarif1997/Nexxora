# NEXXORA Supabase Mission Backend

Project: `sncucqxtjkyzwndjkujj`

## Deployed components

- `nexxora_missions`: 50 active mission definitions (20 Community, 15 Exploration, 15 Genesis).
- `nexxora_mission_submissions`: wallet-bound pending / verified / rejected claims.
- `nexxora_wallet_challenges`: short-lived, single-use EIP-191 wallet-signature challenges.
- `nexxora_evolution_events`: on-chain evolution audit records.
- Edge Function: `nexxora-missions`.

## Security model

- Browser uses only the Supabase publishable key.
- The Edge Function uses the server-side Supabase service-role key from its runtime environment; it is never shipped to the browser.
- Each submission is authorized by a short-lived signed wallet message and checked against `ownerOf(tokenId)` on Robinhood Chain.
- Claims are pending until the contract owner signs a review challenge.
- The owner is checked against the deployed contract's `owner()` result.
- Evolution levels are sequential and require 5 / 15 / 30 / 50 unique verified missions.
- The function re-checks NFT ownership before approving a claim and before evolution.

## Required one-time secret

To enable automatic on-chain evolution, add this secret in Supabase Dashboard → Edge Functions → Secrets:

- `NEXXORA_SIGNER_PRIVATE_KEY`: the private key of the deployed contract owner wallet (same wallet that deployed the contract).

Do not put this value in GitHub source, browser code, or chat. Use the same owner wallet that deployed contract `0x4a32897c744BfB676F691eBA747df50817Cfb739`. The owner wallet also needs enough Robinhood Chain ETH for gas. Without this secret, mission submissions and owner review still work, but the function will not send `setTokenLevel`; the owner can configure the secret and use the Sync Evolution control later.

## Verification notes

The migration history and database table counts were checked after deployment. Social/community evidence is currently manual-review; no X or Discord API automation is claimed.
# NEXORA

333 Genesis Collectibles · Robinhood Chain

Initial public website scaffold for the NEXORA premium collectible ecosystem.

## Deploy to GitHub Pages
1. Repository Settings → Pages.
2. Set Source to GitHub Actions.
3. Push to main; the included workflow deploys the static site.

## Status
- Responsive public landing page and navigation: implemented.
- Collection, factions, lore, roadmap, FAQ and hub routes: starter pages.
- Wallet connection, minting, Supabase authentication, gameplay and admin: not yet enabled.
- No contract address, RPC endpoint, token, artwork or rewards are assumed.

Never commit private keys, seed phrases, Supabase service-role keys or admin secrets. Verify wallet signatures server-side, enable strict Supabase RLS, and validate XP/rewards on trusted server functions. Confirm Robinhood Chain network details from official documentation before enabling transactions.

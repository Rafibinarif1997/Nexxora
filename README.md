# Nixoora

333 Genesis Collectibles · Robinhood Chain

## Deploy with GitHub Pages (Deploy from a branch)

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**.
4. Click **Save**. GitHub Pages will publish the root `index.html` and its folders directly from the main branch.

## Project status

- Responsive public landing page and navigation: starter implementation.
- Collection, factions, lore, roadmap, FAQ and Holder Hub routes: starter pages.
- Wallet connection, minting, Supabase authentication, gameplay and admin: not yet enabled.
- No contract address, RPC endpoint, token, artwork or rewards are assumed.

Never commit private keys, seed phrases, Supabase service-role keys or admin secrets. Verify wallet signatures server-side, enable strict Supabase RLS, and validate XP/rewards on trusted server functions. Confirm Robinhood Chain network details from official documentation before enabling transactions.

# NEXXORA Genesis — Robinhood Chain

## Collection
- ERC-721 name: **NEXXORA Genesis**
- Symbol: **NEXXORA**
- Maximum supply: **333**
- Factions: token IDs 1–111 SOLARIS, 112–222 UMBRA, 223–333 VORTEX
- Metadata base URI: `https://rafibinarif1997.github.io/Nexxora/metadata/`
- Metadata files: `001.json` through `333.json`
- Evolution: five levels; evolved metadata and artwork are generated under `metadata/evolution/` and `assets/evolution/`

## Mint design

GTD mint costs **0.0005 ETH per NFT**. Public mint costs **0.001 ETH per NFT**. Team reserve mint is free. All paid phases also require network gas.

### 1. GTD mint
- Owner sets the GTD Merkle root and opens/closes the phase with `setGTDSettings(root, walletLimit, open)`.
- Each allowlisted wallet calls `gtdMint(quantity, walletAllowance, proof)`.
- Price: **0.0005 ETH per NFT**. For example, 2 NFTs require exactly 0.001 ETH (plus gas).
- The allowlisted wallet attaches the exact payment when calling `gtdMint`.
- NFTs are minted directly to the caller's wallet.
- Merkle leaf: `keccak256(abi.encode(walletAddress, walletAllowance))`.
- The proof allowance and optional wallet limit are enforced on-chain.

### 2. Public mint
- Owner opens/closes the public phase with `setPublicMintSettings(walletLimit, open)`.
- Price: **0.001 ETH per NFT**. For example, 2 NFTs require exactly 0.002 ETH (plus gas).
- Any wallet can call `publicMint(quantity)` while the phase is open and attach the exact payment.
- NFTs are minted directly to the caller's wallet.
- Wallet limit 0 means unlimited.
- Public mint proceeds remain in the contract until the owner calls `withdrawProceeds()`; proceeds are sent to the contract owner.

### 3. Team reserve
- Before the first mint, the deployment script configures the team wallet as `0xe5caE2EAeDd01F392C141d381a36Ed1DbCfE1D8b` and reserves exactly **20 NFTs**.
- Owner calls `teamReserveMint(quantity)`; each transaction is limited to 20 NFTs.
- Reserved NFTs are minted directly to the configured team reserve wallet.
- GTD and public mint cannot consume the remaining reserved allocation.

All three phases share the hard cap of 333. The team reserve quantity is configurable before minting begins; GTD and public share the remaining supply.

## NFT evolution

- Level 1 — Genesis: the original mint state.
- Level 2 — Awakened: after 5 verified missions.
- Level 3 — Ascended: after 15 verified missions.
- Level 4 — Elite: after 30 verified missions.
- Level 5 — Legendary: after 50 verified missions.
- The contract stores each token's level and switches `tokenURI` to the matching level-specific metadata path. Levels are sequential and cannot be reduced.
- The owner-only `setTokenLevel(tokenId, newLevel)` function is intended to be called only by a trusted mission-verification backend after checking that the connected wallet owns the NFT and the required missions are complete. Never expose an owner key in the website.
- The generator script creates 1,332 evolved SVG artworks and 1,332 metadata JSON files. The GitHub Actions workflow commits those static assets so GitHub Pages can serve them.
- Mission verification is not live until a dedicated NEXXORA Supabase project, secure verification logic, and owner transaction signer are configured. The existing Supabase projects do not include a NEXXORA project.

## Owner controls
- Configure GTD Merkle root, wallet limit, and phase state.
- Configure public wallet limit and phase state.
- Configure the team reserve wallet and allocation before any mint.
- Update metadata base URI until permanently frozen.
- GTD mint payment is 0.0005 ETH per NFT and public mint payment is 0.001 ETH per NFT; owner can withdraw accumulated proceeds. No royalty, transfer tax, or transfer lock.

## Robinhood Chain mainnet
- Chain ID: `4663`
- RPC: `https://rpc.mainnet.chain.robinhood.com`
- Gas token: ETH
- Explorer: `https://robinhoodchain.blockscout.com`

## Compile and deploy
The repository includes a GitHub Actions workflow that compiles the contract and runs automated tests whenever contract files change. No private key is needed to compile or test. The CI runner uses Node.js 22 for the current Hardhat toolchain.

A separate `Deploy NEXXORA to Robinhood Mainnet` workflow is manual-only. Before running it, add the deployer wallet's private key as the repository Actions secret named `DEPLOYER_PRIVATE_KEY` (Settings → Secrets and variables → Actions → New repository secret). The workflow checks that the signer matches the configured deployer address and that the RPC reports chain ID `4663`; it then deploys and configures the 20-NFT reserve. Never paste the private key into chat or commit it.

For deployment, use the separate deployment instructions and a dedicated deployer wallet. Never commit a private key, paste it into chat, or place it in frontend code. Mainnet deployment and minting require explicit transaction authorization and gas.

## Before opening mint
1. Decide the team reserve wallet and reserve quantity.
2. Generate and independently verify the GTD Merkle root and proofs.
3. Set the GTD and public wallet limits.
4. Review the successful automated test run and verify the deployed source and metadata.
5. Keep GTD and public mint closed until the allowlist root and phase settings have been reviewed.

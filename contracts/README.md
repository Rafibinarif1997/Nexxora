# NEXXORA Genesis — Robinhood Chain

## Collection

- ERC-721: **NEXXORA Genesis** (NEXXORA)
- Maximum supply: **333**
- Factions: 1–111 SOLARIS, 112–222 UMBRA, 223–333 VORTEX
- Metadata base: `https://rafibinarif1997.github.io/Nexxora/metadata/`
- Token metadata filenames: `001.json` through `333.json`

## Mint phases

### Free GTD
- Owner publishes a Merkle root and opens the GTD phase with `setGTDSettings(root, true)`.
- Each allowlisted wallet claims free NFTs with `gtdMint(quantity, walletAllowance, proof)`.
- Merkle leaf: `keccak256(abi.encode(walletAddress, walletAllowance))`.
- The on-chain allowance prevents a wallet from claiming more than its approved allocation.
- Close the phase with `setGTDSettings(root, false)`.

### Paid public mint
- Owner sets price in wei, wallet limit, and phase state using `setPublicMintSettings(priceWei, walletLimit, true)`.
- Public mint is disabled by default and cannot be opened with a zero price.
- Wallet limit `0` means unlimited.
- Users call `publicMint(quantity)` and pay exactly `priceWei * quantity` in native ETH.
- Owner withdraws collected proceeds with `withdraw(recipient)`.

### Owner reserve mint
- `mintBatch(to, quantity)` is owner-only and limited to 20 per transaction.
- GTD, public and reserve mints share the same hard cap of 333.

## Robinhood Chain mainnet

- Chain ID: `4663`
- RPC: `https://rpc.mainnet.chain.robinhood.com`
- Gas token: ETH
- Explorer: `https://robinhoodchain.blockscout.com`

Public RPC endpoints may be rate-limited. A dedicated RPC provider is recommended for production.

## Build and deploy

Requirements: Node.js 18+.

```bash
cd contracts
npm install
cp .env.example .env
```

Set `DEPLOYER_PRIVATE_KEY` in the local `.env` file only. Never commit it, paste it into chat, or put it in frontend code. The deployer must sign the deployment transaction with their own wallet and pay gas.

```bash
npm run compile
npm run deploy:robinhood
```

The deployment script prints the contract address after the transaction is mined. Verify the source on Robinhood Blockscout before configuring the website.

## Before opening mint

1. Generate and independently verify the GTD Merkle root and proofs.
2. Decide the GTD allocations and public mint price.
3. Test GTD claim limits, public payments, wallet limits, total supply, metadata, transfers and withdrawals on testnet.
4. Review the final contract and deployment transaction.
5. Deploy to mainnet only after testing.

The contract has no royalty, transfer tax, or transfer lock. The base URI can be permanently frozen by the owner; do this only after metadata is final.

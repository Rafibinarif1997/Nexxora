# NEXXORA Genesis — Robinhood Chain

## Contract configuration

- Standard: ERC-721 (OpenZeppelin Contracts 5.x)
- Collection: NEXXORA Genesis (NEXXORA)
- Maximum supply: 333
- Factions: token IDs 1–111 SOLARIS, 112–222 UMBRA, 223–333 VORTEX
- Initial mint model: owner-only batches of up to 20; no mint fee
- Transfers: standard ERC-721 transfers; no transfer tax or lock
- Metadata: `https://rafibinarif1997.github.io/Nexxora/metadata/` with zero-padded JSON filenames (for example, token 1 is `001.json`)

The contract does not invent or embed a contract address. The address exists only after a signed deployment transaction is mined.

## Robinhood Chain network

| Setting | Mainnet | Testnet |
| --- | --- | --- |
| Chain ID | 4663 | 46630 |
| RPC | https://rpc.mainnet.chain.robinhood.com | https://rpc.testnet.chain.robinhood.com |
| Gas token | ETH | ETH |
| Explorer | https://robinhoodchain.blockscout.com | https://explorer.testnet.chain.robinhood.com |

Public RPC endpoints are rate-limited. Use a reputable RPC provider for production deployment.

## Dependencies

Use Solidity 0.8.24 or compatible and OpenZeppelin Contracts 5.x.

## Deployment checklist

1. Review the contract and metadata files.
2. Deploy to Robinhood Chain Testnet first.
3. Verify the contract source on the matching Blockscout explorer.
4. Test minting, tokenURI, factionOf, transfers, and balanceOf-based holder checks.
5. Only after approval, deploy the same reviewed source to mainnet and verify it.
6. Save the deployed address in the website configuration and verify ownership from the deployed contract.

Never put a wallet private key, seed phrase, or deployer secret in this repository or website code. The deployer must sign the deployment transaction in their own wallet and pay network gas in ETH.

## Important mint note

This initial contract is owner-mint only because no public mint price, allowlist, or public mint rules have been specified. It does not charge users. Do not advertise public minting until a separately reviewed public-mint flow is agreed and implemented.

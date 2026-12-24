const hre = require("hardhat");

const CONTRACT_ADDRESS = "0x4a32897c744BfB676F691eBA747df50817Cfb739";
const EXPECTED_OWNER = "0xe5caE2EAeDd01F392C141d381a36Ed1DbCfE1D8b";
const EXPECTED_RESERVE_WALLET = "0xe5caE2EAeDd01F392C141d381a36Ed1DbCfE1D8b";
const EXPECTED_ALLOCATION = 20;

async function main() {
  const network = await hre.ethers.provider.getNetwork();
  if (network.chainId !== 4663n) {
    throw new Error(`Wrong network: expected chain 4663, got ${network.chainId}`);
  }

  const [signer] = await hre.ethers.getSigners();
  if (!signer) throw new Error("DEPLOYER_PRIVATE_KEY is missing.");
  const signerAddress = await signer.getAddress();
  if (signerAddress.toLowerCase() !== EXPECTED_OWNER.toLowerCase()) {
    throw new Error(`Signer mismatch: ${signerAddress}`);
  }

  const code = await hre.ethers.provider.getCode(CONTRACT_ADDRESS);
  if (code === "0x") throw new Error("No contract code at configured NEXXORA address.");

  const abi = [
    "function owner() view returns (address)",
    "function teamReserveWallet() view returns (address)",
    "function teamReserveAllocation() view returns (uint256)",
    "function teamReserveMinted() view returns (uint256)",
    "function totalSupply() view returns (uint256)",
    "function teamReserveMint(uint256 quantity)"
  ];
  const contract = new hre.ethers.Contract(CONTRACT_ADDRESS, abi, signer);

  const [owner, reserveWallet, allocation, minted, supply] = await Promise.all([
    contract.owner(),
    contract.teamReserveWallet(),
    contract.teamReserveAllocation(),
    contract.teamReserveMinted(),
    contract.totalSupply()
  ]);

  console.log("Chain ID:", network.chainId.toString());
  console.log("Contract:", CONTRACT_ADDRESS);
  console.log("Owner:", owner);
  console.log("Reserve wallet:", reserveWallet);
  console.log("Reserve allocation:", allocation.toString());
  console.log("Reserve already minted:", minted.toString());
  console.log("Current total supply:", supply.toString());

  if (owner.toLowerCase() !== EXPECTED_OWNER.toLowerCase()) {
    throw new Error("On-chain contract owner does not match the authorized reserve wallet.");
  }
  if (reserveWallet.toLowerCase() !== EXPECTED_RESERVE_WALLET.toLowerCase()) {
    throw new Error("On-chain team reserve wallet does not match expected wallet.");
  }
  if (allocation !== BigInt(EXPECTED_ALLOCATION)) {
    throw new Error(`Expected reserve allocation 20, got ${allocation.toString()}`);
  }
  if (minted > allocation) throw new Error("Reserve minted count exceeds allocation.");

  const remaining = allocation - minted;
  if (remaining === 0n) {
    console.log("All 20 team reserve NFTs have already been minted. No transaction sent.");
    return;
  }
  if (remaining > 20n) throw new Error("Remaining mint quantity exceeds the safe batch size.");

  const tx = await contract.teamReserveMint(remaining);
  console.log("Mint transaction submitted:", tx.hash);
  const receipt = await tx.wait();
  if (receipt.status !== 1) throw new Error("Mint transaction reverted.");
  console.log("Mint confirmed in block:", receipt.blockNumber);
  console.log("Minted this run:", remaining.toString());
  console.log("Final reserve minted:", (await contract.teamReserveMinted()).toString());
  console.log("Final total supply:", (await contract.totalSupply()).toString());
  console.log("Explorer:", `https://robinhoodchain.blockscout.com/tx/${receipt.hash}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const hre = require("hardhat");

const EXPECTED_DEPLOYER = "0xe5caE2EAeDd01F392C141d381a36Ed1DbCfE1D8b";
const TEAM_RESERVE_WALLET = "0xe5caE2EAeDd01F392C141d381a36Ed1DbCfE1D8b";
const TEAM_RESERVE_ALLOCATION = 20;

async function main() {
  const network = await hre.ethers.provider.getNetwork();
  if (network.chainId !== 4663n) {
    throw new Error(`Wrong network. Expected Robinhood Chain Mainnet (4663), got ${network.chainId}`);
  }

  const [deployer] = await hre.ethers.getSigners();
  if (!deployer) throw new Error("DEPLOYER_PRIVATE_KEY is missing.");
  const deployerAddress = await deployer.getAddress();
  if (deployerAddress.toLowerCase() !== EXPECTED_DEPLOYER.toLowerCase()) {
    throw new Error(`Wrong deployer wallet: ${deployerAddress}`);
  }

  const balance = await hre.ethers.provider.getBalance(deployerAddress);
  console.log("Deployer:", deployerAddress);
  console.log("Deployer balance (wei):", balance.toString());
  console.log("Team reserve:", TEAM_RESERVE_WALLET);
  console.log("Team reserve allocation:", TEAM_RESERVE_ALLOCATION);

  const baseURI = "https://rafibinarif1997.github.io/Nexxora/metadata/";
  const Factory = await hre.ethers.getContractFactory("NexxoraGenesis");
  const contract = await Factory.deploy(baseURI);
  const deploymentTx = contract.deploymentTransaction();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const receipt = await deploymentTx.wait();
  console.log("NEXXORA Genesis deployed to:", address);
  console.log("Deployment transaction:", receipt.hash);

  const reserveTx = await contract.setTeamReserveSettings(
    TEAM_RESERVE_WALLET,
    TEAM_RESERVE_ALLOCATION
  );
  const reserveReceipt = await reserveTx.wait();
  console.log("Team reserve configured. Transaction:", reserveReceipt.hash);
  console.log("Configured reserve wallet:", await contract.teamReserveWallet());
  console.log("Configured reserve allocation:", (await contract.teamReserveAllocation()).toString());
  console.log("Network chain ID:", network.chainId.toString());
  console.log("Base URI:", baseURI);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const hre = require("hardhat");

async function main() {
  const baseURI = "https://rafibinarif1997.github.io/Nexxora/metadata/";
  const Factory = await hre.ethers.getContractFactory("NexxoraGenesis");
  const contract = await Factory.deploy(baseURI);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("NEXXORA Genesis deployed to:", address);
  console.log("Network:", (await hre.ethers.provider.getNetwork()).chainId.toString());
  console.log("Base URI:", baseURI);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

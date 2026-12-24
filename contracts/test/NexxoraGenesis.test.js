const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NexxoraGenesis", function () {
  let contract, owner, alice, bob;
  const BASE = "https://rafibinarif1997.github.io/Nexxora/metadata/";

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("NexxoraGenesis");
    contract = await Factory.deploy(BASE);
    await contract.waitForDeployment();
    await contract.setTeamReserveSettings(owner.address, 20);
  });

  it("sets collection identity, metadata URI and faction ranges", async function () {
    expect(await contract.name()).to.equal("NEXXORA Genesis");
    expect(await contract.symbol()).to.equal("NEXXORA");
    await contract.setPublicMintSettings(0, true);
    await contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") });
    expect(await contract.tokenURI(1)).to.equal(BASE + "001.json");
    expect(await contract.factionOf(1)).to.equal("SOLARIS");
    expect(await contract.factionOf(112)).to.equal("UMBRA");
    expect(await contract.factionOf(223)).to.equal("VORTEX");
  });


  it("starts at Genesis metadata and switches URI as the NFT evolves", async function () {
    await contract.setPublicMintSettings(0, true);
    await contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") });
    expect(await contract.tokenLevel(1)).to.equal(0);
    expect(await contract.tokenURI(1)).to.equal(BASE + "001.json");

    await contract.setTokenLevel(1, 2);
    expect(await contract.tokenLevel(1)).to.equal(2);
    expect(await contract.tokenURI(1)).to.equal(BASE + "evolution/level-2/001.json");

    await contract.setTokenLevel(1, 3);
    expect(await contract.tokenURI(1)).to.equal(BASE + "evolution/level-3/001.json");
    await expect(contract.setTokenLevel(1, 5)).to.be.revertedWith("Evolution must be sequential");
  });

  it("restricts evolution updates to the owner and rejects invalid levels", async function () {
    await contract.setPublicMintSettings(0, true);
    await contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") });
    await expect(contract.connect(alice).setTokenLevel(1, 2))
      .to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");
    await expect(contract.setTokenLevel(1, 1)).to.be.revertedWith("Invalid evolution level");
    await expect(contract.setTokenLevel(1, 6)).to.be.revertedWith("Invalid evolution level");
    await expect(contract.setTokenLevel(2, 2)).to.be.revertedWithCustomError(contract, "ERC721NonexistentToken").withArgs(2);
  });

  it("keeps evolution level when the NFT is transferred", async function () {
    await contract.setPublicMintSettings(0, true);
    await contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") });
    await contract.setTokenLevel(1, 2);
    await contract.connect(alice).transferFrom(alice.address, bob.address, 1);
    expect(await contract.ownerOf(1)).to.equal(bob.address);
    expect(await contract.tokenLevel(1)).to.equal(2);
    expect(await contract.tokenURI(1)).to.equal(BASE + "evolution/level-2/001.json");
  });

  it("charges 0.0005 ETH per GTD NFT and mints directly to the allowlisted wallet", async function () {
    const allowance = 2;
    const leaf = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [alice.address, allowance])
    );
    await contract.setGTDSettings(leaf, 0, true);
    await expect(contract.connect(alice).gtdMint(1, allowance, [], { value: ethers.parseEther("0.0004") })).to.be.revertedWith("Incorrect mint payment");
    await expect(contract.connect(alice).gtdMint(1, allowance, [], { value: ethers.parseEther("0.0006") })).to.be.revertedWith("Incorrect mint payment");
    await contract.connect(alice).gtdMint(2, allowance, [], { value: ethers.parseEther("0.001") });
    expect(await ethers.provider.getBalance(await contract.getAddress())).to.equal(ethers.parseEther("0.001"));
    expect(await contract.ownerOf(1)).to.equal(alice.address);
    expect(await contract.ownerOf(2)).to.equal(alice.address);
    expect(await contract.gtdMinted(alice.address)).to.equal(2);
  });

  it("rejects invalid GTD proofs and closed GTD mint", async function () {
    const allowance = 1;
    const leaf = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [bob.address, allowance])
    );
    await contract.setGTDSettings(leaf, 0, true);
    await expect(contract.connect(alice).gtdMint(1, allowance, [], { value: ethers.parseEther("0.0005") })).to.be.revertedWith("Not GTD allowlisted");
    await contract.setGTDSettings(leaf, 0, false);
    await expect(contract.connect(bob).gtdMint(1, allowance, [], { value: ethers.parseEther("0.0005") })).to.be.revertedWith("GTD mint closed");
  });

  it("enforces GTD allowance and the 20-token batch cap", async function () {
    const allowance = 2;
    const leaf = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [alice.address, allowance])
    );
    await contract.setGTDSettings(leaf, 0, true);
    await expect(contract.connect(alice).gtdMint(3, allowance, [], { value: ethers.parseEther("0.0015") })).to.be.revertedWith("GTD allowance exceeded");
    await expect(contract.connect(alice).gtdMint(21, 30, [], { value: ethers.parseEther("0.0105") })).to.be.revertedWith("Invalid batch size");
  });

  it("charges 0.001 ETH per public NFT, mints to the caller, and enforces wallet limit", async function () {
    await contract.setPublicMintSettings(2, true);
    await expect(contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.0009") }))
      .to.be.revertedWith("Incorrect mint payment");
    await expect(contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.0011") }))
      .to.be.revertedWith("Incorrect mint payment");
    await contract.connect(alice).publicMint(2, { value: ethers.parseEther("0.002") });
    expect(await contract.ownerOf(1)).to.equal(alice.address);
    expect(await contract.publicMinted(alice.address)).to.equal(2);
    await expect(contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") })).to.be.revertedWith("Wallet limit exceeded");
    expect(await ethers.provider.getBalance(await contract.getAddress())).to.equal(ethers.parseEther("0.002"));
  });

  it("allows only the owner to withdraw public mint proceeds", async function () {
    await contract.setPublicMintSettings(0, true);
    await contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") });
    await expect(contract.connect(alice).withdrawProceeds()).to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");
    const before = await ethers.provider.getBalance(owner.address);
    const tx = await contract.withdrawProceeds();
    const receipt = await tx.wait();
    const gas = receipt.gasUsed * receipt.gasPrice;
    const after = await ethers.provider.getBalance(owner.address);
    expect(after - before + gas).to.equal(ethers.parseEther("0.001"));
    expect(await ethers.provider.getBalance(await contract.getAddress())).to.equal(0);
  });

  it("keeps the 20 reserved NFTs unavailable to community mint", async function () {
    await contract.setPublicMintSettings(0, true);
    for (let i = 0; i < 15; i++) {
      await contract.connect(alice).publicMint(20, { value: ethers.parseEther("0.02") });
    }
    await contract.connect(alice).publicMint(13, { value: ethers.parseEther("0.013") });
    expect(await contract.totalSupply()).to.equal(313);
    await expect(contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") })).to.be.revertedWith("Community allocation exhausted");
    await contract.teamReserveMint(20);
    expect(await contract.totalSupply()).to.equal(333);
    expect(await contract.ownerOf(333)).to.equal(owner.address);
    await expect(contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") })).to.be.revertedWith("Community allocation exhausted");
  });

  it("restricts reserve mint to owner and enforces reserve allocation", async function () {
    await expect(contract.connect(alice).teamReserveMint(1)).to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");
    await contract.teamReserveMint(20);
    await expect(contract.teamReserveMint(1)).to.be.revertedWith("Reserve allocation exceeded");
  });

  it("does not allow reserve settings to change after minting starts", async function () {
    await contract.teamReserveMint(1);
    await expect(contract.setTeamReserveSettings(bob.address, 10)).to.be.revertedWith("Minting already started");
  });

  it("allows base URI updates until frozen", async function () {
    await contract.setBaseURI("ipfs://example/");
    await contract.setPublicMintSettings(0, true);
    await contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") });
    await contract.freezeBaseURI();
    await expect(contract.setBaseURI("ipfs://changed/")).to.be.revertedWith("Base URI is frozen");
  });

  it("rejects invalid batch sizes and mints while public phase is closed", async function () {
    await expect(contract.connect(alice).publicMint(1, { value: ethers.parseEther("0.001") })).to.be.revertedWith("Public mint closed");
    await contract.setPublicMintSettings(0, true);
    await expect(contract.connect(alice).publicMint(0, { value: 0 })).to.be.revertedWith("Invalid batch size");
    await expect(contract.connect(alice).publicMint(21, { value: ethers.parseEther("0.021") })).to.be.revertedWith("Invalid batch size");
  });
});

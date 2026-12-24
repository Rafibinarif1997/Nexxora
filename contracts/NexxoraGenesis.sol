// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/**
 * @title NEXXORA Genesis
 * @notice 333-piece ERC-721 collection with free Merkle-gated GTD and paid public mint.
 */
contract NexxoraGenesis is ERC721, Ownable {
    uint256 public constant MAX_SUPPLY = 333;
    uint256 public constant MAX_BATCH_SIZE = 20;

    uint256 private _nextTokenId = 1;
    string private _baseTokenURI;
    bool public baseURIFrozen;

    bytes32 public gtdMerkleRoot;
    bool public gtdMintOpen;
    bool public publicMintOpen;
    uint256 public publicMintPrice;
    uint256 public maxPublicPerWallet;

    mapping(address => uint256) public gtdMinted;
    mapping(address => uint256) public publicMinted;

    event GTDSettingsUpdated(bytes32 indexed merkleRoot, bool mintOpen);
    event PublicMintSettingsUpdated(uint256 price, uint256 walletLimit, bool mintOpen);
    event BaseURIUpdated(string newBaseURI);
    event BaseURIFrozen();
    event Minted(address indexed minter, uint256 quantity, bool isGTD);

    constructor(string memory initialBaseURI)
        ERC721("NEXXORA Genesis", "NEXXORA")
        Ownable(msg.sender)
    {
        require(bytes(initialBaseURI).length != 0, "Base URI required");
        _baseTokenURI = initialBaseURI;
    }

    /// @notice Owner configures GTD allowlist root and opens/closes the free GTD phase.
    /// Leaf format: keccak256(abi.encode(walletAddress, walletAllowance)).
    function setGTDSettings(bytes32 merkleRoot, bool mintOpen) external onlyOwner {
        gtdMerkleRoot = merkleRoot;
        gtdMintOpen = mintOpen;
        emit GTDSettingsUpdated(merkleRoot, mintOpen);
    }

    /// @notice Free GTD mint. Each allowlisted wallet can claim up to its signed allowance.
    function gtdMint(uint256 quantity, uint256 walletAllowance, bytes32[] calldata proof) external {
        require(gtdMintOpen, "GTD mint closed");
        require(quantity > 0, "Invalid quantity");
        require(walletAllowance > 0, "No GTD allocation");

        bytes32 leaf = keccak256(abi.encode(msg.sender, walletAllowance));
        require(MerkleProof.verify(proof, gtdMerkleRoot, leaf), "Not GTD allowlisted");
        require(gtdMinted[msg.sender] + quantity <= walletAllowance, "GTD allowance exceeded");
        _checkSupply(quantity);

        gtdMinted[msg.sender] += quantity;
        _mintSequential(msg.sender, quantity);
        emit Minted(msg.sender, quantity, true);
    }

    /// @notice Owner sets paid public mint price, per-wallet limit (0 = unlimited), and phase state.
    function setPublicMintSettings(uint256 priceWei, uint256 walletLimit, bool mintOpen) external onlyOwner {
        require(!mintOpen || priceWei > 0, "Set public price first");
        publicMintPrice = priceWei;
        maxPublicPerWallet = walletLimit;
        publicMintOpen = mintOpen;
        emit PublicMintSettingsUpdated(priceWei, walletLimit, mintOpen);
    }

    /// @notice Paid public mint. Price is denominated in native ETH on Robinhood Chain.
    function publicMint(uint256 quantity) external payable {
        require(publicMintOpen, "Public mint closed");
        require(quantity > 0, "Invalid quantity");
        require(msg.value == publicMintPrice * quantity, "Incorrect payment");
        if (maxPublicPerWallet != 0) {
            require(publicMinted[msg.sender] + quantity <= maxPublicPerWallet, "Wallet limit exceeded");
        }
        _checkSupply(quantity);

        publicMinted[msg.sender] += quantity;
        _mintSequential(msg.sender, quantity);
        emit Minted(msg.sender, quantity, false);
    }

    /// @notice Owner-only reserve/team mint, limited to 20 per transaction.
    function mintBatch(address to, uint256 quantity) external onlyOwner {
        require(to != address(0), "Invalid recipient");
        require(quantity > 0 && quantity <= MAX_BATCH_SIZE, "Invalid batch size");
        _checkSupply(quantity);
        _mintSequential(to, quantity);
        emit Minted(to, quantity, false);
    }

    function withdraw(address payable recipient) external onlyOwner {
        require(recipient != address(0), "Invalid recipient");
        uint256 amount = address(this).balance;
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Withdraw failed");
    }

    function _checkSupply(uint256 quantity) internal view {
        require(_nextTokenId + quantity - 1 <= MAX_SUPPLY, "Max supply reached");
    }

    function _mintSequential(address to, uint256 quantity) internal {
        for (uint256 i = 0; i < quantity; ) {
            uint256 tokenId = _nextTokenId;
            _nextTokenId = tokenId + 1;
            _safeMint(to, tokenId);
            unchecked { ++i; }
        }
    }

    /// @notice OpenSea-compatible 001.json ... 333.json metadata paths.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        string memory id = Strings.toString(tokenId);
        if (tokenId < 10) return string.concat(_baseURI(), "00", id, ".json");
        if (tokenId < 100) return string.concat(_baseURI(), "0", id, ".json");
        return string.concat(_baseURI(), id, ".json");
    }

    function totalSupply() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    function factionOf(uint256 tokenId) external pure returns (string memory) {
        require(tokenId > 0 && tokenId <= MAX_SUPPLY, "Invalid token ID");
        if (tokenId <= 111) return "SOLARIS";
        if (tokenId <= 222) return "UMBRA";
        return "VORTEX";
    }

    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        require(!baseURIFrozen, "Base URI is frozen");
        require(bytes(newBaseURI).length != 0, "Base URI required");
        _baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }

    function freezeBaseURI() external onlyOwner {
        require(!baseURIFrozen, "Already frozen");
        baseURIFrozen = true;
        emit BaseURIFrozen();
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/// @title NEXXORA Genesis
/// @notice 333-piece ERC-721 collection with free GTD, free public, and team-reserve minting.
contract NexxoraGenesis is ERC721, Ownable {
    uint256 public constant MAX_SUPPLY = 333;
    uint256 public constant MAX_BATCH_SIZE = 20;
    uint256 public constant GTD_MINT_PRICE = 0.0005 ether;
    uint256 public constant PUBLIC_MINT_PRICE = 0.001 ether;

    uint256 private _nextTokenId = 1;
    string private _baseTokenURI;
    bool public baseURIFrozen;

    bytes32 public gtdMerkleRoot;
    bool public gtdMintOpen;
    bool public publicMintOpen;
    uint256 public maxGTDPerWallet;
    uint256 public maxPublicPerWallet;

    address public teamReserveWallet;
    uint256 public teamReserveAllocation;
    uint256 public teamReserveMinted;

    mapping(address => uint256) public gtdMinted;
    mapping(address => uint256) public publicMinted;
    mapping(uint256 => uint8) public tokenLevel;

    event GTDSettingsUpdated(bytes32 indexed merkleRoot, uint256 walletLimit, bool mintOpen);
    event PublicMintSettingsUpdated(uint256 walletLimit, bool mintOpen);
    event TeamReserveSettingsUpdated(address indexed reserveWallet, uint256 allocation);
    event BaseURIUpdated(string newBaseURI);
    event BaseURIFrozen();
    event Minted(address indexed recipient, uint256 quantity, uint8 indexed mintType);
    event TokenLevelUpdated(uint256 indexed tokenId, uint8 previousLevel, uint8 newLevel);

    constructor(string memory initialBaseURI)
        ERC721("NEXXORA Genesis", "NEXXORA")
        Ownable(msg.sender)
    {
        require(bytes(initialBaseURI).length != 0, "Base URI required");
        _baseTokenURI = initialBaseURI;
    }

    /// @notice Configure GTD Merkle allowlist and per-wallet maximum. Set limit to 0 for no extra cap beyond proof allocation.
    /// @dev Leaf: keccak256(abi.encode(walletAddress, walletAllowance)).
    function setGTDSettings(bytes32 merkleRoot, uint256 walletLimit, bool mintOpen) external onlyOwner {
        gtdMerkleRoot = merkleRoot;
        maxGTDPerWallet = walletLimit;
        gtdMintOpen = mintOpen;
        emit GTDSettingsUpdated(merkleRoot, walletLimit, mintOpen);
    }

    /// @notice GTD users mint directly to their own wallet for 0.0005 ETH per NFT.
    function gtdMint(uint256 quantity, uint256 walletAllowance, bytes32[] calldata proof) external payable {
        require(gtdMintOpen, "GTD mint closed");
        require(quantity > 0 && quantity <= MAX_BATCH_SIZE, "Invalid batch size");
        require(msg.value == GTD_MINT_PRICE * quantity, "Incorrect mint payment");
        require(walletAllowance > 0, "No GTD allocation");
        bytes32 leaf = keccak256(abi.encode(msg.sender, walletAllowance));
        require(MerkleProof.verify(proof, gtdMerkleRoot, leaf), "Not GTD allowlisted");
        require(gtdMinted[msg.sender] + quantity <= walletAllowance, "GTD allowance exceeded");
        if (maxGTDPerWallet != 0) {
            require(gtdMinted[msg.sender] + quantity <= maxGTDPerWallet, "GTD wallet limit exceeded");
        }
        _checkCommunitySupply(quantity);
        gtdMinted[msg.sender] += quantity;
        _mintSequential(msg.sender, quantity);
        emit Minted(msg.sender, quantity, 1);
    }

    /// @notice Owner opens/closes paid public mint and sets per-wallet limit. 0 means unlimited.
    function setPublicMintSettings(uint256 walletLimit, bool mintOpen) external onlyOwner {
        maxPublicPerWallet = walletLimit;
        publicMintOpen = mintOpen;
        emit PublicMintSettingsUpdated(walletLimit, mintOpen);
    }

    /// @notice Public users mint directly to their own wallet for 0.001 ETH per NFT.
    function publicMint(uint256 quantity) external payable {
        require(publicMintOpen, "Public mint closed");
        require(quantity > 0 && quantity <= MAX_BATCH_SIZE, "Invalid batch size");
        require(msg.value == PUBLIC_MINT_PRICE * quantity, "Incorrect mint payment");
        if (maxPublicPerWallet != 0) {
            require(publicMinted[msg.sender] + quantity <= maxPublicPerWallet, "Wallet limit exceeded");
        }
        _checkCommunitySupply(quantity);
        publicMinted[msg.sender] += quantity;
        _mintSequential(msg.sender, quantity);
        emit Minted(msg.sender, quantity, 2);
    }

    /// @notice Configure the dedicated team reserve wallet and reserved quantity before any mint.
    function setTeamReserveSettings(address reserveWallet, uint256 allocation) external onlyOwner {
        require(_nextTokenId == 1, "Minting already started");
        require(reserveWallet != address(0), "Invalid reserve wallet");
        require(allocation <= MAX_SUPPLY, "Allocation exceeds supply");
        teamReserveWallet = reserveWallet;
        teamReserveAllocation = allocation;
        emit TeamReserveSettingsUpdated(reserveWallet, allocation);
    }

    /// @notice Owner mints reserved NFTs directly to the configured team reserve wallet.
    function teamReserveMint(uint256 quantity) external onlyOwner {
        require(teamReserveWallet != address(0), "Reserve wallet not set");
        require(quantity > 0 && quantity <= MAX_BATCH_SIZE, "Invalid batch size");
        require(teamReserveMinted + quantity <= teamReserveAllocation, "Reserve allocation exceeded");
        _checkSupply(quantity);
        teamReserveMinted += quantity;
        _mintSequential(teamReserveWallet, quantity);
        emit Minted(teamReserveWallet, quantity, 3);
    }

    /// @notice Withdraw accumulated public mint proceeds to the contract owner.
    function withdrawProceeds() external onlyOwner {
        uint256 amount = address(this).balance;
        require(amount > 0, "No proceeds to withdraw");
        (bool success, ) = payable(owner()).call{value: amount}("");
        require(success, "Withdrawal failed");
    }

    function _checkCommunitySupply(uint256 quantity) internal view {
        uint256 reservedRemaining = teamReserveAllocation - teamReserveMinted;
        require(_nextTokenId + quantity - 1 <= MAX_SUPPLY - reservedRemaining, "Community allocation exhausted");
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

    /// @notice Owner records a verified mission progression level. Levels can only increase, from 1 to 5.
    /// @dev The trusted mission backend must verify task completion and wallet ownership before calling this function.
    function setTokenLevel(uint256 tokenId, uint8 newLevel) external onlyOwner {
        _requireOwned(tokenId);
        require(newLevel >= 2 && newLevel <= 5, "Invalid evolution level");
        uint8 previousLevel = tokenLevel[tokenId];
        uint8 currentLevel = previousLevel == 0 ? 1 : previousLevel;
        require(newLevel == currentLevel + 1, "Evolution must be sequential");
        tokenLevel[tokenId] = newLevel;
        emit TokenLevelUpdated(tokenId, currentLevel, newLevel);
    }

    /// @notice OpenSea-compatible metadata path that changes when a token evolves.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        uint8 level = tokenLevel[tokenId];
        if (level == 0) {
            string memory id = Strings.toString(tokenId);
            if (tokenId < 10) return string.concat(_baseURI(), "00", id, ".json");
            if (tokenId < 100) return string.concat(_baseURI(), "0", id, ".json");
            return string.concat(_baseURI(), id, ".json");
        }
        return string.concat(_baseURI(), "evolution/level-", Strings.toString(level), "/", _paddedTokenId(tokenId), ".json");
    }

    function _paddedTokenId(uint256 tokenId) internal pure returns (string memory) {
        string memory id = Strings.toString(tokenId);
        if (tokenId < 10) return string.concat("00", id);
        if (tokenId < 100) return string.concat("0", id);
        return id;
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

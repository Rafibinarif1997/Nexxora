// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title NEXXORA Genesis
 * @notice Capped 333-piece Genesis collection for Robinhood Chain.
 * @dev Initial release is owner-mint only. No mint fee, royalty, tax, or transfer restriction.
 */
contract NexxoraGenesis is ERC721, Ownable {
    uint256 public constant MAX_SUPPLY = 333;
    uint256 public constant MAX_BATCH_SIZE = 20;

    uint256 private _nextTokenId = 1;
    string private _baseTokenURI;
    bool public baseURIFrozen;

    event BaseURIUpdated(string newBaseURI);
    event BaseURIFrozen();

    constructor(string memory initialBaseURI)
        ERC721("NEXXORA Genesis", "NEXXORA")
        Ownable(msg.sender)
    {
        require(bytes(initialBaseURI).length != 0, "Base URI required");
        _baseTokenURI = initialBaseURI;
    }

    /// @notice Mint 1-20 sequential token IDs to a recipient. Owner only.
    function mintBatch(address to, uint256 quantity) external onlyOwner {
        require(to != address(0), "Invalid recipient");
        require(quantity > 0 && quantity <= MAX_BATCH_SIZE, "Invalid batch size");
        require(_nextTokenId + quantity - 1 <= MAX_SUPPLY, "Max supply reached");

        for (uint256 i = 0; i < quantity; ) {
            uint256 tokenId = _nextTokenId;
            _nextTokenId = tokenId + 1;
            _safeMint(to, tokenId);
            unchecked { ++i; }
        }
    }

    /// @notice OpenSea-compatible metadata URI using the repository's 001.json ... 333.json filenames.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        string memory id = Strings.toString(tokenId);
        if (tokenId < 10) return string.concat(_baseURI(), "00", id, ".json");
        if (tokenId < 100) return string.concat(_baseURI(), "0", id, ".json");
        return string.concat(_baseURI(), id, ".json");
    }

    /// @notice Number of NFTs minted so far.
    function totalSupply() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    /// @notice 1-111 SOLARIS, 112-222 UMBRA, 223-333 VORTEX.
    function factionOf(uint256 tokenId) external pure returns (string memory) {
        require(tokenId > 0 && tokenId <= MAX_SUPPLY, "Invalid token ID");
        if (tokenId <= 111) return "SOLARIS";
        if (tokenId <= 222) return "UMBRA";
        return "VORTEX";
    }

    /// @notice Update metadata location before freezing it. Owner only.
    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        require(!baseURIFrozen, "Base URI is frozen");
        require(bytes(newBaseURI).length != 0, "Base URI required");
        _baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }

    /// @notice Permanently lock the metadata base URI. Owner only.
    function freezeBaseURI() external onlyOwner {
        require(!baseURIFrozen, "Already frozen");
        baseURIFrozen = true;
        emit BaseURIFrozen();
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }
}

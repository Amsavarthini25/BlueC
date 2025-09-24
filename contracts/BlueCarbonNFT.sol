// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract BlueCarbonNFT is ERC721URIStorage, Ownable {
    uint256 public nextProjectId;
    uint256 public nextCreditId;

    struct Project {
        uint256 id;
        string cid; // IPFS CID for project data
        bool verified;
        address owner;
    }

    struct Credit {
        uint256 id;
        uint256 projectId;
        address owner;
    }

    mapping(uint256 => Project) public projects;
    mapping(uint256 => Credit) public credits;
    mapping(uint256 => string[]) public auditTrails;

    event ProjectRegistered(uint256 projectId, string cid);
    event ProjectVerified(uint256 projectId, bool approved);
    event CreditMinted(uint256 creditId, uint256 projectId);
    event CreditTraded(uint256 creditId, address from, address to);

    constructor() ERC721("BlueCarbonNFT", "BCN") Ownable(msg.sender) {}

    function registerProject(string memory cid) public {
        nextProjectId++;
        projects[nextProjectId] = Project(nextProjectId, cid, false, msg.sender);
        auditTrails[nextProjectId].push("Project registered");
        emit ProjectRegistered(nextProjectId, cid);
    }

    function verifyProject(uint256 projectId, bool approved) public onlyOwner {
        require(projects[projectId].id != 0, "Project does not exist");
        projects[projectId].verified = approved;
        string memory message = approved ? "Project approved" : "Project rejected";
        auditTrails[projectId].push(message);
        emit ProjectVerified(projectId, approved);
    }

    function mintCredit(uint256 projectId, string memory uri) public onlyOwner {
        require(projects[projectId].verified, "Project not verified");
        nextCreditId++;
        _safeMint(msg.sender, nextCreditId);
        _setTokenURI(nextCreditId, uri);
        credits[nextCreditId] = Credit(nextCreditId, projectId, msg.sender);
        auditTrails[projectId].push("Credit minted");
        emit CreditMinted(nextCreditId, projectId);
    }

    function tradeCredit(uint256 creditId, address to) public {
        require(ownerOf(creditId) == msg.sender, "Not owner");
        safeTransferFrom(msg.sender, to, creditId);
        credits[creditId].owner = to;
        auditTrails[credits[creditId].projectId].push("Credit traded");
        emit CreditTraded(creditId, msg.sender, to);
    }

    function queryAuditTrail(uint256 projectId) public view returns (string[] memory) {
        return auditTrails[projectId];
    }
}
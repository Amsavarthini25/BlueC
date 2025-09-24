async function main() {
  const BlueCarbonNFT = await ethers.getContractFactory("BlueCarbonNFT");
  const contract = await BlueCarbonNFT.deploy();
  await contract.waitForDeployment();
  console.log("Deployed to:", await contract.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
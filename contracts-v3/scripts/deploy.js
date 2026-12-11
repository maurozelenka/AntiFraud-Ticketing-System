const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying FairPass V3 stack with:", deployer.address);

  const MockEUR = await hre.ethers.getContractFactory("MockEUR");
  const mockEur = await MockEUR.deploy();
  await mockEur.waitForDeployment();
  const mockEurAddr = await mockEur.getAddress();

  const FairPassForwarder = await hre.ethers.getContractFactory("FairPassForwarder");
  const forwarder = await FairPassForwarder.deploy();
  await forwarder.waitForDeployment();
  const forwarderAddr = await forwarder.getAddress();

  const FairPassTicketsV3 = await hre.ethers.getContractFactory("FairPassTicketsV3");
  const ticketsV3 = await FairPassTicketsV3.deploy(mockEurAddr, forwarderAddr);
  await ticketsV3.waitForDeployment();
  const ticketsV3Addr = await ticketsV3.getAddress();

  console.log("MockEUR:           ", mockEurAddr);
  console.log("FairPassForwarder: ", forwarderAddr);
  console.log("FairPassTicketsV3: ", ticketsV3Addr);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

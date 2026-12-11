const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const mauro = "0x22375D3dCDD90C90a0A58E276bFf1830CCB690E6";
  const mockEurAddr = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const ticketsAddr = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

  // 1. Send 100 local ETH to Mauro's real MetaMask
  const txEth = await deployer.sendTransaction({
    to: mauro,
    value: hre.ethers.parseEther("100"),
  });
  await txEth.wait();
  console.log("Sent 100 ETH to", mauro);

  // 2. Send 1,000 FP-EUR to Mauro's real MetaMask
  const mockEur = await hre.ethers.getContractAt("MockEUR", mockEurAddr);
  const txEur = await mockEur.transfer(mauro, 1000n * 1000000n);
  await txEur.wait();
  console.log("Sent 1,000 FP-EUR to", mauro);

  // 3. Register organizer and create 2 real on-chain events
  const tickets = await hre.ethers.getContractAt("FairPassTicketsV3", ticketsAddr);
  const txOrg = await tickets.registerOrganizer("Galicia Live Events S.L.", "QmOrgGaliciaLiveCID");
  await txOrg.wait();

  const now = Math.floor(Date.now() / 1000);
  const ev1 = await tickets.createEvent(
    {
      name: "Concierto UDC FairPass 2027",
      venue: "Auditorio UDC · A Coruña",
      dateLabel: "20 dic 2027 · 21:00 h",
      posterCID: "QmPosterUDC2027",
      termsCID: "QmTermsUDC2027",
      commemorativeCID: "QmSoulboundUDC2027",
      presaleStartTime: now - 3600,
      publicSaleStartTime: now - 1800,
      resaleDeadline: now + 86400 * 30,
      eventStartTime: now + 86400 * 35,
      maxMarkupPercentage: 10,
      organizerRoyaltyBps: 500,
      maxTicketsPerWallet: 4,
      presaleMerkleRoot: hre.ethers.ZeroHash,
    },
    ["Entrada General", "Platea VIP"],
    [45n * 1000000n, 75n * 1000000n],
    [50, 20],
    ["QmTierGeneralUDC", "QmTierVipUDC"]
  );
  await ev1.wait();

  const ev2 = await tickets.createEvent(
    {
      name: "RC Celta vs RC Deportivo · O Noso Derbi",
      venue: "Estadio Abanca-Riazor · A Coruña",
      dateLabel: "14 feb 2027 · 18:30 h",
      posterCID: "QmPosterDerbi2027",
      termsCID: "QmTermsDerbi2027",
      commemorativeCID: "QmSoulboundDerbi2027",
      presaleStartTime: now - 3600,
      publicSaleStartTime: now - 1800,
      resaleDeadline: now + 86400 * 30,
      eventStartTime: now + 86400 * 35,
      maxMarkupPercentage: 10,
      organizerRoyaltyBps: 500,
      maxTicketsPerWallet: 4,
      presaleMerkleRoot: hre.ethers.ZeroHash,
    },
    ["Tribuna Baixa", "Tribuna Alta", "Preferencia"],
    [60n * 1000000n, 50n * 1000000n, 38n * 1000000n],
    [50, 50, 50],
    ["QmTierTribunaB", "QmTierTribunaA", "QmTierPref"]
  );
  await ev2.wait();
  console.log("Seeded 2 real on-chain events on FairPassTicketsV3!");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });

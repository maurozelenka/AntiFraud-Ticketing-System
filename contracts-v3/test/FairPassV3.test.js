const { expect } = require("chai");
const { ethers } = require("hardhat");

function buildMerkle(addresses) {
  const leaves = addresses.map((a) =>
    ethers.solidityPackedKeccak256(["address"], [ethers.getAddress(a)])
  );
  // Deterministic sorted-pair Merkle tree (compatible with OZ MerkleProof)
  function hashPair(a, b) {
    return a.toLowerCase() <= b.toLowerCase()
      ? ethers.keccak256(ethers.concat([a, b]))
      : ethers.keccak256(ethers.concat([b, a]));
  }
  const layers = [leaves];
  while (layers[layers.length - 1].length > 1) {
    const prev = layers[layers.length - 1];
    const next = [];
    for (let i = 0; i < prev.length; i += 2) {
      if (i + 1 < prev.length) {
        next.push(hashPair(prev[i], prev[i + 1]));
      } else {
        next.push(prev[i]);
      }
    }
    layers.push(next);
  }
  const root = layers[layers.length - 1][0];
  function getProof(addr) {
    let idx = leaves.findIndex(
      (l) => l === ethers.solidityPackedKeccak256(["address"], [ethers.getAddress(addr)])
    );
    if (idx === -1) return [];
    const proof = [];
    for (let layerIdx = 0; layerIdx < layers.length - 1; layerIdx++) {
      const layer = layers[layerIdx];
      const pairIdx = idx % 2 === 0 ? idx + 1 : idx - 1;
      if (pairIdx < layer.length) {
        proof.push(layer[pairIdx]);
      }
      idx = Math.floor(idx / 2);
    }
    return proof;
  }
  return { root, getProof };
}

describe("FairPassTicketsV3 Full Security & Architecture Suite", function () {
  async function deployFixture() {
    const [admin, organizer, validatorEv1, validatorEv2, buyer1, buyer2, buyer3, relayer] =
      await ethers.getSigners();

    const MockEUR = await ethers.getContractFactory("MockEUR");
    const mockEur = await MockEUR.deploy();

    const FairPassForwarder = await ethers.getContractFactory("FairPassForwarder");
    const forwarder = await FairPassForwarder.deploy();

    const FairPassTicketsV3 = await ethers.getContractFactory("FairPassTicketsV3");
    const tickets = await FairPassTicketsV3.deploy(
      await mockEur.getAddress(),
      await forwarder.getAddress()
    );

    const eur = (n) => BigInt(n) * 10n ** 6n; // 6 decimals FP-EUR

    // Fund buyers with FP-EUR via faucet & approve contract
    for (const u of [buyer1, buyer2, buyer3]) {
      await mockEur.connect(u).faucet(eur(500));
      await mockEur.connect(u).approve(await tickets.getAddress(), eur(500));
    }

    await tickets.connect(organizer).registerOrganizer("Galicia Live Events", "QmOrgProfile");

    const latest = await ethers.provider.getBlock("latest");
    const now = latest.timestamp;

    return {
      admin,
      organizer,
      validatorEv1,
      validatorEv2,
      buyer1,
      buyer2,
      buyer3,
      relayer,
      mockEur,
      forwarder,
      tickets,
      eur,
      now,
    };
  }

  async function signGateEIP712(signer, ticketsContract, eventId, ticketId, nonce, deadline) {
    const net = await ethers.provider.getNetwork();
    const domain = {
      name: "FairPassTicketsV3",
      version: "3",
      chainId: net.chainId,
      verifyingContract: await ticketsContract.getAddress(),
    };
    const types = {
      GateCheck: [
        { name: "eventId", type: "uint256" },
        { name: "ticketId", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };
    const value = { eventId, ticketId, nonce, deadline };
    return signer.signTypedData(domain, types, value);
  }

  it("1. MockEUR faucet respects cap and 6 decimals", async function () {
    const { mockEur, buyer1, eur } = await deployFixture();
    expect(await mockEur.decimals()).to.equal(6);
    expect(await mockEur.balanceOf(buyer1.address)).to.equal(eur(500));
    await expect(mockEur.connect(buyer1).faucet(eur(1500))).to.be.revertedWithCustomError(
      mockEur,
      "FaucetCapExceeded"
    );
  });

  it("2. Validates createEvent inputs, schedule ordering & non-empty fields", async function () {
    const { tickets, organizer, eur, now } = await deployFixture();
    await expect(
      tickets.connect(organizer).createEvent(
        {
          name: "",
          venue: "Auditorio UDC",
          dateLabel: "20 dic 2026",
          posterCID: "QmPoster",
          termsCID: "QmTerms",
          commemorativeCID: "QmCommem",
          presaleStartTime: now - 10,
          publicSaleStartTime: now,
          resaleDeadline: now + 3600,
          eventStartTime: now + 7200,
          maxMarkupPercentage: 10,
          organizerRoyaltyBps: 500,
          maxTicketsPerWallet: 2,
          presaleMerkleRoot: ethers.ZeroHash,
        },
        ["General"],
        [eur(50)],
        [10],
        ["QmTierGen"]
      )
    ).to.be.revertedWithCustomError(tickets, "EmptyString");

    // Bad schedule: resaleDeadline > eventStartTime
    await expect(
      tickets.connect(organizer).createEvent(
        {
          name: "Concierto",
          venue: "Auditorio UDC",
          dateLabel: "20 dic 2026",
          posterCID: "QmPoster",
          termsCID: "QmTerms",
          commemorativeCID: "QmCommem",
          presaleStartTime: now - 10,
          publicSaleStartTime: now,
          resaleDeadline: now + 9000,
          eventStartTime: now + 7200,
          maxMarkupPercentage: 10,
          organizerRoyaltyBps: 500,
          maxTicketsPerWallet: 2,
          presaleMerkleRoot: ethers.ZeroHash,
        },
        ["General"],
        [eur(50)],
        [10],
        ["QmTierGen"]
      )
    ).to.be.revertedWithCustomError(tickets, "InvalidSchedule");
  });

  it("3. Enforces Merkle Proof presale whitelist and transitions to public sale", async function () {
    const { tickets, organizer, buyer1, buyer2, eur, now } = await deployFixture();
    const { root, getProof } = buildMerkle([buyer1.address]);

    await tickets.connect(organizer).createEvent(
      {
        name: "O Son do Camiño",
        venue: "Monte do Gozo",
        dateLabel: "11 jul 2026",
        posterCID: "QmPoster",
        termsCID: "QmTerms",
        commemorativeCID: "QmCommem",
        presaleStartTime: now - 5,
        publicSaleStartTime: now + 600,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 2,
        presaleMerkleRoot: root,
      },
      ["General"],
      [eur(60)],
      [20],
      ["QmTierGeneralFixed"]
    );

    const proof1 = getProof(buyer1.address);
    const badProof = getProof(buyer2.address);

    // Non-whitelisted buyer fails in presale
    await expect(
      tickets.connect(buyer2).buyTicket(1, 1, 0, ethers.ZeroHash, badProof)
    ).to.be.revertedWithCustomError(tickets, "NotInPresaleWhitelist");

    // Whitelisted buyer1 succeeds in presale
    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, proof1);
    expect(await tickets.ownerOf(1)).to.equal(buyer1.address);

    // Advance time to public sale
    await ethers.provider.send("evm_increaseTime", [650]);
    await ethers.provider.send("evm_mine", []);

    // Now buyer2 succeeds in public sale without Merkle proof
    await tickets.connect(buyer2).buyTicket(1, 1, 0, ethers.ZeroHash, []);
    expect(await tickets.ownerOf(2)).to.equal(buyer2.address);
  });

  it("4. Enforces maxTicketsPerWallet, on-chain seat numbers, and attendeeCommitment privacy hash", async function () {
    const { tickets, organizer, buyer1, buyer2, eur, now } = await deployFixture();
    await tickets.connect(organizer).createEvent(
      {
        name: "Concierto UDC",
        venue: "Auditorio UDC",
        dateLabel: "20 dic 2026",
        posterCID: "QmPoster",
        termsCID: "QmTerms",
        commemorativeCID: "QmCommem",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 2,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["General"],
      [eur(40)],
      [10],
      ["QmOrganizerZoneMeta"]
    );

    const commitment = ethers.keccak256(ethers.toUtf8Bytes("Mauro|12345678A|salt99"));
    await tickets.connect(buyer1).buyTicket(1, 1, 5, commitment, []);

    // Duplicate seat fails
    await expect(
      tickets.connect(buyer2).buyTicket(1, 1, 5, ethers.ZeroHash, [])
    ).to.be.revertedWithCustomError(tickets, "SeatAlreadyTaken");

    // Auto-assign skips taken seat or picks 1
    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, []);
    const t2 = await tickets.tickets(2);
    expect(t2.seatNumber).to.equal(1);
    expect(await tickets.attendeeCommitments(1)).to.equal(commitment);

    // Exceeding maxTicketsPerWallet (2) fails on 3rd ticket
    await expect(
      tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, [])
    ).to.be.revertedWithCustomError(tickets, "WalletLimitExceeded");

    // Metadata URI comes strictly from organizer's tier metadata CID
    expect(await tickets.tokenURI(1)).to.equal("ipfs://QmOrganizerZoneMeta");
  });

  it("5. Blocks direct ERC-721 transfers outside contract to prevent +10% OpenSea bypass", async function () {
    const { tickets, organizer, buyer1, buyer2, eur, now } = await deployFixture();
    await tickets.connect(organizer).createEvent(
      {
        name: "Concierto UDC",
        venue: "Auditorio",
        dateLabel: "20 dic 2026",
        posterCID: "QmPoster",
        termsCID: "QmTerms",
        commemorativeCID: "QmCommem",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 3,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["General"],
      [eur(50)],
      [10],
      ["QmZone"]
    );

    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, []);

    await expect(
      tickets.connect(buyer1).transferFrom(buyer1.address, buyer2.address, 1)
    ).to.be.revertedWithCustomError(tickets, "DirectTransferDisabled");
  });

  it("6. Enforces +10% cap, resaleDeadline freeze, and Pull-Payment pendingWithdrawals for seller & royalties", async function () {
    const { tickets, mockEur, organizer, buyer1, buyer2, eur, now } = await deployFixture();
    await tickets.connect(organizer).createEvent(
      {
        name: "Concierto UDC",
        venue: "Auditorio",
        dateLabel: "20 dic 2026",
        posterCID: "QmPoster",
        termsCID: "QmTerms",
        commemorativeCID: "QmCommem",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 1000,
        eventStartTime: now + 2000,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500, // 5%
        maxTicketsPerWallet: 3,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["General"],
      [eur(100)],
      [10],
      ["QmZone"]
    );

    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, []);

    // Cannot exceed +10% (110 FP-EUR)
    await expect(
      tickets.connect(buyer1).listTicketForResale(1, eur(111))
    ).to.be.revertedWithCustomError(tickets, "PriceExceedsMaxLimit");

    await tickets.connect(buyer1).listTicketForResale(1, eur(110));
    await tickets.connect(buyer2).buyResaleTicket(1, ethers.ZeroHash);

    expect(await tickets.ownerOf(1)).to.equal(buyer2.address);
    // 5% of 110 = 5.5 FP-EUR -> seller gets 104.5 FP-EUR
    expect(await tickets.pendingWithdrawals(organizer.address)).to.equal(5_500_000n);
    expect(await tickets.pendingWithdrawals(buyer1.address)).to.equal(104_500_000n);

    const balBefore = await mockEur.balanceOf(buyer1.address);
    await tickets.connect(buyer1).withdrawPendingFunds();
    expect(await mockEur.balanceOf(buyer1.address)).to.equal(balBefore + 104_500_000n);
    expect(await tickets.pendingWithdrawals(buyer1.address)).to.equal(0n);

    // Resale freezes at resaleDeadline
    await ethers.provider.send("evm_increaseTime", [1100]);
    await ethers.provider.send("evm_mine", []);
    await expect(
      tickets.connect(buyer2).listTicketForResale(1, eur(105))
    ).to.be.revertedWithCustomError(tickets, "ResaleFrozen");
  });

  it("7 & 8. Isolates validators per event, verifies EIP-712 60s signature, prevents replay & mints Soulbound commemorative URI", async function () {
    const { tickets, organizer, validatorEv1, validatorEv2, buyer1, buyer2, eur, now } =
      await deployFixture();

    const baseParams = {
      name: "Evento A",
      venue: "Recinto A",
      dateLabel: "20 dic 2026",
      posterCID: "QmPosterA",
      termsCID: "QmTermsA",
      commemorativeCID: "QmCommemCollectibleA",
      presaleStartTime: now - 10,
      publicSaleStartTime: now - 10,
      resaleDeadline: now + 3600,
      eventStartTime: now + 7200,
      maxMarkupPercentage: 10,
      organizerRoyaltyBps: 500,
      maxTicketsPerWallet: 3,
      presaleMerkleRoot: ethers.ZeroHash,
    };

    await tickets.connect(organizer).createEvent(baseParams, ["Gen"], [eur(50)], [10], ["QmZoneA"]);
    await tickets
      .connect(organizer)
      .createEvent({ ...baseParams, name: "Evento B", commemorativeCID: "QmCommemB" }, ["Gen"], [eur(50)], [10], ["QmZoneB"]);

    await tickets.connect(organizer).setEventValidator(1, validatorEv1.address, "Puerta A Ev1", true);
    await tickets.connect(organizer).setEventValidator(2, validatorEv2.address, "Puerta A Ev2", true);

    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, []);
    await tickets.connect(buyer1).buyTicket(2, 2, 0, ethers.ZeroHash, []);

    const curBlock = await ethers.provider.getBlock("latest");
    const goodDeadline = curBlock.timestamp + 60;
    const sigEv1 = await signGateEIP712(buyer1, tickets, 1, 1, 0, goodDeadline);

    // Validator for Event 2 CANNOT validate Event 1
    await expect(
      tickets.connect(validatorEv2).validateAccessWithSignature(1, 0, goodDeadline, sigEv1)
    ).to.be.revertedWithCustomError(tickets, "OnlyAuthorizedValidator");

    // Wrong signer fails
    const badSig = await signGateEIP712(buyer2, tickets, 1, 1, 0, goodDeadline);
    await expect(
      tickets.connect(validatorEv1).validateAccessWithSignature(1, 0, goodDeadline, badSig)
    ).to.be.revertedWithCustomError(tickets, "InvalidSignature");

    // Deadline too far (> 120s) fails
    const farDeadline = curBlock.timestamp + 600;
    const farSig = await signGateEIP712(buyer1, tickets, 1, 1, 0, farDeadline);
    await expect(
      tickets.connect(validatorEv1).validateAccessWithSignature(1, 0, farDeadline, farSig)
    ).to.be.revertedWithCustomError(tickets, "DeadlineTooFar");

    // Valid Event 1 validator succeeds!
    await tickets.connect(validatorEv1).validateAccessWithSignature(1, 0, goodDeadline, sigEv1);
    expect((await tickets.tickets(1)).isUsed).to.equal(true);

    // Token URI automatically becomes Soulbound commemorative collectible!
    expect(await tickets.tokenURI(1)).to.equal("ipfs://QmCommemCollectibleA");

    // Cannot replay used ticket
    await expect(
      tickets.connect(validatorEv1).validateAccessWithSignature(1, 0, goodDeadline, sigEv1)
    ).to.be.revertedWithCustomError(tickets, "TicketAlreadyUsed");
  });

  it("9. Fog Node batching validates multiple EIP-712 passes atomically in 1 transaction", async function () {
    const { tickets, organizer, validatorEv1, buyer1, buyer2, eur, now } = await deployFixture();
    await tickets.connect(organizer).createEvent(
      {
        name: "Festival Fog",
        venue: "Monte do Gozo",
        dateLabel: "11 jul 2026",
        posterCID: "QmP",
        termsCID: "QmT",
        commemorativeCID: "QmC",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 4,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["Pista"],
      [eur(30)],
      [20],
      ["QmPista"]
    );
    await tickets.connect(organizer).setEventValidator(1, validatorEv1.address, "Torno Fog 1", true);

    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, []);
    await tickets.connect(buyer2).buyTicket(1, 1, 0, ethers.ZeroHash, []);

    const cur = await ethers.provider.getBlock("latest");
    const dl = cur.timestamp + 60;
    const sig1 = await signGateEIP712(buyer1, tickets, 1, 1, 0, dl);
    const sig2 = await signGateEIP712(buyer2, tickets, 1, 2, 0, dl);

    await expect(
      tickets.connect(validatorEv1).validateAccessBatch([
        { ticketId: 1, nonce: 0, deadline: dl, signature: sig1 },
        { ticketId: 2, nonce: 0, deadline: dl, signature: sig2 },
      ])
    )
      .to.emit(tickets, "FogBatchSettled")
      .withArgs(validatorEv1.address, 2);

    expect((await tickets.tickets(1)).isUsed).to.equal(true);
    expect((await tickets.tickets(2)).isUsed).to.equal(true);
  });

  it("10 & 11. Isolates accounting per event, refunds nominal originalPrice after resale, and time-locks withdrawEventFunds until eventStartTime", async function () {
    const { tickets, mockEur, organizer, buyer1, buyer2, eur, now } = await deployFixture();

    await tickets.connect(organizer).createEvent(
      {
        name: "Ev Cancelable",
        venue: "Recinto 1",
        dateLabel: "20 dic 2026",
        posterCID: "QmP1",
        termsCID: "QmT1",
        commemorativeCID: "QmC1",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 3,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["General"],
      [eur(100)],
      [10],
      ["QmZ1"]
    );

    await tickets.connect(organizer).createEvent(
      {
        name: "Ev Independiente",
        venue: "Recinto 2",
        dateLabel: "22 dic 2026",
        posterCID: "QmP2",
        termsCID: "QmT2",
        commemorativeCID: "QmC2",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 3,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["General"],
      [eur(80)],
      [10],
      ["QmZ2"]
    );

    // Ticket 1 bought at 100 FP-EUR nominal, resold to buyer2 at 110 FP-EUR
    await tickets.connect(buyer1).buyTicket(1, 1, 0, ethers.ZeroHash, []);
    await tickets.connect(buyer1).listTicketForResale(1, eur(110));
    await tickets.connect(buyer2).buyResaleTicket(1, ethers.ZeroHash);

    // Ticket 2 bought on Event 2 at 80 FP-EUR
    await tickets.connect(buyer1).buyTicket(2, 2, 0, ethers.ZeroHash, []);

    // Cannot withdraw Event 2 revenue BEFORE eventStartTime!
    await expect(
      tickets.connect(organizer).withdrawEventFunds(2)
    ).to.be.revertedWithCustomError(tickets, "EventNotEndedYet");

    // Cancel Event 1; buyer2 claims nominal 100 FP-EUR refund
    await tickets.connect(organizer).cancelEvent(1);
    const b2Before = await mockEur.balanceOf(buyer2.address);
    await tickets.connect(buyer2).claimRefund(1);
    expect(await mockEur.balanceOf(buyer2.address)).to.equal(b2Before + eur(100));

    // Event 1 escrow is now 0, while Event 2 escrow (80 FP-EUR) is untouched!
    expect((await tickets.events(1)).escrowedRevenue).to.equal(0n);
    expect((await tickets.events(2)).escrowedRevenue).to.equal(eur(80));

    // Advance past eventStartTime -> Organizer can now withdraw ONLY Event 2 funds (80 FP-EUR)
    await ethers.provider.send("evm_increaseTime", [7500]);
    await ethers.provider.send("evm_mine", []);

    const orgBefore = await mockEur.balanceOf(organizer.address);
    await tickets.connect(organizer).withdrawEventFunds(2);
    expect(await mockEur.balanceOf(organizer.address)).to.equal(orgBefore + eur(80));

    // Cancelled Event 1 still cannot be withdrawn
    await expect(
      tickets.connect(organizer).withdrawEventFunds(1)
    ).to.be.revertedWithCustomError(tickets, "EventIsCancelled");
  });

  it("12. Supports paginated reads and ERC-2771 gasless meta-transactions via FairPassForwarder", async function () {
    const { tickets, forwarder, organizer, buyer1, relayer, eur, now } = await deployFixture();

    await tickets.connect(organizer).createEvent(
      {
        name: "Concierto MetaTx",
        venue: "Sala Pelícano",
        dateLabel: "30 dic 2026",
        posterCID: "QmP",
        termsCID: "QmT",
        commemorativeCID: "QmC",
        presaleStartTime: now - 10,
        publicSaleStartTime: now - 10,
        resaleDeadline: now + 3600,
        eventStartTime: now + 7200,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 5,
        presaleMerkleRoot: ethers.ZeroHash,
      },
      ["General"],
      [eur(25)],
      [10],
      ["QmPista"]
    );

    // Prepare ERC-2771 forward request signed by buyer1, submitted & gas-paid by relayer
    const data = tickets.interface.encodeFunctionData("buyTicket", [
      1,
      1,
      0,
      ethers.ZeroHash,
      [],
    ]);
    const net = await ethers.provider.getNetwork();
    const fwdAddr = await forwarder.getAddress();
    const ticketsAddr = await tickets.getAddress();
    const fwdNonce = await forwarder.nonces(buyer1.address);
    const cur = await ethers.provider.getBlock("latest");
    const deadline = BigInt(cur.timestamp + 600);
    const gas = 400000n;

    const domain = {
      name: "FairPassForwarder",
      version: "1",
      chainId: net.chainId,
      verifyingContract: fwdAddr,
    };
    const types = {
      ForwardRequest: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "gas", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint48" },
        { name: "data", type: "bytes" },
      ],
    };
    const msg = {
      from: buyer1.address,
      to: ticketsAddr,
      value: 0n,
      gas,
      nonce: fwdNonce,
      deadline,
      data,
    };

    const sig = await buyer1.signTypedData(domain, types, msg);
    await forwarder.connect(relayer).execute({
      from: buyer1.address,
      to: ticketsAddr,
      value: 0n,
      gas,
      deadline,
      data,
      signature: sig,
    });

    // Ticket 1 is owned by buyer1 even though relayer sent the tx!
    expect(await tickets.ownerOf(1)).to.equal(buyer1.address);

    // Check paginated view helpers
    const [evPage, evTotal] = await tickets.getEventsPaginated(0, 10);
    expect(evTotal).to.equal(1n);
    expect(evPage[0].name).to.equal("Concierto MetaTx");

    const [tkPage, tkTotal] = await tickets.getTicketsPaginated(0, 10);
    expect(tkTotal).to.equal(1n);
    expect(tkPage[0].owner).to.equal(buyer1.address);
    expect(tkPage[0].seatNumber).to.equal(1n);
  });
});

import { ethers } from "ethers";
import { abis } from "../contracts";
import { SEPOLIA_RPC } from "../config/constants";
import {
  DEFAULT_DEMO_CHAIN_ID,
  DEMO_V3_CONTRACT_REF,
  GATE_CHECK_TYPES,
  formatEURUnits,
  getGateEIP712Domain,
  parseEUR,
} from "../utils/formatters";
import {
  demoBuyResale,
  demoBuyTicket,
  demoCancelEvent,
  demoCancelResale,
  demoClaimRefund,
  demoCreateEvent,
  demoFaucetEUR,
  demoFogFlushBatch,
  demoFogVerifyLocal,
  demoListResale,
  demoRegisterBuyer,
  demoRegisterOrganizer,
  demoSetEventValidator,
  demoSignGateChallenge,
  demoSimulateEventEnded,
  demoValidateWithSignature,
  demoWithdrawFunds,
  demoWithdrawPending,
  getDemoPlatformData,
  getDemoWalletForAddress,
} from "./demoStoreService";

export function getMetaMaskProvider() {
  if (typeof window === "undefined" || !window.ethereum) return null;
  if (Array.isArray(window.ethereum.providers) && window.ethereum.providers.length > 0) {
    const mm = window.ethereum.providers.find((p) => p && p.isMetaMask);
    if (mm) return mm;
  }
  return window.ethereum;
}

export function getSepoliaReadProvider() {
  const eth = getMetaMaskProvider();
  if (eth) {
    return new ethers.providers.Web3Provider(eth, "any");
  }
  return new ethers.providers.JsonRpcProvider(SEPOLIA_RPC);
}

function getV3Contracts(addressesV3, writable = false) {
  const v3Addr = addressesV3?.ticketsV3;
  const eurAddr = addressesV3?.mockEur;
  if (!ethers.utils.isAddress(v3Addr) || !ethers.utils.isAddress(eurAddr)) {
    throw new Error("Configura primero las direcciones de FairPassTicketsV3 y MockEUR en Sepolia.");
  }
  if (writable) {
    const eth = getMetaMaskProvider();
    if (!eth) throw new Error("Instala MetaMask para firmar transacciones en Sepolia.");
    const provider = new ethers.providers.Web3Provider(eth, "any");
    const signer = provider.getSigner();
    return {
      tickets: new ethers.Contract(v3Addr, abis.ticketsV3, signer),
      mockEur: new ethers.Contract(eurAddr, abis.mockEur, signer),
      forwarder: ethers.utils.isAddress(addressesV3?.forwarder)
        ? new ethers.Contract(addressesV3.forwarder, abis.forwarder, signer)
        : null,
      provider,
      signer,
    };
  }
  const readProvider = getSepoliaReadProvider();
  return {
    tickets: new ethers.Contract(v3Addr, abis.ticketsV3, readProvider),
    mockEur: new ethers.Contract(eurAddr, abis.mockEur, readProvider),
    provider: readProvider,
  };
}

export async function connectMetaMaskWallet() {
  const eth = getMetaMaskProvider();
  if (!eth) {
    throw new Error(
      "MetaMask no está detectado en este navegador. Instala la extensión MetaMask para conectar tu cartera."
    );
  }
  try {
    // Fuerza que la extensión de MetaMask se abra siempre para elegir/confirmar cuenta
    await eth.request({
      method: "wallet_requestPermissions",
      params: [{ eth_accounts: {} }],
    });
    // Añade o cambia automáticamente a la red Hardhat Local (31337)
    try {
      await eth.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x7a69" }],
      });
    } catch (switchErr) {
      if (switchErr?.code === 4902) {
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: "0x7a69",
            chainName: "Hardhat Local",
            rpcUrls: ["http://127.0.0.1:8545"],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
          }],
        });
      }
    }
    const accounts = await eth.request({ method: "eth_requestAccounts" });
    if (!accounts || accounts.length === 0) {
      throw new Error("No se seleccionó ninguna cuenta en MetaMask.");
    }
    return ethers.utils.getAddress(accounts[0]);
  } catch (err) {
    if (err?.code === 4001) {
      throw new Error("Has cancelado la conexión en MetaMask.");
    }
    if (err?.code === -32002) {
      throw new Error("Ya hay una solicitud pendiente en MetaMask. Abre la extensión para aprobarla.");
    }
    throw new Error(err?.message || "No se pudo conectar con MetaMask.");
  }
}

export async function loadPlatformData({ mode, addressesV3, account }) {
  if (mode === "demo") {
    return getDemoPlatformData(account);
  }

  const { tickets: ticketsContract, mockEur } = getV3Contracts(addressesV3, false);
  const [evPage, tkPage] = await Promise.all([
    ticketsContract.getEventsPaginated(0, 50),
    ticketsContract.getTicketsPaginated(0, 100),
  ]);

  const rawEvents = evPage[0] || [];
  const orgNamesMap = {};
  const uniqueOrganizers = [...new Set(rawEvents.map((e) => e.organizer))];
  await Promise.all(
    uniqueOrganizers.map(async (orgAddr) => {
      try {
        const orgInfo = await ticketsContract.organizers(orgAddr);
        orgNamesMap[orgAddr.toLowerCase()] = orgInfo.name || orgAddr;
      } catch {
        orgNamesMap[orgAddr.toLowerCase()] = orgAddr;
      }
    })
  );

  const events = rawEvents.map((ev) => ({
    id: ev.id.toString(),
    organizer: ev.organizer,
    companyName: orgNamesMap[ev.organizer.toLowerCase()] || ev.organizer,
    name: ev.name,
    venue: ev.venue,
    date: ev.dateLabel,
    posterCID: ev.posterCID,
    termsCID: ev.termsCID,
    commemorativeCID: ev.commemorativeCID,
    presaleStartTime: Number(ev.presaleStartTime),
    publicSaleStartTime: Number(ev.publicSaleStartTime),
    resaleDeadline: Number(ev.resaleDeadline),
    eventStartTime: Number(ev.eventStartTime),
    maxMarkupPercentage: Number(ev.maxMarkupPercentage),
    organizerRoyaltyBps: Number(ev.organizerRoyaltyBps),
    maxTicketsPerWallet: Number(ev.maxTicketsPerWallet),
    presaleMerkleRoot: ev.presaleMerkleRoot,
    presaleWhitelist: [],
    cancelled: ev.cancelled,
    totalSold: Number(ev.totalSold),
    escrowedRevenueEUR: formatEURUnits(ev.escrowedRevenue),
    totalRoyaltiesPaidEUR: formatEURUnits(ev.totalRoyaltiesAccrued),
    fundsWithdrawn: ev.fundsWithdrawn,
  }));

  const [tierGroups, validatorGroups] = await Promise.all([
    Promise.all(events.map((ev) => ticketsContract.getEventTiers(ev.id))),
    Promise.all(events.map((ev) => ticketsContract.getEventValidators(ev.id))),
  ]);

  const rawTickets = tkPage[0] || [];
  const tiers = tierGroups.flat().map((t) => {
    const tid = t.id.toString();
    const takenSeats = rawTickets
      .filter((tk) => tk.tierId.toString() === tid && !tk.refunded)
      .map((tk) => Number(tk.seatNumber))
      .filter((n) => n > 0);
    return {
      id: tid,
      eventId: t.eventId.toString(),
      name: t.name,
      priceEUR: formatEURUnits(t.price),
      maxResaleEUR: formatEURUnits(t.maxResalePrice),
      totalSupply: Number(t.totalSupply),
      sold: Number(t.sold),
      takenSeats,
      metadataCID: t.metadataCID,
    };
  });

  const validators = [];
  events.forEach((ev, idx) => {
    const vals = validatorGroups[idx] || [];
    for (const v of vals) {
      validators.push({
        eventId: ev.id,
        validator: v.validator,
        assignedCompany: ev.organizer,
        label: v.label,
        active: v.active,
      });
    }
  });

  const tickets = rawTickets.map((t) => {
    const ev = events.find((e) => e.id === t.eventId.toString());
    const tier = tiers.find((tr) => tr.id === t.tierId.toString());
    return {
      id: t.id.toString(),
      eventId: t.eventId.toString(),
      tierId: t.tierId.toString(),
      seatNumber: Number(t.seatNumber),
      owner: t.owner,
      originalPriceEUR: formatEURUnits(t.originalPrice),
      isUsed: t.isUsed,
      isForSale: t.isForSale,
      refunded: t.refunded,
      resalePriceEUR: formatEURUnits(t.resalePrice),
      validationNonce: Number(t.validationNonce),
      attendeeCommitment: t.attendeeCommitment,
      cidIPFS: t.isUsed ? ev?.commemorativeCID || "" : tier?.metadataCID || "",
    };
  });

  let balanceEUR = "0.00";
  let pendingWithdrawalEUR = "0.00";
  const boughtPerEvent = {};
  if (account && ethers.utils.isAddress(account)) {
    const [balBn, pendBn] = await Promise.all([
      mockEur.balanceOf(account),
      ticketsContract.pendingWithdrawals(account),
    ]);
    balanceEUR = formatEURUnits(balBn);
    pendingWithdrawalEUR = formatEURUnits(pendBn);
    await Promise.all(
      events.map(async (ev) => {
        const cnt = await ticketsContract.boughtPerEvent(ev.id, account);
        boughtPerEvent[ev.id] = Number(cnt);
      })
    );
  }

  return {
    events,
    tiers,
    tickets,
    organizers: uniqueOrganizers.map((addr) => ({
      wallet: addr,
      name: orgNamesMap[addr.toLowerCase()] || addr,
      active: true,
    })),
    buyers: [],
    validators,
    balanceEUR,
    pendingWithdrawalEUR,
    boughtPerEvent,
    fogCache: { validatedIds: {}, pendingBatch: [] },
  };
}

export async function fetchAccountProfileOnChain(address, addressesV3) {
  if (!address || !ethers.utils.isAddress(addressesV3?.ticketsV3)) return null;
  const { tickets } = getV3Contracts(addressesV3, false);
  const [buyer, organizer] = await Promise.all([
    tickets.buyers(address),
    tickets.organizers(address),
  ]);
  return {
    buyer: buyer.registered ? { displayName: buyer.displayName, registered: true } : null,
    organizer: organizer.active ? { wallet: organizer.wallet, name: organizer.name, active: true } : null,
    validator: null,
  };
}

export async function faucetEurAction({ mode, addressesV3, account }) {
  if (mode === "demo") {
    return demoFaucetEUR(account);
  }
  const { mockEur } = getV3Contracts(addressesV3, true);
  const tx = await mockEur.faucet(parseEUR("500.00"));
  await tx.wait(1);
  return "500.00";
}

export async function registerBuyerAction({ mode, addressesV3, account, displayName }) {
  if (mode === "demo") {
    return demoRegisterBuyer(account, displayName);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.registerBuyer(displayName);
  await tx.wait(1);
  return tx.hash;
}

export async function registerOrganizerAction({ mode, addressesV3, account, companyName, metadataCID }) {
  if (mode === "demo") {
    return demoRegisterOrganizer(account, companyName, metadataCID);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.registerOrganizer(companyName, metadataCID || "ipfs-company-profile");
  await tx.wait(1);
  return tx.hash;
}

export async function setEventValidatorAction({
  mode,
  addressesV3,
  account,
  eventId,
  validatorAddress,
  label,
  authorized,
}) {
  if (mode === "demo") {
    return demoSetEventValidator(account, eventId, validatorAddress, label, authorized);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.setEventValidator(eventId, validatorAddress, label, authorized);
  await tx.wait(1);
  return tx.hash;
}

export async function createEventAction({ mode, addressesV3, account, params, tierInputs }) {
  if (mode === "demo") {
    return demoCreateEvent(account, params, tierInputs);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const nowSec = Math.floor(Date.now() / 1000);
  const tx = await tickets.createEvent(
    {
      name: params.name,
      venue: params.venue,
      dateLabel: params.date,
      posterCID: params.posterCID,
      termsCID: params.termsCID,
      commemorativeCID: params.commemorativeCID || params.posterCID,
      presaleStartTime: Number(params.presaleStartTime || nowSec - 60),
      publicSaleStartTime: Number(params.publicSaleStartTime || nowSec - 30),
      resaleDeadline: Number(params.resaleDeadline || nowSec + 7 * 86400),
      eventStartTime: Number(params.eventStartTime || nowSec + 8 * 86400),
      maxMarkupPercentage: Number(params.maxMarkupPercentage ?? 10),
      organizerRoyaltyBps: Number(params.organizerRoyaltyBps ?? 500),
      maxTicketsPerWallet: Number(params.maxTicketsPerWallet ?? 4),
      presaleMerkleRoot: params.presaleMerkleRoot || ethers.constants.HashZero,
    },
    tierInputs.map((t) => t.name),
    tierInputs.map((t) => parseEUR(t.priceEUR)),
    tierInputs.map((t) => Number(t.totalSupply)),
    tierInputs.map((t) => t.metadataCID || params.posterCID)
  );
  await tx.wait(1);
  return tx.hash;
}

async function ensureAllowance({ mockEur, owner, spender, needed }) {
  const current = await mockEur.allowance(owner, spender);
  if (current.lt(needed)) {
    const tx = await mockEur.approve(spender, needed);
    await tx.wait(1);
  }
}

export async function buyTicketAction({
  mode,
  addressesV3,
  account,
  eventId,
  tierId,
  priceEUR,
  requestedSeat = 0,
  attendeeCommitment,
  merkleProof = [],
}) {
  if (mode === "demo") {
    return demoBuyTicket(account, eventId, tierId, requestedSeat, attendeeCommitment, merkleProof);
  }
  const { tickets, mockEur } = getV3Contracts(addressesV3, true);
  const needed = parseEUR(priceEUR);
  await ensureAllowance({ mockEur, owner: account, spender: tickets.address, needed });
  const tx = await tickets.buyTicket(
    eventId,
    tierId,
    Number(requestedSeat || 0),
    attendeeCommitment || ethers.constants.HashZero,
    merkleProof || []
  );
  await tx.wait(1);
  return tx.hash;
}

export async function listResaleAction({ mode, addressesV3, account, ticketId, priceEUR }) {
  if (mode === "demo") {
    return demoListResale(account, ticketId, priceEUR);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.listTicketForResale(ticketId, parseEUR(priceEUR));
  await tx.wait(1);
  return tx.hash;
}

export async function cancelResaleAction({ mode, addressesV3, account, ticketId }) {
  if (mode === "demo") {
    return demoCancelResale(account, ticketId);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.cancelResale(ticketId);
  await tx.wait(1);
  return tx.hash;
}

export async function buyResaleAction({
  mode,
  addressesV3,
  account,
  ticketId,
  newAttendeeCommitment,
  resalePriceEUR,
}) {
  if (mode === "demo") {
    return demoBuyResale(account, ticketId, newAttendeeCommitment);
  }
  const { tickets, mockEur } = getV3Contracts(addressesV3, true);
  const needed = parseEUR(resalePriceEUR);
  await ensureAllowance({ mockEur, owner: account, spender: tickets.address, needed });
  const tx = await tickets.buyResaleTicket(
    ticketId,
    newAttendeeCommitment || ethers.constants.HashZero
  );
  await tx.wait(1);
  return { txHash: tx.hash };
}

export async function withdrawPendingAction({ mode, addressesV3, account }) {
  if (mode === "demo") {
    return demoWithdrawPending(account);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.withdrawPendingFunds();
  await tx.wait(1);
  return tx.hash;
}

export async function signGatePassAction({ mode, addressesV3, signerAddress, ticket }) {
  const contractRef = mode === "demo" ? DEMO_V3_CONTRACT_REF : addressesV3?.ticketsV3;
  const nonce = Number(ticket.validationNonce || 0);
  const deadline = Math.floor(Date.now() / 1000) + 60; // Ventana estricta 60s anti-captura

  let signature;
  let chainId = DEFAULT_DEMO_CHAIN_ID;
  if (mode === "demo" && getDemoWalletForAddress(signerAddress)) {
    signature = await demoSignGateChallenge(
      signerAddress,
      ticket.eventId,
      ticket.id,
      nonce,
      deadline,
      contractRef
    );
  } else {
    const eth = getMetaMaskProvider();
    if (!eth) throw new Error("Conecta MetaMask para firmar el código de acceso.");
    try {
      await eth.request({ method: "eth_requestAccounts" });
      const provider = new ethers.providers.Web3Provider(eth, "any");
      const signer = provider.getSigner();
      const activeAddr = await signer.getAddress();
      if (signerAddress && activeAddr.toLowerCase() !== signerAddress.toLowerCase()) {
        throw new Error(
          `En MetaMask está activa la cuenta ${activeAddr.slice(0, 6)}...${activeAddr.slice(-4)}. Cambia a la cuenta titular de la entrada.`
        );
      }
      const network = await provider.getNetwork();
      chainId = network.chainId;
      const domain = getGateEIP712Domain(chainId, contractRef);
      signature = await signer._signTypedData(domain, GATE_CHECK_TYPES, {
        eventId: Number(ticket.eventId),
        ticketId: Number(ticket.id),
        nonce,
        deadline,
      });
    } catch (err) {
      if (err?.code === 4001 || err?.code === "ACTION_REJECTED") {
        throw new Error("Has cancelado la firma del código de acceso en MetaMask.");
      }
      throw err;
    }
  }

  return {
    standard: "EIP-712",
    chainId,
    contractRef,
    eventId: ticket.eventId,
    ticketId: ticket.id,
    nonce,
    deadline,
    signer: signerAddress,
    signature,
    issuedAt: new Date().toISOString(),
  };
}

export async function validateGateAction({ mode, addressesV3, account, payload }) {
  if (mode === "demo") {
    return demoValidateWithSignature(account, payload);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.validateAccessWithSignature(
    payload.ticketId,
    payload.nonce,
    payload.deadline,
    payload.signature
  );
  await tx.wait(1);
  return { txHash: tx.hash };
}

export async function fogVerifyLocalAction({ account, payload }) {
  return demoFogVerifyLocal(account, payload);
}

export async function fogFlushBatchAction({ mode, addressesV3, account, batchItems }) {
  if (mode === "demo") {
    return demoFogFlushBatch(account);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.validateAccessBatch(
    batchItems.map((item) => ({
      ticketId: item.ticketId,
      nonce: item.nonce,
      deadline: item.deadline,
      signature: item.signature,
    }))
  );
  await tx.wait(1);
  return { count: batchItems.length, txHash: tx.hash };
}

export async function cancelEventAction({ mode, addressesV3, account, eventId }) {
  if (mode === "demo") {
    return demoCancelEvent(account, eventId);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.cancelEvent(eventId);
  await tx.wait(1);
  return tx.hash;
}

export async function simulateEventEndedAction({ account, eventId }) {
  return demoSimulateEventEnded(account, eventId);
}

export async function claimRefundAction({ mode, addressesV3, account, ticketId }) {
  if (mode === "demo") {
    return demoClaimRefund(account, ticketId);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.claimRefund(ticketId);
  await tx.wait(1);
  return tx.hash;
}

export async function withdrawFundsAction({ mode, addressesV3, account, eventId }) {
  if (mode === "demo") {
    return demoWithdrawFunds(account, eventId);
  }
  const { tickets } = getV3Contracts(addressesV3, true);
  const tx = await tickets.withdrawEventFunds(eventId);
  await tx.wait(1);
  return tx.hash;
}

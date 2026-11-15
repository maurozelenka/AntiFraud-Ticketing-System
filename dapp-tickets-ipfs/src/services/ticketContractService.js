import { ethers } from "ethers";
import { addresses, abis } from "../contracts";
import { SEPOLIA_RPC } from "../config/constants";

export function getReadProvider() {
  if (window.ethereum) {
    return new ethers.providers.Web3Provider(window.ethereum);
  }
  return new ethers.providers.JsonRpcProvider(SEPOLIA_RPC);
}

function getWriteContract() {
  const provider = new ethers.providers.Web3Provider(window.ethereum);
  return new ethers.Contract(addresses.tickets, abis.tickets, provider.getSigner());
}

export async function connectMetaMaskWallet() {
  if (!window.ethereum) {
    throw new Error("Instala MetaMask en tu navegador para firmar compras o reventas en Sepolia.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  if (!accounts || accounts.length === 0) {
    throw new Error("No se seleccionó ninguna cuenta en MetaMask.");
  }
  return accounts[0];
}

export async function fetchEventAndTickets() {
  const provider = getReadProvider();
  const contract = new ethers.Contract(addresses.tickets, abis.tickets, provider);

  const [
    name,
    posterCID,
    organizer,
    ticketPrice,
    maxResalePrice,
    markupPct,
    totalTickets,
    ticketsSold,
    allTickets,
  ] = await Promise.all([
    contract.eventName(),
    contract.eventPosterCID(),
    contract.organizer(),
    contract.ticketPrice(),
    contract.maxResalePrice(),
    contract.maxMarkupPercentage(),
    contract.totalTickets(),
    contract.ticketsSold(),
    contract.getAllTickets(),
  ]);

  return {
    eventInfo: {
      name,
      posterCID,
      organizer,
      priceETH: ethers.utils.formatEther(ticketPrice),
      maxResaleETH: ethers.utils.formatEther(maxResalePrice),
      markupPct: markupPct.toString(),
      totalTickets: totalTickets.toString(),
      ticketsSold: ticketsSold.toString(),
    },
    tickets: allTickets.map((t) => ({
      id: t.id.toString(),
      owner: t.owner,
      isUsed: t.isUsed,
      isForSale: t.isForSale,
      resalePriceETH: ethers.utils.formatEther(t.resalePrice),
      cidIPFS: t.cidIPFS,
    })),
  };
}

export async function buyOfficialTicket(cid, priceETH) {
  const contract = getWriteContract();
  const tx = await contract.buyTicket(cid, {
    value: ethers.utils.parseEther(priceETH),
  });
  await tx.wait(1);
  return tx.hash;
}

export async function listTicketResale(ticketId, priceETH) {
  const contract = getWriteContract();
  const tx = await contract.listTicketForResale(ticketId, ethers.utils.parseEther(priceETH));
  await tx.wait(1);
  return tx.hash;
}

export async function buyResaleTicket(ticketId, newCid, resalePriceETH) {
  const contract = getWriteContract();
  const tx = await contract.buyResaleTicket(ticketId, newCid, {
    value: ethers.utils.parseEther(resalePriceETH),
  });
  await tx.wait(1);
  return tx.hash;
}

export async function validateGateAccess(ticketId) {
  const contract = getWriteContract();
  const tx = await contract.validateAccess(ticketId);
  await tx.wait(1);
  return tx.hash;
}

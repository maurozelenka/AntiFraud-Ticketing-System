import { ethers } from "ethers";
import { addresses } from "../contracts";

export const DEFAULT_DEMO_CHAIN_ID = 11155111; // Sepolia
export const DEMO_V3_CONTRACT_REF = "0x3333333333333333333333333333333333333303";

export const GATE_CHECK_TYPES = {
  GateCheck: [
    { name: "eventId", type: "uint256" },
    { name: "ticketId", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

export function getGateEIP712Domain(chainId, verifyingContract) {
  return {
    name: "FairPassTicketsV3",
    version: "3",
    chainId: Number(chainId || DEFAULT_DEMO_CHAIN_ID),
    verifyingContract: ethers.utils.getAddress(verifyingContract || DEMO_V3_CONTRACT_REF),
  };
}

export function verifyGateEIP712(payload) {
  try {
    if (!payload || !payload.signature) {
      return { valid: false, recovered: null, error: "Firma ausente." };
    }
    const domain = getGateEIP712Domain(payload.chainId, payload.contractRef);
    const value = {
      eventId: Number(payload.eventId),
      ticketId: Number(payload.ticketId),
      nonce: Number(payload.nonce),
      deadline: Number(payload.deadline),
    };
    const recovered = ethers.utils.verifyTypedData(domain, GATE_CHECK_TYPES, value, payload.signature);
    return { valid: true, recovered, error: null };
  } catch (err) {
    return { valid: false, recovered: null, error: err?.message || "Firma EIP-712 inválida." };
  }
}

export function hashGateChallenge(contractRef, ticketId, nonce, deadline) {
  const packed = ethers.utils.hexConcat([
    ethers.utils.toUtf8Bytes("FairPass-Gate-Check"),
    ethers.utils.getAddress(contractRef || ethers.constants.AddressZero),
    ethers.utils.hexZeroPad(ethers.BigNumber.from(ticketId).toHexString(), 32),
    ethers.utils.hexZeroPad(ethers.BigNumber.from(nonce).toHexString(), 32),
    ethers.utils.hexZeroPad(ethers.BigNumber.from(deadline).toHexString(), 32),
  ]);
  return ethers.utils.keccak256(packed);
}

export function computeAttendeeCommitment(fullName, docId, salt) {
  const cleanName = (fullName || "").trim();
  const cleanDoc = (docId || "").trim().toUpperCase();
  if (!cleanName && !cleanDoc) return ethers.constants.HashZero;
  const usedSalt = salt || ethers.utils.hexlify(ethers.utils.randomBytes(8));
  return ethers.utils.keccak256(
    ethers.utils.toUtf8Bytes(`FairPassV3|${cleanName}|${cleanDoc}|${usedSalt}`)
  );
}

export function formatEUR(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "0.00 FP-EUR";
  return `${num.toFixed(2)} FP-EUR`;
}

export function formatEURShort(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "0,00 €";
  return `${num.toFixed(2).replace(".", ",")} €`;
}

export function parseEUR(amountStr) {
  const cleaned = String(amountStr || "0").replace(",", ".").trim();
  return ethers.utils.parseUnits(cleaned, 6);
}

export function formatEURUnits(bnValue) {
  try {
    return Number(ethers.utils.formatUnits(bnValue || 0, 6)).toFixed(2);
  } catch {
    return "0.00";
  }
}

export function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function shortCid(cid) {
  if (!cid || cid.length <= 18) return cid || "";
  return `${cid.slice(0, 10)}...${cid.slice(-6)}`;
}

export function getSeatDetails(ticketId, seatNumberOverride) {
  const num = Math.max(1, Number(seatNumberOverride || ticketId) || 1);
  const idx = (num - 1) % 50;
  const rowIndex = Math.floor(idx / 10);
  const colIndex = idx % 10;
  const rowLetter = String.fromCharCode(65 + rowIndex);
  const seatNum = colIndex + 1;
  const puerta = rowIndex < 2 ? "Puerta A" : rowIndex < 4 ? "Puerta B" : "Puerta C";
  const sector = rowIndex < 2 ? "Platea Central" : rowIndex < 4 ? "Platea Alta" : "Anfiteatro";

  return {
    seatNumber: num,
    rowIndex,
    colIndex,
    rowLetter,
    seatNum,
    fila: `Fila ${rowLetter}`,
    butaca: `Butaca ${seatNum}`,
    puerta,
    sector,
    code: `${rowLetter}${seatNum}`,
  };
}

export function getVenueLocationInfo(venueStr = "", eventName = "") {
  const combined = `${venueStr} ${eventName}`.toLowerCase();

  if (combined.includes("udc") || combined.includes("elviña")) {
    return {
      title: "Auditorio UDC · Campus de Elviña",
      address: "Campus de Elviña s/n, 15071 A Coruña",
      city: "A Coruña",
      query: "Campus de Elviña, Universidad de A Coruña, 15071 A Coruña",
      coordinates: "43.3328,-8.4106",
    };
  }
  if (combined.includes("monte do gozo") || combined.includes("camiño")) {
    return {
      title: "Auditorio Monte do Gozo",
      address: "Rúa do Gozo s/n, 15820 Santiago de Compostela",
      city: "Santiago de Compostela",
      query: "Auditorio Monte do Gozo, Santiago de Compostela",
      coordinates: "42.8886,-8.4944",
    };
  }
  if (combined.includes("ópera") || combined.includes("opera") || combined.includes("sinfón")) {
    return {
      title: "Palacio de la Ópera de A Coruña",
      address: "Glorieta de América s/n, 15004 A Coruña",
      city: "A Coruña",
      query: "Palacio de la Ópera, Glorieta de América, A Coruña",
      coordinates: "43.3578,-8.4095",
    };
  }
  if (combined.includes("coliseum")) {
    return {
      title: "Coliseum da Coruña",
      address: "Av. de Alfonso Molina s/n, 15008 A Coruña",
      city: "A Coruña",
      query: "Coliseum da Coruña, A Coruña",
      coordinates: "43.3411,-8.4099",
    };
  }
  if (combined.includes("balaídos") || combined.includes("balaidos") || combined.includes("celta")) {
    return {
      title: "Estadio Abanca-Balaídos",
      address: "Av. de Balaídos s/n, 36210 Vigo, Pontevedra",
      city: "Vigo",
      query: "Estadio Abanca-Balaídos, Vigo",
      coordinates: "42.2118,-8.7397",
    };
  }
  if (combined.includes("riazor")) {
    return {
      title: "Estadio Abanca-Riazor",
      address: "Rúa Manuel Murguía s/n, 15011 A Coruña",
      city: "A Coruña",
      query: "Estadio Municipal de Riazor, A Coruña",
      coordinates: "43.3687,-8.4175",
    };
  }
  if (combined.includes("maría pita") || combined.includes("maria pita")) {
    return {
      title: "Plaza de María Pita",
      address: "Praza de María Pita, 15001 A Coruña",
      city: "A Coruña",
      query: "Plaza de María Pita, A Coruña",
      coordinates: "43.3709,-8.3959",
    };
  }
  if (combined.includes("torre de hércules") || combined.includes("torre de hercules")) {
    return {
      title: "Entorno Torre de Hércules",
      address: "Av. de Navarra s/n, 15002 A Coruña",
      city: "A Coruña",
      query: "Torre de Hércules, A Coruña",
      coordinates: "43.3859,-8.4065",
    };
  }

  const cleanVenue = String(venueStr || "").trim() || "Recinto del evento";
  return {
    title: cleanVenue,
    address: cleanVenue,
    city: "España",
    query: cleanVenue,
    coordinates: "",
  };
}

export function buildTicketQrValue(ticket) {
  const seat = getSeatDetails(ticket.id, ticket.seatNumber);
  return JSON.stringify({
    contract: addresses.ticketsV3 || DEMO_V3_CONTRACT_REF,
    eventId: ticket.eventId,
    ticketId: ticket.id,
    seatNumber: seat.seatNumber,
    owner: ticket.owner,
    tokenUri: ticket.tokenUri || (ticket.cidIPFS ? `ipfs://${ticket.cidIPFS}` : ""),
    puerta: seat.puerta,
    localidad: `${seat.fila} - ${seat.butaca}`,
  });
}

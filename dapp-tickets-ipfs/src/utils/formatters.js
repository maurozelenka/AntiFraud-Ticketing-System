import { addresses } from "../contracts";

export function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function shortCid(cid) {
  if (!cid || cid.length <= 18) return cid || "";
  return `${cid.slice(0, 10)}...${cid.slice(-6)}`;
}

export function getSeatDetails(ticketId) {
  const num = Math.max(1, Number(ticketId) || 1);
  const idx = (num - 1) % 50;
  const rowIndex = Math.floor(idx / 10); 
  const colIndex = idx % 10; 
  const rowLetter = String.fromCharCode(65 + rowIndex);
  const seatNum = colIndex + 1;
  const puerta = rowIndex < 2 ? "Puerta A" : rowIndex < 4 ? "Puerta B" : "Puerta C";
  const sector = rowIndex < 2 ? "Platea Central" : rowIndex < 4 ? "Platea Alta" : "Anfiteatro";

  return {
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

export function buildTicketQrValue(ticket) {
  const seat = getSeatDetails(ticket.id);
  return JSON.stringify({
    contract: addresses.tickets,
    ticketId: ticket.id,
    owner: ticket.owner,
    cidIPFS: ticket.cidIPFS,
    puerta: seat.puerta,
    localidad: `${seat.fila} - ${seat.butaca}`,
  });
}

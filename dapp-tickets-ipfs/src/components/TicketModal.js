import React from "react";
import { QRCodeSVG } from "qrcode.react";
import { IPFS_GATEWAY } from "../config/constants";
import { buildTicketQrValue, getSeatDetails, shortAddr, shortCid } from "../utils/formatters";

export default function TicketModal({ ticket, eventInfo, posterJson, onClose }) {
  if (!ticket) return null;

  const modalSeat = getSeatDetails(ticket.id);
  const soldCount = Number(eventInfo.ticketsSold) || 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-ticket" onClick={(e) => e.stopPropagation()}>
        <div className="modal-ticket-head">
          <div>
            <div className="stub-label">Pase Digital Verificado</div>
            <div className="stub-event">{eventInfo.name}</div>
            <div className="stub-venue">
              {posterJson?.recinto || "Auditorio UDC - A Coruña"} · Entrada #{ticket.id}
            </div>
          </div>
          <button type="button" className="modal-close" aria-label="Cerrar" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="stub-tear">
          <div className="stub-dash" />
        </div>

        <div className="modal-ticket-body">
          <div className="modal-top-split">
            <div className="qr-frame">
              <QRCodeSVG value={buildTicketQrValue(ticket)} size={126} level="M" />
            </div>
            <div className="seat-badges-grid">
              <div className="seat-badge-box">
                <div className="seat-badge-label">Puerta entrada</div>
                <div className="seat-badge-val" style={{ color: "#e11d48" }}>
                  {modalSeat.puerta}
                </div>
              </div>
              <div className="seat-badge-box">
                <div className="seat-badge-label">Zona / Sector</div>
                <div className="seat-badge-val">{modalSeat.sector}</div>
              </div>
              <div className="seat-badge-box">
                <div className="seat-badge-label">Fila</div>
                <div className="seat-badge-val">{modalSeat.fila}</div>
              </div>
              <div className="seat-badge-box">
                <div className="seat-badge-label">Asiento</div>
                <div className="seat-badge-val" style={{ color: "#e11d48" }}>
                  {modalSeat.butaca}
                </div>
              </div>
            </div>
          </div>

          <div className="venue-map-box">
            <div className="venue-map-title">
              <span>Mapa del recinto — Tu butaca ({modalSeat.code})</span>
              <div className="venue-legend">
                <span>
                  <span className="legend-dot" style={{ background: "#e11d48" }} />
                  Tu asiento
                </span>
                <span>
                  <span className="legend-dot" style={{ background: "#e4e4e7", border: "1px solid #d4d4d8" }} />
                  Ocupada
                </span>
              </div>
            </div>

            <div className="venue-stage">ESCENARIO</div>

            <div className="venue-rows">
              {[0, 1, 2, 3, 4].map((r) => {
                const rLetter = String.fromCharCode(65 + r);
                return (
                  <div key={r} className="venue-row">
                    <span className="venue-row-label">{rLetter}</span>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
                      const seatIndex = r * 10 + c + 1;
                      const isSelected = r === modalSeat.rowIndex && c === modalSeat.colIndex;
                      const isTaken = !isSelected && seatIndex <= soldCount;
                      return (
                        <React.Fragment key={c}>
                          {c === 5 && <div className="venue-aisle" />}
                          <div
                            className={`venue-seat ${isSelected ? "selected" : isTaken ? "taken" : ""}`}
                            title={`Fila ${rLetter} · Butaca ${c + 1}`}
                          >
                            {c + 1}
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <div className="venue-gates">
              <span className={modalSeat.puerta === "Puerta A" ? "venue-gate-active" : ""}>
                ↑ Puerta A (Filas A–B)
              </span>
              <span className={modalSeat.puerta === "Puerta B" ? "venue-gate-active" : ""}>
                ↑ Puerta B (Filas C–D)
              </span>
              <span className={modalSeat.puerta === "Puerta C" ? "venue-gate-active" : ""}>
                ↑ Puerta C (Fila E)
              </span>
            </div>
          </div>

          <div className="modal-meta-row">
            <span>Estado</span>
            <strong>
              {ticket.isUsed
                ? "Usada en puerta"
                : ticket.isForSale
                ? `En reventa (${ticket.resalePriceETH} ETH)`
                : "Válida para acceso"}
            </strong>
          </div>
          <div className="modal-meta-row">
            <span>Titular</span>
            <code className="mono">{shortAddr(ticket.owner)}</code>
          </div>
          <div className="modal-meta-row">
            <span>CID en IPFS</span>
            <code className="mono">{shortCid(ticket.cidIPFS)}</code>
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
            <a
              className="btn-primary"
              style={{ flex: 1, textAlign: "center", textDecoration: "none" }}
              href={`${IPFS_GATEWAY}/${ticket.cidIPFS}`}
              target="_blank"
              rel="noreferrer"
            >
              Abrir resguardo IPFS
            </a>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

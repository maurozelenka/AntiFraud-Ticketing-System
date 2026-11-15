import React from "react";
import { QRCodeSVG } from "qrcode.react";
import { IPFS_GATEWAY } from "../config/constants";
import { buildTicketQrValue, getSeatDetails } from "../utils/formatters";

export default function GateControlTab({
  gateTicketId,
  setGateTicketId,
  gateTicketData,
  loading,
  onInspectGateTicket,
  onValidateGate,
}) {
  const gateSeat = gateTicketData ? getSeatDetails(gateTicketData.id) : null;

  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Control de acceso en puerta</h2>
          <p>Comprueba el resguardo en IPFS y marca la entrada como usada para evitar copias duplicadas.</p>
        </div>
      </div>

      <div className="gate-bar">
        <input
          type="text"
          className="input-md"
          value={gateTicketId}
          onChange={(e) => setGateTicketId(e.target.value)}
          placeholder="Número de entrada (ej: 1)"
        />
        <button className="btn-ghost" onClick={onInspectGateTicket}>
          Consultar entrada
        </button>
        <button className="btn-dark" onClick={onValidateGate} disabled={loading}>
          Validar acceso en puerta
        </button>
      </div>

      {gateTicketData && gateSeat && (
        <div className={`gate-result ${gateTicketData.isUsed ? "used" : "valid"}`}>
          <div className="gate-qr-wrap">
            <div className="qr-frame">
              <QRCodeSVG value={buildTicketQrValue(gateTicketData)} size={88} level="M" />
            </div>
            <div>
              <div style={{ fontSize: "17px", fontWeight: 800, marginBottom: "4px" }}>
                Entrada #{gateTicketData.id} —{" "}
                {gateTicketData.isUsed ? "YA USADA (Acceso bloqueado)" : "VÁLIDA (Lista para entrar)"}
              </div>
              <div style={{ fontSize: "13.5px", color: "#09090b", fontWeight: 600, marginBottom: "3px" }}>
                {gateSeat.puerta} · {gateSeat.sector} · {gateSeat.fila} · {gateSeat.butaca}
              </div>
              <div style={{ fontSize: "13.5px", color: "#52525b" }}>
                Titular: <code className="mono">{gateTicketData.owner}</code>
              </div>
              <div style={{ fontSize: "13.5px", color: "#52525b", marginTop: "2px" }}>
                Resguardo IPFS: <code className="mono">{gateTicketData.cidIPFS}</code>
              </div>
            </div>
          </div>
          <a
            className="btn-ghost"
            style={{ textDecoration: "none" }}
            href={`${IPFS_GATEWAY}/${gateTicketData.cidIPFS}`}
            target="_blank"
            rel="noreferrer"
          >
            Abrir resguardo en IPFS
          </a>
        </div>
      )}
    </section>
  );
}

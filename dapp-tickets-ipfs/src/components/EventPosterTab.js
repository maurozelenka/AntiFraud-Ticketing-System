import React from "react";
import { addresses } from "../contracts";
import { IPFS_GATEWAY } from "../config/constants";

export default function EventPosterTab({ eventInfo, posterJson, posterContent }) {
  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Información del evento y cartel en IPFS</h2>
          <p>El documento oficial con las normas se guarda fuera de Ethereum para evitar comisiones altas.</p>
        </div>
        {eventInfo.posterCID && (
          <a
            className="btn-ghost"
            style={{ textDecoration: "none" }}
            href={`${IPFS_GATEWAY}/${eventInfo.posterCID}`}
            target="_blank"
            rel="noreferrer"
          >
            Abrir archivo en IPFS
          </a>
        )}
      </div>

      <div className="split-2">
        <table className="kv-table">
          <tbody>
            <tr>
              <th>Evento</th>
              <td>{posterJson?.evento || eventInfo.name}</td>
            </tr>
            <tr>
              <th>Recinto</th>
              <td>{posterJson?.recinto || "Auditorio UDC - A Coruña"}</td>
            </tr>
            <tr>
              <th>Fecha y hora</th>
              <td>{posterJson?.fecha || "2026-12-15 21:00"}</td>
            </tr>
            <tr>
              <th>Recargo máximo reventa</th>
              <td>
                +{eventInfo.markupPct}% ({eventInfo.maxResaleETH} ETH)
              </td>
            </tr>
            <tr>
              <th>Identificador IPFS (CID)</th>
              <td className="mono" style={{ fontSize: "12.5px" }}>
                {eventInfo.posterCID}
              </td>
            </tr>
            <tr>
              <th>Contrato en Sepolia</th>
              <td className="mono" style={{ fontSize: "12.5px" }}>
                {addresses.tickets}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="code-panel">
          <div className="code-panel-head">
            <span>cartel_concierto_munics_2026.json (IPFS)</span>
            {eventInfo.posterCID && (
              <a href={`${IPFS_GATEWAY}/${eventInfo.posterCID}`} target="_blank" rel="noreferrer">
                Ver en nodo local →
              </a>
            )}
          </div>
          <pre>{posterContent || "Conecta el nodo local IPFS (puerto 8080) para leer el archivo completo."}</pre>
        </div>
      </div>
    </section>
  );
}

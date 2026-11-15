import React from "react";
import { addresses } from "../contracts";
import { shortAddr } from "../utils/formatters";

export default function MetricsStrip({ eventInfo }) {
  return (
    <section className="metrics-strip">
      <div className="metrics-inner">
        <div className="metric-cell">
          <div className="metric-label">Entradas emitidas</div>
          <div className="metric-val">
            {eventInfo.ticketsSold} de {eventInfo.totalTickets}
          </div>
        </div>
        <div className="metric-cell">
          <div className="metric-label">Precio oficial</div>
          <div className="metric-val">{eventInfo.priceETH} ETH</div>
        </div>
        <div className="metric-cell">
          <div className="metric-label">Límite reventa</div>
          <div className="metric-val">
            {eventInfo.maxResaleETH} ETH (+{eventInfo.markupPct}%)
          </div>
        </div>
        <div className="metric-cell">
          <div className="metric-label">Contrato Sepolia</div>
          <div className="metric-val mono" style={{ fontSize: "13.5px" }}>
            {shortAddr(addresses.tickets)}
          </div>
        </div>
      </div>
    </section>
  );
}

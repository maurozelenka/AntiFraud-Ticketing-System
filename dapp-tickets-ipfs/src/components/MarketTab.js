import React from "react";
import { IPFS_GATEWAY } from "../config/constants";
import { getSeatDetails, shortAddr, shortCid } from "../utils/formatters";

export default function MarketTab({
  eventInfo,
  tickets,
  filteredTickets,
  marketFilter,
  setMarketFilter,
  resalePrices,
  setResalePrices,
  loading,
  onSelectTicketModal,
  onBuyResale,
  onListResale,
}) {
  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Entradas emitidas y mercado de reventa</h2>
          <p>
            Ninguna entrada puede revenderse por encima de {eventInfo.maxResaleETH} ETH (+{eventInfo.markupPct}%).
          </p>
        </div>
        <div className="filter-pills">
          {[
            ["todas", `Todas (${tickets.length})`],
            ["reventa", "En reventa"],
            ["validas", "Válidas"],
            ["usadas", "Usadas"],
          ].map(([key, label]) => (
            <button
              key={key}
              className={`filter-pill ${marketFilter === key ? "active" : ""}`}
              onClick={() => setMarketFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <table className="ledger-table">
        <thead>
          <tr>
            <th>Entrada</th>
            <th>Estado</th>
            <th>Localidad</th>
            <th>Titular actual</th>
            <th>Resguardo IPFS</th>
            <th style={{ textAlign: "right" }}>Acción</th>
          </tr>
        </thead>
        <tbody>
          {filteredTickets.map((t) => {
            const seat = getSeatDetails(t.id);
            return (
              <tr key={t.id}>
                <td>
                  <strong>#{t.id}</strong>
                </td>
                <td>
                  {t.isUsed ? (
                    <span className="status-tag status-used">
                      <span className="dot dot-red" /> Usada en puerta
                    </span>
                  ) : t.isForSale ? (
                    <span className="status-tag status-sale">
                      <span className="dot dot-blue" /> En reventa · {t.resalePriceETH} ETH
                    </span>
                  ) : (
                    <span className="status-tag status-ok">
                      <span className="dot dot-green" /> Válida
                    </span>
                  )}
                </td>
                <td>
                  <div style={{ fontWeight: 600 }}>
                    {seat.fila} · {seat.butaca}
                  </div>
                  <div style={{ fontSize: "12px", color: "#71717a" }}>
                    {seat.puerta} · {seat.sector}
                  </div>
                </td>
                <td className="mono" title={t.owner}>
                  {shortAddr(t.owner)}
                </td>
                <td>
                  <code className="mono" style={{ marginRight: "8px" }} title={t.cidIPFS}>
                    {shortCid(t.cidIPFS)}
                  </code>
                  <a
                    className="link-inline"
                    href={`${IPFS_GATEWAY}/${t.cidIPFS}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ver
                  </a>
                </td>
                <td>
                  <div className="inline-action">
                    <button type="button" className="btn-ghost" onClick={() => onSelectTicketModal(t)}>
                      Detalles y QR
                    </button>
                    {!t.isUsed &&
                      (t.isForSale ? (
                        <button className="btn-primary" onClick={() => onBuyResale(t)} disabled={loading}>
                          Comprar ({t.resalePriceETH} ETH)
                        </button>
                      ) : (
                        <>
                          <input
                            type="text"
                            className="input-sm"
                            placeholder={eventInfo.maxResaleETH}
                            value={resalePrices[t.id] || ""}
                            onChange={(e) => setResalePrices({ ...resalePrices, [t.id]: e.target.value })}
                          />
                          <button className="btn-ghost" onClick={() => onListResale(t.id)} disabled={loading}>
                            Poner en reventa
                          </button>
                        </>
                      ))}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

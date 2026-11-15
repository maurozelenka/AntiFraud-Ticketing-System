import React from "react";

export default function BuyTicketTab({
  eventInfo,
  selectedFileName,
  lastCid,
  loading,
  onFileChange,
  onSubmitBuy,
}) {
  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Taquilla oficial</h2>
          <p>El resguardo se guarda primero en IPFS y su identificador queda asociado a tu entrada en Sepolia.</p>
        </div>
      </div>

      <form className="split-2" onSubmit={onSubmitBuy}>
        <div>
          <label className="dropzone">
            <input type="file" onChange={onFileChange} />
            <div className="dropzone-title">
              {selectedFileName ? `Archivo elegido: ${selectedFileName}` : "Seleccionar archivo de resguardo (opcional)"}
            </div>
            <div className="dropzone-sub">
              Si no eliges ningún archivo, se creará un resguardo JSON automático con tu dirección.
            </div>
          </label>

          {lastCid && (
            <div className="alert-bar" style={{ marginTop: "16px", marginBottom: 0 }}>
              Último identificador guardado en IPFS: <code className="mono">{lastCid}</code>
            </div>
          )}
        </div>

        <div className="summary-panel">
          <div style={{ fontWeight: 800, fontSize: "16px", marginBottom: "10px" }}>Resumen de compra</div>
          <div className="summary-row">
            <span>Evento</span>
            <strong>{eventInfo.name}</strong>
          </div>
          <div className="summary-row">
            <span>Almacenamiento resguardo</span>
            <span>Nodo local IPFS</span>
          </div>
          <div className="summary-row">
            <span>Red de pago</span>
            <span>Ethereum Sepolia</span>
          </div>
          <div className="summary-row summary-total">
            <span>Total a pagar</span>
            <span>{eventInfo.priceETH} ETH</span>
          </div>
          <button
            type="submit"
            className="btn-primary"
            style={{ width: "100%", marginTop: "16px" }}
            disabled={loading}
          >
            {loading ? "Procesando en IPFS y Sepolia..." : `Comprar entrada (${eventInfo.priceETH} ETH)`}
          </button>
        </div>
      </form>
    </section>
  );
}

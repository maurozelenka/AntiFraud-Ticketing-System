import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Lock,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  DEMO_ACCOUNTS_INFO,
  demoSignGateChallenge,
  getEventBannerUrl,
} from "../services/demoStoreService";
import {
  DEFAULT_DEMO_CHAIN_ID,
  DEMO_V3_CONTRACT_REF,
  formatEURShort,
  getSeatDetails,
  shortAddr,
  verifyGateEIP712,
} from "../utils/formatters";

export default function GateControlTab({
  mode,
  account,
  isOrganizer,
  isValidator,
  validators = [],
  events = [],
  tiers = [],
  tickets = [],
  signedPasses = {},
  fogCache = { validatedIds: {}, pendingBatch: [] },
  gateTicketId = "",
  setGateTicketId,
  gateTicketData = null,
  loading = false,
  onInspectGateTicket,
  onValidateGate,
  onFogVerifyLocal,
  onFogFlushBatch,
  onSwitchDemoRole,
  onOpenAuth,
}) {
  const [activePayload, setActivePayload] = useState(null);
  const [lastLatencyMs, setLastLatencyMs] = useState(null);
  const [simError, setSimError] = useState("");
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const inspectedTicket = useMemo(() => {
    const id = String(gateTicketData?.id || gateTicketId || "").trim();
    if (!id) return tickets[0] || null;
    return tickets.find((t) => t.id === id) || gateTicketData || null;
  }, [tickets, gateTicketData, gateTicketId]);

  useEffect(() => {
    if (!inspectedTicket) {
      setActivePayload(null);
      return;
    }
    if (signedPasses[inspectedTicket.id]) {
      setActivePayload(signedPasses[inspectedTicket.id]);
      setSimError("");
    }
  }, [inspectedTicket, signedPasses]);

  const gateEvent = inspectedTicket
    ? events.find((e) => String(e.id) === String(inspectedTicket.eventId))
    : null;
  const gateTier = inspectedTicket
    ? tiers.find((t) => String(t.id) === String(inspectedTicket.tierId))
    : null;

  const isAuthorizedForEvent = Boolean(
    account &&
      gateEvent &&
      (gateEvent.organizer.toLowerCase() === account.toLowerCase() ||
        validators.some(
          (v) =>
            String(v.eventId) === String(gateEvent.id) &&
            v.validator.toLowerCase() === account.toLowerCase() &&
            v.active
        ))
  );

  const fogValidatedMap = fogCache?.validatedIds || {};
  const pendingBatch = fogCache?.pendingBatch || [];
  const cachedCount = Object.keys(fogValidatedMap).length;
  const isCachedInFog = Boolean(inspectedTicket && fogValidatedMap[inspectedTicket.id]);

  const eip712Preview = useMemo(() => {
    if (!activePayload || String(activePayload.ticketId) !== String(inspectedTicket?.id || "")) {
      return null;
    }
    const check = verifyGateEIP712(activePayload);
    const remaining = Number(activePayload.deadline || 0) - nowSec;
    const ownerMatches = Boolean(
      check.valid &&
        inspectedTicket &&
        check.recovered?.toLowerCase() === inspectedTicket.owner.toLowerCase()
    );
    return {
      ...check,
      remaining,
      expired: remaining <= 0,
      ownerMatches,
      nonceMatches: Number(activePayload.nonce) === Number(inspectedTicket?.validationNonce ?? 0),
    };
  }, [activePayload, inspectedTicket, nowSec]);

  async function handleSimulateLegit() {
    if (!inspectedTicket) return;
    setSimError("");
    try {
      const deadline = Math.floor(Date.now() / 1000) + 60;
      const contractRef = DEMO_V3_CONTRACT_REF;
      const signature = await demoSignGateChallenge(
        inspectedTicket.owner,
        inspectedTicket.eventId,
        inspectedTicket.id,
        inspectedTicket.validationNonce,
        deadline,
        contractRef
      );
      setActivePayload({
        standard: "EIP-712",
        chainId: DEFAULT_DEMO_CHAIN_ID,
        contractRef,
        eventId: inspectedTicket.eventId,
        ticketId: inspectedTicket.id,
        nonce: inspectedTicket.validationNonce,
        deadline,
        signer: inspectedTicket.owner,
        signature,
      });
    } catch (err) {
      setSimError(err.message);
    }
  }

  async function handleSimulateFraud() {
    if (!inspectedTicket) return;
    setSimError("");
    try {
      const attacker =
        DEMO_ACCOUNTS_INFO.find(
          (a) => a.address.toLowerCase() !== inspectedTicket.owner.toLowerCase()
        ) || DEMO_ACCOUNTS_INFO[0];
      const deadline = Math.floor(Date.now() / 1000) + 60;
      const contractRef = DEMO_V3_CONTRACT_REF;
      const signature = await demoSignGateChallenge(
        attacker.address,
        inspectedTicket.eventId,
        inspectedTicket.id,
        inspectedTicket.validationNonce,
        deadline,
        contractRef
      );
      setActivePayload({
        standard: "EIP-712",
        chainId: DEFAULT_DEMO_CHAIN_ID,
        contractRef,
        eventId: inspectedTicket.eventId,
        ticketId: inspectedTicket.id,
        nonce: inspectedTicket.validationNonce,
        deadline,
        signer: attacker.address,
        signature,
      });
    } catch (err) {
      setSimError(err.message);
    }
  }

  async function handleSimulateExpired() {
    if (!inspectedTicket) return;
    setSimError("");
    try {
      const deadline = Math.floor(Date.now() / 1000) - 10;
      const contractRef = DEMO_V3_CONTRACT_REF;
      const signature = await demoSignGateChallenge(
        inspectedTicket.owner,
        inspectedTicket.eventId,
        inspectedTicket.id,
        inspectedTicket.validationNonce,
        deadline,
        contractRef
      );
      setActivePayload({
        standard: "EIP-712",
        chainId: DEFAULT_DEMO_CHAIN_ID,
        contractRef,
        eventId: inspectedTicket.eventId,
        ticketId: inspectedTicket.id,
        nonce: inspectedTicket.validationNonce,
        deadline,
        signer: inspectedTicket.owner,
        signature,
      });
    } catch (err) {
      setSimError(err.message);
    }
  }

  async function handleFogVerifyClick() {
    if (!activePayload || !onFogVerifyLocal) return;
    try {
      const res = await onFogVerifyLocal(activePayload);
      if (res?.latencyMs != null) setLastLatencyMs(res.latencyMs);
    } catch {
      // handled cleanly in App toast
    }
  }

  const seat = inspectedTicket ? getSeatDetails(inspectedTicket.id, inspectedTicket.seatNumber) : null;
  const payloadBelongsToInspected = Boolean(
    activePayload && inspectedTicket && String(activePayload.ticketId) === String(inspectedTicket.id)
  );
  const canExecuteGateActions = Boolean(
    inspectedTicket &&
      isAuthorizedForEvent &&
      !inspectedTicket.isUsed &&
      !inspectedTicket.refunded &&
      !gateEvent?.cancelled &&
      payloadBelongsToInspected
  );

  return (
    <section>
      <div className="ed-page-header">
        <div>
          <div className="ed-kicker">CONTROL DE ACCESO EN PUERTA</div>
          <h1 className="ed-title">Escáner de entradas instantáneo.</h1>
          <p className="ed-subtitle">
            Comprueba el código temporal del asistente al instante sin esperas ni colas, bloquea entradas duplicadas al momento y guarda todos los accesos juntos.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {mode === "demo" && onSwitchDemoRole && (
            <>
              <button
                type="button"
                className={isValidator ? "ed-btn-primary" : "ed-btn-ghost"}
                onClick={() => onSwitchDemoRole("validator")}
              >
                Probar como Ana (Puerta A)
              </button>
              <button
                type="button"
                className={isOrganizer ? "ed-btn-primary" : "ed-btn-ghost"}
                onClick={() => onSwitchDemoRole("organizer")}
              >
                Probar como Organizador
              </button>
            </>
          )}
          {!account && (
            <button type="button" className="ed-btn-primary" onClick={onOpenAuth}>
              Iniciar sesión
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="ed-kpi-strip">
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Permiso para este evento</div>
          <div className="ed-kpi-val" style={{ fontSize: "16px", color: isAuthorizedForEvent ? "#6ee7b7" : "#fca5a5" }}>
            {isAuthorizedForEvent ? "Autorizado" : account ? "Sin permiso en este evento" : "Sin sesión"}
          </div>
        </div>
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Entradas validadas ahora</div>
          <div className="ed-kpi-val">{cachedCount}</div>
        </div>
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Pendientes de guardar</div>
          <div className="ed-kpi-val" style={{ color: pendingBatch.length > 0 ? "#93C5FD" : undefined }}>
            {pendingBatch.length}
          </div>
        </div>
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Velocidad de lectura</div>
          <div className="ed-kpi-val" style={{ color: "#6ee7b7" }}>
            {lastLatencyMs != null ? `${lastLatencyMs} ms` : "< 5 ms"}
          </div>
        </div>
      </div>

      <div className="ed-split-workspace">
        {/* COLUMNA IZQUIERDA */}
        <div className="ed-split-left">
          <div style={{ marginBottom: "18px" }}>
            <div className="ed-kicker" style={{ marginBottom: "8px" }}>
              1. SELECCIONAR O BUSCAR ENTRADA
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <select
                className="ed-select"
                style={{ flex: 1, minWidth: "220px" }}
                value={inspectedTicket?.id || ""}
                onChange={(e) => {
                  setGateTicketId && setGateTicketId(e.target.value);
                  onInspectGateTicket && onInspectGateTicket(e.target.value);
                }}
              >
                {tickets.map((t) => {
                  const ev = events.find((x) => x.id === t.eventId);
                  return (
                    <option key={t.id} value={t.id}>
                      Entrada #{t.id} · {ev?.name || `Evento #${t.eventId}`} ·{" "}
                      {t.isUsed ? "Ya entró" : fogValidatedMap[t.id] ? "Validada en puerta" : "Pendiente"}
                    </option>
                  );
                })}
              </select>

              <input
                type="text"
                className="ed-input"
                style={{ width: "100px" }}
                placeholder="Nº"
                value={gateTicketId}
                onChange={(e) => setGateTicketId && setGateTicketId(e.target.value)}
              />
              <button
                type="button"
                className="ed-btn-ghost"
                onClick={() => onInspectGateTicket && onInspectGateTicket(gateTicketId)}
              >
                <ScanLine size={14} style={{ marginRight: "5px", verticalAlign: "-2px" }} />
                Buscar
              </button>
            </div>
          </div>

          {inspectedTicket ? (
            <>
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: "10px",
                  border: "1px solid #23252A",
                  background: "#0B0E14",
                  marginBottom: "16px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                  <img src={getEventBannerUrl(gateEvent)} alt="" className="fp-row-thumb" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: "#fff", fontSize: "15px" }}>
                      Entrada #{inspectedTicket.id} · {gateEvent?.name || `Evento #${inspectedTicket.eventId}`}
                    </div>
                    <div style={{ fontSize: "12.5px", color: "#94A3B8" }}>
                      {gateTier?.name || `Zona #${inspectedTicket.tierId}`} · {seat.fila}, {seat.butaca} ·{" "}
                      <strong style={{ color: "#93C5FD" }}>{seat.puerta}</strong>
                    </div>
                  </div>
                  {isAuthorizedForEvent ? (
                    <span className="ed-tag ed-tag--ok">
                      <ShieldCheck size={12} style={{ marginRight: "4px" }} />
                      Personal autorizado
                    </span>
                  ) : (
                    <span className="ed-tag ed-tag--err">
                      <Lock size={12} style={{ marginRight: "4px" }} />
                      Sin permiso en este evento
                    </span>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px", fontSize: "12.5px", color: "#CBD5E1" }}>
                  <div>
                    <span style={{ color: "#64748B", display: "block" }}>Titular de la entrada</span>
                    <code>{shortAddr(inspectedTicket.owner)}</code>
                  </div>
                  <div>
                    <span style={{ color: "#64748B", display: "block" }}>Precio oficial</span>
                    <strong>{formatEURShort(inspectedTicket.originalPriceEUR)}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748B", display: "block" }}>Estado actual</span>
                    {inspectedTicket.isUsed ? (
                      <span className="ed-tag ed-tag--sale">
                        <Sparkles size={11} style={{ marginRight: "4px" }} />
                        Ya accedió al recinto
                      </span>
                    ) : isCachedInFog ? (
                      <span className="ed-tag ed-tag--ok">Validada a las {fogValidatedMap[inspectedTicket.id].time}</span>
                    ) : gateEvent?.cancelled ? (
                      <span className="ed-tag ed-tag--err">Evento cancelado</span>
                    ) : (
                      <span className="ed-tag ed-tag--ok">Lista para entrar</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bloque verificación temporal */}
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: "10px",
                  border: "1px solid #23252A",
                  background: "#0B0E14",
                }}
              >
                <div className="ed-kicker" style={{ marginBottom: "8px" }}>
                  2. COMPROBAR CÓDIGO TEMPORAL DEL ASISTENTE
                </div>

                {mode === "demo" && (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                    <button type="button" className="ed-btn-primary" onClick={handleSimulateLegit}>
                      <ShieldCheck size={14} style={{ marginRight: "5px", verticalAlign: "-2px" }} />
                      Probar código válido
                    </button>
                    <button type="button" className="ed-btn-danger" onClick={handleSimulateFraud}>
                      <ShieldAlert size={14} style={{ marginRight: "5px", verticalAlign: "-2px" }} />
                      Probar captura falsa
                    </button>
                    <button type="button" className="ed-btn-ghost" onClick={handleSimulateExpired}>
                      Probar código caducado
                    </button>
                  </div>
                )}

                {simError && (
                  <div className="ed-tag ed-tag--err" style={{ marginBottom: "10px" }}>
                    {simError}
                  </div>
                )}

                {eip712Preview ? (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: `1px solid ${
                        eip712Preview.ownerMatches && !eip712Preview.expired && eip712Preview.nonceMatches
                          ? "rgba(16,185,129,0.35)"
                          : "rgba(239,68,68,0.35)"
                      }`,
                      background: "rgba(15, 23, 42, 0.55)",
                      fontSize: "12.5px",
                      color: "#CBD5E1",
                    }}
                  >
                    <div>
                      Verificación de identidad:{" "}
                      {eip712Preview.ownerMatches ? (
                        <span style={{ color: "#6ee7b7", fontWeight: 700 }}>
                          ✓ Pertenece al titular real de la entrada
                        </span>
                      ) : (
                        <span style={{ color: "#fca5a5", fontWeight: 700 }}>
                          ✗ ¡Alerta! No coincide con el dueño de la entrada
                        </span>
                      )}
                    </div>
                    <div style={{ marginTop: "4px", color: "#94A3B8" }}>
                      Validez temporal:{" "}
                      <strong style={{ color: eip712Preview.expired ? "#fca5a5" : "#6ee7b7" }}>
                        {eip712Preview.expired ? "CADUCADO" : `${eip712Preview.remaining}s restantes`}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: "12.5px", color: "#94A3B8" }}>
                    Escanea el código que el asistente activó en su móvil o usa uno de los botones de simulación de arriba.
                  </p>
                )}

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "14px" }}>
                  <button
                    type="button"
                    className="ed-btn-primary"
                    disabled={loading || !canExecuteGateActions}
                    onClick={handleFogVerifyClick}
                  >
                    <Zap size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />
                    {isCachedInFog ? "Probar doble escaneo (debe bloquear)" : "Permitir entrada (Lectura instantánea)"}
                  </button>

                  <button
                    type="button"
                    className="ed-btn-ghost"
                    disabled={loading || !canExecuteGateActions}
                    onClick={() => onValidateGate && onValidateGate(activePayload)}
                  >
                    Confirmar directamente
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div style={{ padding: "24px", color: "#94A3B8", border: "1px dashed #23252A", borderRadius: "10px" }}>
              Todavía no hay entradas emitidas para comprobar.
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA */}
        <div className="ed-split-right">
          <div
            style={{
              padding: "16px",
              borderRadius: "10px",
              border: "1px solid #23252A",
              background: "#0B0E14",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "10px", flexWrap: "wrap" }}>
              <div>
                <div className="ed-kicker">REGISTRO RÁPIDO DE PUERTA</div>
                <h3 style={{ margin: "4px 0 0", color: "#fff", fontSize: "16px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Cpu size={16} style={{ color: "#93C5FD" }} />
                  Accesos pendientes de guardar
                </h3>
              </div>

              <button
                type="button"
                className={pendingBatch.length > 0 ? "ed-btn-primary" : "ed-btn-ghost"}
                disabled={loading || pendingBatch.length === 0}
                onClick={() => onFogFlushBatch && onFogFlushBatch()}
              >
                <CheckCircle2 size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />
                Guardar accesos ({pendingBatch.length})
              </button>
            </div>

            <p style={{ fontSize: "12.5px", color: "#94A3B8", marginTop: 0 }}>
              Los asistentes pasan por el torno en milisegundos sin atascos. Si alguien intenta entrar dos veces con la misma entrada, se bloquea al instante. Luego puedes guardar todos los accesos de golpe.
            </p>

            {pendingBatch.length === 0 ? (
              <div
                style={{
                  padding: "24px 16px",
                  borderRadius: "8px",
                  border: "1px dashed #23252A",
                  textAlign: "center",
                  color: "#64748B",
                  fontSize: "12.5px",
                }}
              >
                No hay accesos pendientes. Valida una entrada en el escáner para verla aquí.
              </div>
            ) : (
              <table className="ed-table">
                <thead>
                  <tr>
                    <th>Entrada</th>
                    <th>Evento</th>
                    <th>Titular</th>
                    <th>Tiempo</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingBatch.map((item, idx) => (
                    <tr key={`${item.ticketId}-${idx}`}>
                      <td>
                        <strong>#{item.ticketId}</strong>
                      </td>
                      <td>Ev #{item.eventId}</td>
                      <td>
                        <code>{shortAddr(item.signer)}</code>
                      </td>
                      <td style={{ color: "#6ee7b7" }}>{item.latencyMs ?? 1.2} ms</td>
                      <td>
                        <span className="ed-tag ed-tag--ok">Verificada en puerta</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

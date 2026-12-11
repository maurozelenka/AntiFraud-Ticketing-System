import React, { useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  Building2,
  CalendarClock,
  Coins,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserX,
} from "lucide-react";
import { listRegisteredUsers, resolveEmailOrAddress } from "../services/authService";
import { buildMerkleTree } from "../utils/merkle";
import {
  DEMO_ACCOUNTS_INFO,
  getEventBannerUrl,
  LOCAL_VENUE_BANNERS,
} from "../services/demoStoreService";
import { formatEURShort, shortAddr } from "../utils/formatters";

export default function OrganizerPanelTab({
  mode,
  account,
  isOrganizer,
  organizerProfile,
  pendingWithdrawalEUR = "0.00",
  events = [],
  tiers = [],
  validators = [],
  loading = false,
  onSwitchDemoRole,
  onOpenAuth,
  onCreateEvent,
  onSetEventValidator,
  onCancelEvent,
  onSimulateEventEnded,
  onWithdrawFunds,
  onWithdrawPending,
}) {
  const nowSec = Math.floor(Date.now() / 1000);

  const myEvents = useMemo(() => {
    if (!account) return [];
    return events.filter((e) => e.organizer.toLowerCase() === account.toLowerCase());
  }, [events, account]);

  const myEventIds = useMemo(() => new Set(myEvents.map((e) => String(e.id))), [myEvents]);
  const myValidators = useMemo(
    () => validators.filter((v) => myEventIds.has(String(v.eventId))),
    [validators, myEventIds]
  );

  const demoValidatorInfo = DEMO_ACCOUNTS_INFO.find((a) => a.key === "validator");
  const demoBuyer1Info = DEMO_ACCOUNTS_INFO.find((a) => a.key === "buyer1");
  const registeredStaff = useMemo(
    () => listRegisteredUsers().filter((u) => u.role === "validator"),
    []
  );

  const [valEventId, setValEventId] = useState("");
  const [valInput, setValInput] = useState(demoValidatorInfo?.email || "");
  const [valLabel, setValLabel] = useState("Torno Puerta B");
  const [valError, setValError] = useState("");

  // Formulario creación evento
  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [venueType, setVenueType] = useState("theater");
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [bannerUrl, setBannerUrl] = useState(LOCAL_VENUE_BANNERS[0].url);
  const [termsText, setTermsText] = useState(
    "Entrada oficial nominativa. En caso de cancelación se devuelve el 100% del precio oficial en tu saldo."
  );
  const [maxMarkupPercentage, setMaxMarkupPercentage] = useState("10");
  const [royaltyPct, setRoyaltyPct] = useState("5");
  const [maxTicketsPerWallet, setMaxTicketsPerWallet] = useState("4");
  const [schedulePreset, setSchedulePreset] = useState("public-now");
  const [whitelistRaw, setWhitelistRaw] = useState("");
  const [tierRows, setTierRows] = useState([
    { name: "Pista General", priceEUR: "45.00", totalSupply: "200" },
    { name: "Platea VIP", priceEUR: "95.00", totalSupply: "50" },
  ]);

  if (!account || !isOrganizer) {
    return (
      <section>
        <div className="ed-page-header">
          <div>
            <div className="ed-kicker">PANEL DE ORGANIZADORES</div>
            <h1 className="ed-title">Gestiona eventos y equipo de puerta.</h1>
            <p className="ed-subtitle">
              Solo las cuentas de organizador pueden crear eventos, autorizar al personal de puerta y retirar la recaudación una vez celebrado el espectáculo.
            </p>
          </div>
        </div>

        <div
          style={{
            padding: "32px 24px",
            borderRadius: "12px",
            border: "1px solid #23252A",
            background: "#0B0E14",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "16px",
          }}
        >
          <div>
            <div style={{ fontWeight: 700, color: "#fff", fontSize: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
              <Building2 size={18} style={{ color: "#93C5FD" }} />
              {account ? "Tu cuenta actual es de asistente" : "Inicia sesión como organizador"}
            </div>
            <p style={{ margin: "6px 0 0", color: "#94A3B8", fontSize: "13px" }}>
              Crea una cuenta de tipo Organizador o prueba la cuenta de demostración de Galicia Live Events.
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {mode === "demo" && onSwitchDemoRole && (
              <button
                type="button"
                className="ed-btn-primary"
                onClick={() => onSwitchDemoRole("organizer")}
              >
                Probar como Galicia Live Events
              </button>
            )}
            <button type="button" className="ed-btn-ghost" onClick={onOpenAuth}>
              Crear cuenta de organizador
            </button>
          </div>
        </div>
      </section>
    );
  }

  const totalSold = myEvents.reduce((acc, ev) => acc + Number(ev.totalSold || 0), 0);
  const totalEscrow = myEvents.reduce((acc, ev) => acc + Number(ev.escrowedRevenueEUR || 0), 0);
  const pendingNum = Number(pendingWithdrawalEUR || 0);
  const effectiveValEventId = valEventId || myEvents[0]?.id || "";

  async function handleAssignValidator(e) {
    e.preventDefault();
    setValError("");
    const resolved = resolveEmailOrAddress(valInput);
    if (!resolved) {
      setValError("No hemos encontrado ninguna cuenta registrada con ese correo o identificador.");
      return;
    }
    if (!effectiveValEventId) return;
    await onSetEventValidator(effectiveValEventId, resolved, valLabel.trim() || "Puerta", true);
  }

  function addTierRow() {
    setTierRows((prev) => [...prev, { name: "", priceEUR: "30.00", totalSupply: "100" }]);
  }

  function removeTierRow(index) {
    setTierRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  function updateTierRow(index, key, val) {
    setTierRows((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: val } : r)));
  }

  async function handleSubmitCreateEvent(e) {
    e.preventDefault();
    const now = Math.floor(Date.now() / 1000);
    const schedule =
      schedulePreset === "presale-now"
        ? {
            presaleStartTime: now - 60,
            publicSaleStartTime: now + 2 * 86400,
            resaleDeadline: now + 7 * 86400,
            eventStartTime: now + 8 * 86400,
          }
        : {
            presaleStartTime: now - 120,
            publicSaleStartTime: now - 60,
            resaleDeadline: now + 7 * 86400,
            eventStartTime: now + 8 * 86400,
          };

    const validWhitelist = whitelistRaw
      .split(/[\s,;]+/)
      .map((s) => resolveEmailOrAddress(s))
      .filter(Boolean);

    const presaleMerkleRoot =
      validWhitelist.length > 0 ? buildMerkleTree(validWhitelist).root : ethers.constants.HashZero;

    const cleanTiers = tierRows.filter((t) => t.name.trim() && Number(t.priceEUR) > 0 && Number(t.totalSupply) > 0);
    if (cleanTiers.length === 0) return;

    await onCreateEvent({
      name: name.trim(),
      venue: venue.trim(),
      venueType,
      date: date.trim(),
      description: description.trim(),
      bannerUrl,
      termsText: termsText.trim(),
      maxMarkupPercentage: Number(maxMarkupPercentage || 10),
      organizerRoyaltyBps: Math.round(Number(royaltyPct || 5) * 100),
      maxTicketsPerWallet: Number(maxTicketsPerWallet || 4),
      ...schedule,
      presaleWhitelist: validWhitelist,
      presaleMerkleRoot,
      tierInputs: cleanTiers,
    });

    setName("");
    setVenue("");
    setDate("");
    setDescription("");
  }

  return (
    <section>
      <div className="ed-page-header">
        <div>
          <div className="ed-kicker">PANEL DE ORGANIZADOR · {organizerProfile?.name || shortAddr(account)}</div>
          <h1 className="ed-title">Gestión de eventos y recaudación.</h1>
          <p className="ed-subtitle">
            La recaudación de cada evento queda protegida por separado hasta que empieza el espectáculo. Autoriza a tu equipo de puerta usando simplemente su correo electrónico.
          </p>
        </div>
      </div>

      {/* Barra comisiones de reventa */}
      {pendingNum > 0 && (
        <div
          style={{
            marginBottom: "20px",
            padding: "12px 16px",
            borderRadius: "10px",
            border: "1px solid rgba(16, 185, 129, 0.35)",
            background: "rgba(6, 78, 59, 0.18)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ fontSize: "13px", color: "#d1fae5", display: "flex", alignItems: "center", gap: "8px" }}>
            <Coins size={16} style={{ color: "#6ee7b7" }} />
            Tienes <strong>{formatEURShort(pendingWithdrawalEUR)}</strong> acumulados en comisiones de reventa listos para cobrar.
          </div>
          <button
            type="button"
            className="ed-btn-primary"
            disabled={loading}
            onClick={() => onWithdrawPending && onWithdrawPending()}
          >
            Pasar {formatEURShort(pendingWithdrawalEUR)} a mi saldo
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="ed-kpi-strip">
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Tus eventos</div>
          <div className="ed-kpi-val">{myEvents.length}</div>
        </div>
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Entradas vendidas</div>
          <div className="ed-kpi-val">{totalSold}</div>
        </div>
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Recaudación retenida</div>
          <div className="ed-kpi-val">{formatEURShort(totalEscrow)}</div>
        </div>
        <div className="ed-kpi-cell">
          <div className="ed-kpi-label">Comisiones de reventa</div>
          <div className="ed-kpi-val" style={{ color: pendingNum > 0 ? "#6ee7b7" : undefined }}>
            {formatEURShort(pendingWithdrawalEUR)}
          </div>
        </div>
      </div>

      {/* 1. MIS EVENTOS */}
      <div style={{ marginBottom: "28px" }}>
        <div className="ed-kicker" style={{ marginBottom: "10px" }}>
          1. TUS EVENTOS Y ESTADO DE LA RECAUDACIÓN
        </div>

        {myEvents.length === 0 ? (
          <div style={{ padding: "24px", border: "1px dashed #23252A", borderRadius: "10px", color: "#94A3B8" }}>
            Aún no has publicado ningún evento desde esta cuenta. Utiliza el formulario de la derecha para crear el primero.
          </div>
        ) : (
          <table className="ed-table">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Estado</th>
                <th>Vendidas</th>
                <th>Recaudación</th>
                <th>Comisiones</th>
                <th style={{ textAlign: "right" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {myEvents.map((ev) => {
                const evTiers = tiers.filter((t) => t.eventId === ev.id);
                const totalCap = evTiers.reduce((s, t) => s + Number(t.totalSupply || 0), 0);
                const isStarted = nowSec >= Number(ev.eventStartTime || 0);
                const isPresale = nowSec < Number(ev.publicSaleStartTime || 0);
                const isFrozen = nowSec >= Number(ev.resaleDeadline || 0) && !isStarted;
                const hasMerkle =
                  ev.presaleMerkleRoot && ev.presaleMerkleRoot !== ethers.constants.HashZero;

                return (
                  <tr key={ev.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <img src={getEventBannerUrl(ev)} alt="" className="fp-row-thumb" />
                        <div>
                          <div style={{ fontWeight: 700, color: "#fff" }}>
                            #{ev.id} · {ev.name}
                          </div>
                          <div style={{ fontSize: "12px", color: "#94A3B8" }}>
                            {ev.venue} · {ev.date} · Máx. {ev.maxTicketsPerWallet}/persona
                            {hasMerkle ? " · Club de Fans" : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {ev.cancelled ? (
                        <span className="ed-tag ed-tag--err">Cancelado · Reembolsos</span>
                      ) : ev.fundsWithdrawn ? (
                        <span className="ed-tag ed-tag--muted">Celebrado y cobrado</span>
                      ) : isStarted ? (
                        <span className="ed-tag ed-tag--ok">
                          <Unlock size={11} style={{ marginRight: "4px" }} />
                          Iniciado · Retiro disponible
                        </span>
                      ) : isFrozen ? (
                        <span className="ed-tag ed-tag--muted">Reventa cerrada</span>
                      ) : isPresale ? (
                        <span className="ed-tag ed-tag--sale">Preventa Club de Fans</span>
                      ) : (
                        <span className="ed-tag ed-tag--ok">Venta abierta</span>
                      )}
                    </td>
                    <td>
                      {ev.totalSold} / {totalCap}
                    </td>
                    <td>
                      <strong>{formatEURShort(ev.escrowedRevenueEUR)}</strong>
                    </td>
                    <td>{formatEURShort(ev.totalRoyaltiesPaidEUR)}</td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        {!ev.cancelled && !ev.fundsWithdrawn && !isStarted && (
                          <>
                            <span className="ed-tag ed-tag--muted" title="Protegido hasta la fecha de inicio del evento">
                              <Lock size={11} style={{ marginRight: "4px" }} />
                              Disponible al empezar
                            </span>
                            {mode === "demo" && onSimulateEventEnded && (
                              <button
                                type="button"
                                className="ed-btn-ghost"
                                disabled={loading}
                                onClick={() => onSimulateEventEnded(ev.id)}
                              >
                                <CalendarClock size={13} style={{ marginRight: "5px", verticalAlign: "-2px" }} />
                                Simular evento celebrado
                              </button>
                            )}
                          </>
                        )}

                        {!ev.cancelled && !ev.fundsWithdrawn && isStarted && (
                          <button
                            type="button"
                            className="ed-btn-primary"
                            disabled={loading || Number(ev.escrowedRevenueEUR || 0) <= 0}
                            onClick={() => onWithdrawFunds && onWithdrawFunds(ev.id)}
                          >
                            <Unlock size={13} style={{ marginRight: "5px", verticalAlign: "-2px" }} />
                            Retirar {formatEURShort(ev.escrowedRevenueEUR)}
                          </button>
                        )}

                        {!ev.cancelled && !ev.fundsWithdrawn && (
                          <button
                            type="button"
                            className="ed-btn-danger"
                            disabled={loading}
                            onClick={() => onCancelEvent && onCancelEvent(ev.id)}
                          >
                            Cancelar evento
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* SPLIT WORKSPACE: EQUIPO DE PUERTA + CREAR EVENTO */}
      <div className="ed-split-workspace">
        {/* IZQUIERDA: EQUIPO DE PUERTA */}
        <div className="ed-split-left">
          <div className="ed-kicker" style={{ marginBottom: "8px" }}>
            2. EQUIPO DE CONTROL DE PUERTA
          </div>
          <p style={{ fontSize: "12.5px", color: "#94A3B8", marginTop: 0 }}>
            Autoriza a cada miembro de tu personal solo para los eventos que elijas. Pueden escanear entradas en puerta, pero nunca acceder a la recaudación.
          </p>

          <form
            onSubmit={handleAssignValidator}
            style={{
              padding: "14px",
              borderRadius: "10px",
              border: "1px solid #23252A",
              background: "#0B0E14",
              marginBottom: "16px",
              display: "grid",
              gap: "10px",
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                Evento asignado
              </label>
              <select
                className="ed-select"
                value={effectiveValEventId}
                onChange={(e) => setValEventId(e.target.value)}
              >
                {myEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    #{ev.id} · {ev.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px", gap: "8px", flexWrap: "wrap" }}>
                <label style={{ fontSize: "12px", color: "#94A3B8" }}>Correo electrónico de la persona</label>
                {demoValidatorInfo && (
                  <button
                    type="button"
                    className="ed-link"
                    style={{ fontSize: "11.5px", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                    onClick={() => setValInput(demoValidatorInfo.email)}
                  >
                    Rellenar cuenta de Ana
                  </button>
                )}
              </div>
              <input
                type="text"
                className="ed-input"
                placeholder="correo@ejemplo.com"
                value={valInput}
                onChange={(e) => setValInput(e.target.value)}
                required
              />
              {registeredStaff.length > 0 && (
                <div style={{ marginTop: "6px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {registeredStaff.map((u) => (
                    <button
                      key={u.email}
                      type="button"
                      className="ed-btn-ghost"
                      style={{ padding: "3px 8px", fontSize: "11px" }}
                      onClick={() => setValInput(u.email)}
                    >
                      {u.name} ({u.email})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                Puesto o puerta
              </label>
              <input
                type="text"
                className="ed-input"
                placeholder="Ej. Puerta B - Grada"
                value={valLabel}
                onChange={(e) => setValLabel(e.target.value)}
              />
            </div>

            {valError && (
              <div className="ed-tag ed-tag--err">{valError}</div>
            )}

            <button
              type="submit"
              className="ed-btn-primary"
              disabled={loading || !effectiveValEventId || !valInput.trim()}
            >
              <ShieldCheck size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />
              Autorizar en Evento #{effectiveValEventId || "—"}
            </button>
          </form>

          <table className="ed-table">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Persona / Puerta</th>
                <th>Estado</th>
                <th style={{ textAlign: "right" }}>Control</th>
              </tr>
            </thead>
            <tbody>
              {myValidators.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "#64748B" }}>
                    Todavía no hay personal asignado.
                  </td>
                </tr>
              ) : (
                myValidators.map((v) => (
                  <tr key={`${v.eventId}-${v.validator}`}>
                    <td>Ev #{v.eventId}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: "#fff" }}>{v.label || "Puerta"}</div>
                      <code style={{ fontSize: "11.5px", color: "#94A3B8" }}>{shortAddr(v.validator)}</code>
                    </td>
                    <td>
                      {v.active ? (
                        <span className="ed-tag ed-tag--ok">Autorizado</span>
                      ) : (
                        <span className="ed-tag ed-tag--muted">Desactivado</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className={v.active ? "ed-btn-danger" : "ed-btn-ghost"}
                        style={{ padding: "5px 10px", fontSize: "12px" }}
                        disabled={loading}
                        onClick={() =>
                          onSetEventValidator &&
                          onSetEventValidator(v.eventId, v.validator, v.label, !v.active)
                        }
                      >
                        {v.active ? (
                          <>
                            <UserX size={12} style={{ marginRight: "4px", verticalAlign: "-1px" }} />
                            Quitar permiso
                          </>
                        ) : (
                          <>
                            <UserCheck size={12} style={{ marginRight: "4px", verticalAlign: "-1px" }} />
                            Reactivar
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* DERECHA: CREAR NUEVO EVENTO */}
        <div className="ed-split-right">
          <div className="ed-kicker" style={{ marginBottom: "8px" }}>
            3. PUBLICAR NUEVO EVENTO
          </div>

          <form
            onSubmit={handleSubmitCreateEvent}
            style={{
              padding: "16px",
              borderRadius: "10px",
              border: "1px solid #23252A",
              background: "#0B0E14",
              display: "grid",
              gap: "12px",
            }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                  Nombre del evento
                </label>
                <input
                  type="text"
                  className="ed-input"
                  placeholder="Ej. Festival Atlántico 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                  Recinto o dirección
                </label>
                <input
                  type="text"
                  className="ed-input"
                  placeholder="Ej. Coliseum da Coruña"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                  Fecha y hora
                </label>
                <input
                  type="text"
                  className="ed-input"
                  placeholder="Ej. 18 Julio 2026 · 21:00"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                  Tipo de plano
                </label>
                <select
                  className="ed-select"
                  value={venueType}
                  onChange={(e) => setVenueType(e.target.value)}
                >
                  <option value="theater">Teatro / Auditorio</option>
                  <option value="festival">Festival / Pista</option>
                  <option value="stadium">Estadio</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                  Fotografía del cartel
                </label>
                <select
                  className="ed-select"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                >
                  {LOCAL_VENUE_BANNERS.map((b) => (
                    <option key={b.url} value={b.url}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                Descripción breve del evento
              </label>
              <input
                type="text"
                className="ed-input"
                placeholder="Concierto con entradas protegidas y reventa sin especulación."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#94A3B8", marginBottom: "4px" }}>
                  Tope reventa (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  className="ed-input"
                  value={maxMarkupPercentage}
                  onChange={(e) => setMaxMarkupPercentage(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#94A3B8", marginBottom: "4px" }}>
                  Comisión (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="0.5"
                  className="ed-input"
                  value={royaltyPct}
                  onChange={(e) => setRoyaltyPct(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#94A3B8", marginBottom: "4px" }}>
                  Máx. / persona
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  className="ed-input"
                  value={maxTicketsPerWallet}
                  onChange={(e) => setMaxTicketsPerWallet(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", color: "#94A3B8", marginBottom: "4px" }}>
                  Tipo de venta
                </label>
                <select
                  className="ed-select"
                  value={schedulePreset}
                  onChange={(e) => setSchedulePreset(e.target.value)}
                >
                  <option value="public-now">Venta pública</option>
                  <option value="presale-now">Preventa Club Fans</option>
                </select>
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                <label style={{ fontSize: "12px", color: "#94A3B8" }}>
                  Lista Club de Fans para preventa (opcional, correos separados por coma)
                </label>
                {demoBuyer1Info && (
                  <button
                    type="button"
                    className="ed-link"
                    style={{ fontSize: "11.5px", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                    onClick={() =>
                      setWhitelistRaw((prev) =>
                        prev.includes(demoBuyer1Info.email)
                          ? prev
                          : prev
                          ? `${prev}\n${demoBuyer1Info.email}`
                          : demoBuyer1Info.email
                      )
                    }
                  >
                    + Añadir cuenta demo
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                className="ed-textarea"
                placeholder="correo@ejemplo.com (si se deja vacío cualquiera puede comprar)"
                value={whitelistRaw}
                onChange={(e) => setWhitelistRaw(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", color: "#94A3B8", marginBottom: "4px" }}>
                Condiciones legales y política de devoluciones
              </label>
              <textarea
                rows={2}
                className="ed-textarea"
                value={termsText}
                onChange={(e) => setTermsText(e.target.value)}
              />
            </div>

            {/* Zonas */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <label style={{ fontSize: "12px", color: "#CBD5E1", fontWeight: 700 }}>
                  Zonas y precios oficiales (€)
                </label>
                <button type="button" className="ed-btn-ghost" onClick={addTierRow}>
                  <Plus size={13} style={{ marginRight: "4px", verticalAlign: "-2px" }} />
                  Añadir zona
                </button>
              </div>

              <div style={{ display: "grid", gap: "8px" }}>
                {tierRows.map((row, idx) => (
                  <div key={idx} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: "8px", alignItems: "center" }}>
                    <input
                      type="text"
                      className="ed-input"
                      placeholder="Nombre de la zona"
                      value={row.name}
                      onChange={(e) => updateTierRow(idx, "name", e.target.value)}
                      required
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      className="ed-input"
                      placeholder="€"
                      value={row.priceEUR}
                      onChange={(e) => updateTierRow(idx, "priceEUR", e.target.value)}
                      required
                    />
                    <input
                      type="number"
                      min="1"
                      className="ed-input"
                      placeholder="Plazas"
                      value={row.totalSupply}
                      onChange={(e) => updateTierRow(idx, "totalSupply", e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="ed-btn-ghost"
                      disabled={tierRows.length <= 1}
                      onClick={() => removeTierRow(idx)}
                      aria-label="Eliminar zona"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button type="submit" className="ed-btn-primary" disabled={loading || !name.trim() || !venue.trim() || !date.trim()}>
              Publicar evento
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

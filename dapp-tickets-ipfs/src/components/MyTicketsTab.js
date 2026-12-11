import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Coins,
  MapPin,
  MoreHorizontal,
  QrCode,
  Search,
  ShieldCheck,
  Undo2,
} from "lucide-react";
import { getEventBannerUrl } from "../services/demoStoreService";
import { formatEURShort, getSeatDetails } from "../utils/formatters";

export default function MyTicketsTab({
  account,
  pendingWithdrawalEUR = "0.00",
  myTickets = [],
  events = [],
  tiers = [],
  signedPasses = {},
  loading = false,
  onSelectTicketModal,
  onSignAntiCopyPass,
  onClaimRefund,
  onWithdrawPending,
  onOpenAuth,
}) {
  const [filterTab, setFilterTab] = useState("todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myTickets.filter((ticket) => {
      const ev = events.find((e) => e.id === ticket.eventId);
      const isPast = Boolean(ticket.isUsed || ticket.refunded || (ev && nowSec >= Number(ev.eventStartTime || 0)));
      if (filterTab === "proximas" && isPast) return false;
      if (filterTab === "pasadas" && !isPast) return false;
      if (q) {
        const tier = tiers.find((tr) => tr.id === ticket.tierId);
        const hay = `${ev?.name || ""} ${ev?.venue || ""} ${ev?.date || ""} ${tier?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myTickets, events, tiers, filterTab, searchQuery, nowSec]);

  if (!account) {
    return (
      <section>
        <div style={{ marginBottom: "28px" }}>
          <h1
            style={{
              margin: "0 0 10px",
              fontSize: "clamp(2rem, 3.6vw, 2.75rem)",
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.03em",
              lineHeight: 1.08,
            }}
          >
            Mis Entradas
          </h1>
          <p style={{ margin: "0 0 22px", fontSize: "14.5px", color: "#94A3B8", maxWidth: "46ch" }}>
            Inicia sesión para gestionar tus entradas, activar tu código de acceso y consultar cómo llegar al recinto.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            style={{
              height: "44px",
              padding: "0 22px",
              borderRadius: "999px",
              border: "none",
              background: "#FFFFFF",
              color: "#09090B",
              fontFamily: "inherit",
              fontSize: "14px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Iniciar sesión
          </button>
        </div>
      </section>
    );
  }

  const pendingNum = Number(pendingWithdrawalEUR || 0);
  const tabs = [
    ["todas", "Todas"],
    ["proximas", "Próximas"],
    ["pasadas", "Pasadas"],
  ];

  return (
    <section onClick={() => openMenuId && setOpenMenuId(null)}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "16px",
          flexWrap: "wrap",
          marginBottom: "28px",
        }}
      >
        <div>
          <h1
            style={{
              margin: "0 0 10px",
              fontSize: "clamp(2rem, 3.6vw, 2.75rem)",
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.03em",
              lineHeight: 1.08,
            }}
          >
            Mis Entradas
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: "14.5px",
              color: "#94A3B8",
              lineHeight: 1.55,
              maxWidth: "46ch",
            }}
          >
            Gestiona tus entradas, accede a ellas y, si lo necesitas, revéndelas de forma segura.
          </p>
        </div>

        {pendingNum > 0 && (
          <button
            type="button"
            className="ed-btn-primary"
            style={{ padding: "9px 16px", fontSize: "12.5px", display: "inline-flex", alignItems: "center", gap: "7px" }}
            disabled={loading}
            onClick={() => onWithdrawPending && onWithdrawPending()}
          >
            <Coins size={14} />
            Cobrar {formatEURShort(pendingWithdrawalEUR)}
          </button>
        )}
      </div>

      {/* Barra de pestañas + buscador */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          flexWrap: "wrap",
          marginBottom: "22px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          {tabs.map(([key, label]) => {
            const active = filterTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilterTab(key)}
                style={{
                  background: "none",
                  border: "none",
                  borderBottom: active ? "2px solid #3B82F6" : "2px solid transparent",
                  padding: "6px 0 8px",
                  color: active ? "#FFFFFF" : "#94A3B8",
                  fontSize: "13.5px",
                  fontWeight: active ? 600 : 500,
                  fontFamily: "inherit",
                  cursor: "pointer",
                  transition: "color 0.15s ease, border-color 0.15s ease",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div style={{ position: "relative" }}>
          <Search
            size={14}
            style={{
              position: "absolute",
              left: "13px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "#64748B",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            placeholder="Buscar en mis entradas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "240px",
              height: "36px",
              padding: "0 14px 0 36px",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.12)",
              background: "transparent",
              color: "#F8FAFC",
              fontSize: "13px",
              fontFamily: "inherit",
              outline: "none",
            }}
          />
        </div>
      </div>

      {/* Lista editorial de entradas */}
      {filteredTickets.length === 0 ? (
        <div
          style={{
            padding: "42px 20px",
            textAlign: "center",
            color: "#64748B",
            borderTop: "1px solid rgba(255,255,255,0.08)",
            fontSize: "13.5px",
          }}
        >
          {myTickets.length === 0
            ? "Todavía no tienes entradas en tu cuenta. Explora Eventos para conseguir la tuya."
            : "No hay entradas que coincidan con este filtro."}
        </div>
      ) : (
        <div>
          {filteredTickets.map((ticket) => {
            const ev = events.find((e) => e.id === ticket.eventId);
            const seat = getSeatDetails(ticket.id, ticket.seatNumber);
            const pass = signedPasses[ticket.id];
            const passRemaining = pass ? Math.max(0, Number(pass.deadline || 0) - nowSec) : 0;
            const passValid = Boolean(pass && passRemaining > 0);
            const isCancelled = Boolean(ev?.cancelled);
            const isMenuOpen = openMenuId === ticket.id;

            let dotColor = "#22C55E";
            let statusText = passValid ? `Código activo · ${passRemaining}s` : "Válida";
            let textColor = "#E2E8F0";

            if (ticket.refunded) {
              dotColor = "#64748B";
              statusText = "Reembolsada";
              textColor = "#94A3B8";
            } else if (isCancelled) {
              dotColor = "#EF4444";
              statusText = "Cancelado";
              textColor = "#FCA5A5";
            } else if (ticket.isUsed) {
              dotColor = "#64748B";
              statusText = "Asistida";
              textColor = "#94A3B8";
            } else if (ticket.isForSale) {
              dotColor = "#3B82F6";
              statusText = `En venta · ${formatEURShort(ticket.resalePriceEUR)}`;
              textColor = "#CBD5E1";
            }

            const badge = (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "13px",
                  fontWeight: 500,
                  color: textColor,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "999px",
                    background: dotColor,
                    flexShrink: 0,
                  }}
                />
                {statusText}
              </span>
            );

            return (
              <div
                key={ticket.id}
                style={{
                  borderBottom: "1px solid rgba(255,255,255,0.08)",
                  padding: "18px 4px",
                  display: "grid",
                  gridTemplateColumns: "152px minmax(220px, 1.4fr) auto 1px auto",
                  gap: "24px",
                  alignItems: "center",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    width: "152px",
                    height: "80px",
                    borderRadius: "10px",
                    overflow: "hidden",
                    background: "#11141B",
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={getEventBannerUrl(ev)}
                    alt={ev?.name || ""}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </div>

                <div>
                  <div style={{ fontSize: "15.5px", fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.01em" }}>
                    {ev ? ev.name : `Evento #${ticket.eventId}`}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      flexWrap: "wrap",
                      fontSize: "12px",
                      color: "#8A8F98",
                      marginTop: "6px",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <Calendar size={12} /> {ev?.date || ""}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <MapPin size={12} /> {ev?.venue || ""} · {seat.fila}, {seat.butaca}
                    </span>
                  </div>
                </div>

                <div>{badge}</div>

                <div style={{ height: "28px", background: "rgba(255,255,255,0.08)" }} />

                <div style={{ display: "flex", alignItems: "center", gap: "14px", position: "relative" }}>
                  <button
                    type="button"
                    onClick={() => onSelectTicketModal && onSelectTicketModal(ticket)}
                    style={{
                      background: "none",
                      border: "none",
                      padding: "6px 4px",
                      color: "#F8FAFC",
                      fontFamily: "inherit",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <QrCode size={16} style={{ color: "#CBD5E1" }} />
                    Ver entrada
                  </button>

                  <button
                    type="button"
                    aria-label="Más opciones"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(isMenuOpen ? null : ticket.id);
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      padding: "6px",
                      color: "#94A3B8",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                    }}
                  >
                    <MoreHorizontal size={17} />
                  </button>

                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        position: "absolute",
                        right: 0,
                        top: "40px",
                        zIndex: 30,
                        minWidth: "220px",
                        padding: "6px",
                        borderRadius: "10px",
                        background: "#11141B",
                        border: "1px solid #23252A",
                        boxShadow: "0 18px 40px rgba(0,0,0,0.6)",
                        display: "grid",
                        gap: "4px",
                      }}
                    >
                      <button
                        type="button"
                        className="ed-btn-ghost"
                        style={{ justifyContent: "flex-start", textAlign: "left", border: "none", fontSize: "12.5px" }}
                        onClick={() => {
                          setOpenMenuId(null);
                          onSelectTicketModal && onSelectTicketModal(ticket);
                        }}
                      >
                        <QrCode size={13} style={{ marginRight: "7px", verticalAlign: "-2px" }} />
                        Ver QR y mapa de acceso
                      </button>

                      {!ticket.isUsed && !ticket.refunded && !isCancelled && (
                        <button
                          type="button"
                          className="ed-btn-ghost"
                          style={{ justifyContent: "flex-start", textAlign: "left", border: "none", fontSize: "12.5px" }}
                          disabled={loading}
                          onClick={() => {
                            setOpenMenuId(null);
                            onSignAntiCopyPass && onSignAntiCopyPass(ticket);
                          }}
                        >
                          <ShieldCheck size={13} style={{ marginRight: "7px", verticalAlign: "-2px" }} />
                          {passValid ? `Renovar código (${passRemaining}s)` : "Activar código puerta (60s)"}
                        </button>
                      )}

                      {isCancelled && !ticket.refunded && (
                        <button
                          type="button"
                          className="ed-btn-danger"
                          style={{ justifyContent: "flex-start", textAlign: "left", border: "none", fontSize: "12.5px" }}
                          disabled={loading}
                          onClick={() => {
                            setOpenMenuId(null);
                            onClaimRefund && onClaimRefund(ticket);
                          }}
                        >
                          <Undo2 size={13} style={{ marginRight: "7px", verticalAlign: "-2px" }} />
                          Solicitar reembolso ({formatEURShort(ticket.originalPriceEUR)})
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

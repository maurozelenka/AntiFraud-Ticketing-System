import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Coins,
  MapPin,
  Search,
} from "lucide-react";
import { getEventBannerUrl } from "../services/demoStoreService";
import { formatEURShort, getSeatDetails } from "../utils/formatters";
import { EDITORIAL_EASE } from "./MotionPrimitives";

function inferCategory(ev) {
  const txt = `${ev?.name || ""} ${ev?.venue || ""}`.toLowerCase();
  if (txt.includes("camiño") || txt.includes("festival")) return "festivales";
  if (txt.includes("sinfón") || txt.includes("ópera") || txt.includes("opera") || txt.includes("teatro")) {
    return "teatro";
  }
  if (txt.includes("estadio") || txt.includes("riazor") || txt.includes("partido")) {
    return "deportes";
  }
  return "conciertos";
}

export default function MarketTab({
  account,
  pendingWithdrawalEUR,
  events = [],
  tiers = [],
  tickets = [],
  resalePrices = {},
  setResalePrices,
  loading = false,
  onSelectTicketModal,
  onBuyResale,
  onListResale,
  onCancelResale,
  onWithdrawPending,
}) {
  const [category, setCategory] = useState("todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("price-asc");
  const [expandedTicketId, setExpandedTicketId] = useState(null);

  const hasPending = Number(pendingWithdrawalEUR || 0) > 0;
  const nowSec = Math.floor(Date.now() / 1000);

  const categories = [
    ["todas", "Todas"],
    ["conciertos", "Conciertos"],
    ["festivales", "Festivales"],
    ["teatro", "Teatro"],
    ["deportes", "Deportes"],
    ...(account ? [["mias", "Vender mis entradas"]] : []),
  ];

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tickets
      .filter((t) => !t.isUsed && !t.refunded)
      .filter((t) => {
        const ev = events.find((e) => e.id === t.eventId);
        if (ev?.cancelled) return false;
        const isOwner = account && t.owner.toLowerCase() === account.toLowerCase();
        if (category === "mias") {
          return isOwner;
        }
        // En pestañas de compra mostramos primero las que están en reventa (o todas si no hay ninguna)
        if (!t.isForSale && !isOwner) return false;
        if (category !== "todas" && inferCategory(ev) !== category) return false;
        if (q) {
          const tier = tiers.find((tr) => tr.id === t.tierId);
          const hay = `${ev?.name || ""} ${ev?.venue || ""} ${tier?.name || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    return list.sort((a, b) => {
      const pa = Number(a.isForSale ? a.resalePriceEUR : a.originalPriceEUR);
      const pb = Number(b.isForSale ? b.resalePriceEUR : b.originalPriceEUR);
      return sortBy === "price-desc" ? pb - pa : pa - pb;
    });
  }, [tickets, events, tiers, account, category, searchQuery, sortBy]);

  return (
    <section>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap", marginBottom: "28px" }}>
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
            Reventa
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
            Compra y vende entradas de forma segura. Todas las entradas están verificadas por FairPass.
          </p>
        </div>

        {account && hasPending && (
          <button
            type="button"
            className="ed-btn-primary"
            style={{ padding: "9px 16px", fontSize: "12.5px", display: "inline-flex", alignItems: "center", gap: "7px" }}
            disabled={loading}
            onClick={onWithdrawPending}
          >
            <Coins size={14} />
            Cobrar {formatEURShort(pendingWithdrawalEUR)} de tus ventas
          </button>
        )}
      </div>

      {/* Barra de filtros minimalista */}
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
        <div style={{ display: "flex", alignItems: "center", gap: "22px", flexWrap: "wrap" }}>
          {categories.map(([key, label]) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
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

        <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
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
              placeholder="Buscar en reventa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: "220px",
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

          <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                appearance: "none",
                background: "transparent",
                border: "none",
                color: "#E2E8F0",
                fontSize: "13px",
                fontFamily: "inherit",
                fontWeight: 500,
                padding: "6px 22px 6px 8px",
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="price-asc" style={{ background: "#0B0E14", color: "#F8FAFC" }}>
                Precio: menor
              </option>
              <option value="price-desc" style={{ background: "#0B0E14", color: "#F8FAFC" }}>
                Precio: mayor
              </option>
            </select>
            <ChevronDown
              size={13}
              style={{
                position: "absolute",
                right: "4px",
                color: "#94A3B8",
                pointerEvents: "none",
              }}
            />
          </div>
        </div>
      </div>

      {/* Lista horizontal de reventa */}
      {rows.length === 0 ? (
        <div
          style={{
            padding: "42px 20px",
            textAlign: "center",
            color: "#64748B",
            borderTop: "1px solid rgba(255,255,255,0.08)",
            fontSize: "13.5px",
          }}
        >
          No hay entradas disponibles en esta categoría ahora mismo.
        </div>
      ) : (
        <div>
          {rows.map((t) => {
            const ev = events.find((e) => e.id === t.eventId);
            const tier = tiers.find((tr) => tr.id === t.tierId);
            const isOwner = Boolean(account && t.owner.toLowerCase() === account.toLowerCase());
            const isFrozen = Boolean(ev && nowSec >= ev.resaleDeadline);
            const seat = getSeatDetails(t.id, t.seatNumber);
            const displayPrice = t.isForSale ? Number(t.resalePriceEUR) : Number(t.originalPriceEUR);
            const origPrice = Number(t.originalPriceEUR || 0);
            const diffPct =
              t.isForSale && origPrice > 0
                ? Math.round(((displayPrice - origPrice) / origPrice) * 100)
                : 0;
            const isExpanded = expandedTicketId === t.id;

            return (
              <div
                key={t.id}
                style={{
                  borderBottom: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <motion.button
                  type="button"
                  whileHover={{ x: 3 }}
                  transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                  onClick={() => setExpandedTicketId(isExpanded ? null : t.id)}
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    padding: "18px 4px",
                    display: "grid",
                    gridTemplateColumns: "152px minmax(220px, 1.45fr) minmax(170px, 1fr) 110px 28px",
                    gap: "22px",
                    alignItems: "center",
                    textAlign: "left",
                    cursor: "pointer",
                    fontFamily: "inherit",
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
                      {ev?.name || `Evento #${t.eventId}`}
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
                        <MapPin size={12} /> {ev?.venue || ""}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#E2E8F0" }}>
                      {tier?.name || `Zona #${t.tierId}`}
                    </div>
                    <div style={{ fontSize: "12px", color: "#8A8F98", marginTop: "4px" }}>
                      {isOwner
                        ? t.isForSale
                          ? "Tu entrada · En venta"
                          : "Tu entrada · Disponible para vender"
                        : "Revende un usuario verificado"}
                    </div>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontSize: "16px",
                        fontWeight: 700,
                        color: "#FFFFFF",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {formatEURShort(displayPrice)}
                    </div>
                    {t.isForSale && diffPct !== 0 && (
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: 600,
                          marginTop: "3px",
                          color: diffPct < 0 ? "#4ade80" : "#94A3B8",
                        }}
                      >
                        {diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", color: "#CBD5E1" }}>
                    <ArrowRight size={17} />
                  </div>
                </motion.button>

                {/* Barra de acción limpia al hacer clic en la fila */}
                {isExpanded && (
                  <div
                    style={{
                      padding: "0 4px 18px 178px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ fontSize: "12.5px", color: "#94A3B8" }}>
                      Entrada #{t.id} · {seat.fila}, {seat.butaca} ({seat.puerta}) · Tope oficial:{" "}
                      {formatEURShort(tier?.maxResaleEUR || t.originalPriceEUR)}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="ed-btn-ghost"
                        style={{ padding: "7px 14px", fontSize: "12.5px" }}
                        onClick={() => onSelectTicketModal && onSelectTicketModal(t)}
                      >
                        Ver detalles
                      </button>

                      {!isFrozen && (
                        t.isForSale ? (
                          isOwner ? (
                            <button
                              type="button"
                              className="ed-btn-danger"
                              style={{ padding: "7px 14px", fontSize: "12.5px" }}
                              disabled={loading}
                              onClick={() => onCancelResale && onCancelResale(t.id)}
                            >
                              Retirar de la venta
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => onBuyResale && onBuyResale(t)}
                              style={{
                                height: "36px",
                                padding: "0 18px",
                                borderRadius: "999px",
                                border: "none",
                                background: "#FFFFFF",
                                color: "#09090B",
                                fontFamily: "inherit",
                                fontSize: "13px",
                                fontWeight: 700,
                                cursor: loading ? "not-allowed" : "pointer",
                              }}
                            >
                              Comprar por {formatEURShort(t.resalePriceEUR)}
                            </button>
                          )
                        ) : (
                          isOwner && (
                            <>
                              <input
                                type="text"
                                className="ed-input-inline"
                                placeholder={tier?.maxResaleEUR || "49.50"}
                                value={resalePrices[t.id] || ""}
                                onChange={(e) =>
                                  setResalePrices &&
                                  setResalePrices({ ...resalePrices, [t.id]: e.target.value })
                                }
                              />
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => onListResale && onListResale(t.id, tier?.maxResaleEUR)}
                                style={{
                                  height: "34px",
                                  padding: "0 16px",
                                  borderRadius: "999px",
                                  border: "none",
                                  background: "#FFFFFF",
                                  color: "#09090B",
                                  fontFamily: "inherit",
                                  fontSize: "12.5px",
                                  fontWeight: 700,
                                  cursor: loading ? "not-allowed" : "pointer",
                                }}
                              >
                                Poner en venta
                              </button>
                            </>
                          )
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
